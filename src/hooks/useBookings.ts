import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Booking } from '../types/booking';

import { studioTime, type Busy } from '../utils/availability';
import type { Database } from '../types/database';

export const useBookings = (scope: 'admin' | 'calendar' | 'idle') => {
  const request = useRef(0);
  const [calendarSlots, setCalendarSlots] = useState<Busy[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const convertDbRowToBooking = (row: Database['public']['Tables']['bookings']['Row']): Booking => ({
    id: row.id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    duration: row.duration,
    clientName: row.client_name,
    clientEmail: row.client_email,
    clientPhone: row.client_phone,
    projectType: row.project_type,
    totalPrice: row.total_price,
    status: row.status,
    notes: row.notes,
    agreedToTerms: row.agreed_to_terms || false,
    termsAgreedAt: row.terms_agreed_at,
    createdAt: row.created_at,
    stripePaymentIntentId: row.stripe_payment_intent_id ?? null,
    paymentStatus: row.payment_status ?? 'paid',
    receiptUrl: row.receipt_url ?? null,
  });

  const fetchBookings = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    if (scope === 'idle') return;
    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Missing Supabase environment variables. In Vercel add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for this environment, then redeploy (Clear build cache if needed).'
      );
      setLoading(false);
      return;
    }
    try {
      const client = supabase;
      if (scope === 'calendar') {
        // Public pages only need times. Never fetch names or contact/payment details here.
        const { data, error } = await client.from('bookings')
          .select('date,start_time,end_time,status')
          .gte('date', studioTime().date)
          .neq('status', 'cancelled');
        if (id !== request.current) return;
        if (error) throw error;
        setCalendarSlots((data || []).map(slot => ({
          date: slot.date, startTime: slot.start_time, endTime: slot.end_time, status: slot.status,
        })));
        return;
      }
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (id !== request.current) return;
      setBookings(data?.map(convertDbRowToBooking) || []);
      setError(null);
    } catch (err) {
      if (id !== request.current) return;
      setError(err instanceof Error ? err.message : 'Failed to fetch bookings');
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    const version = request;
    void fetchBookings();
    return () => { version.current++; };
  }, [fetchBookings]);

  useEffect(() => {
    const client = supabase;
    if (!client || scope === 'idle') return;
    const channel = client
      .channel('bookings-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        fetchBookings();
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [fetchBookings, scope]);

  return {
    calendarSlots,
    bookings,
    loading,
    error,
    clearError: () => setError(null),
    refetch: fetchBookings,
  };
};
