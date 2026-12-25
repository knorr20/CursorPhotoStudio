import React, { useState, Suspense, lazy } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import WebsiteLayout from './pages/WebsiteLayout';
import AdminLoginCard from './components/AdminLoginCard';

import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsOfServicePage from './pages/TermsOfServicePage';
import StudioPage from './pages/StudioPage';
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const AdminBookingsPage = lazy(() => import('./pages/AdminBookingsPage'));
import ErrorBoundary from './components/ErrorBoundary';
import CookieNoticeBanner from './components/CookieNoticeBanner';
import { useBookings } from './hooks/useBookings';
import { useContactMessages } from './hooks/useContactMessages';
import { supabase } from './lib/supabase';
import { updateAnalytics } from './lib/analytics';
import { OptionalWidgets, STORAGE_KEY, loadCookieNotice, type CookieNoticeChoice } from './lib/cookieNotice';
import { scrollToSection } from './utils/scrollToSection';
import type { Selection } from './utils/availability';
import { Helmet } from 'react-helmet-async';

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  // Only the interval survives reading the policies. Consent and contact details never do.
  const returningBooking = React.useRef<Selection | null>(null);
  const [pendingScrollTarget, setPendingScrollTarget] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<Session | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(true);
  
  const STRIPE_PUBLISHABLE_KEY = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string) ?? '';

  const [cookieNoticeChoice, setCookieNoticeChoice] = useState<CookieNoticeChoice | null>();
  const [showSettings, setShowSettings] = useState(false);
  React.useEffect(() => {
    const syncChoice = () => setCookieNoticeChoice(loadCookieNotice());
    const syncTab = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) syncChoice();
    };
    syncChoice();
    window.addEventListener('storage', syncTab);
    window.addEventListener('pageshow', syncChoice);
    return () => {
      window.removeEventListener('storage', syncTab);
      window.removeEventListener('pageshow', syncChoice);
    };
  }, []);
  const showCookieBanner = (cookieNoticeChoice === null || showSettings) && location.pathname !== '/admin';

  const [manualReviews, enableReviews] = useState(false);
  const [manualChat, enableChat] = useState(false);
  const allowAll = cookieNoticeChoice === 'all';
  React.useEffect(() => {
    if (cookieNoticeChoice !== undefined) updateAnalytics(allowAll, location.pathname);
  }, [cookieNoticeChoice, allowAll, location.pathname, location.search, location.hash]);
  const reviews = allowAll || manualReviews;
  const chat = allowAll || manualChat;

  // Use the Supabase hook for bookings
  const {
    bookings,
    calendarSlots,
    loading,
    error,
    clearError,
    refetch: refetchBookings,
  } = useBookings(location.pathname === '/admin' && adminSession ? 'admin' : location.pathname === '/' ? 'calendar' : 'idle');

  const {
    contactMessages,
    loading: messagesLoading,
    error: messagesError,
    clearError: clearMessagesError,
    refetch: refetchMessages,
    updateContactMessageStatus,
    deleteContactMessage,
  } = useContactMessages();

  // A fast Back can cancel the router's pending transition to Terms before the
  // calendar unmounts. In that case the usual re-entry fetch never runs.
  React.useEffect(() => {
    if (location.pathname !== '/') return;
    const onPop = () => {
      if (window.location.pathname === '/' && returningBooking.current) void refetchBookings();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [location.pathname, refetchBookings]);

  // Handle navigation and scrolling to sections
  const handleNavigateAndScroll = (sectionId: string) => {
    if (location.pathname === '/') {
      void scrollToSection(sectionId);
      return;
    }
    if (sectionId !== 'booking') returningBooking.current = null;
    setPendingScrollTarget(sectionId);
    navigate('/');
  };

  // Effect to handle scrolling after navigation to home page
  React.useEffect(() => {
    if (location.pathname === '/' && pendingScrollTarget) {
      const target = pendingScrollTarget;
      setPendingScrollTarget(null);
      void scrollToSection(target);
    }
  }, [location.pathname, pendingScrollTarget]);

  React.useEffect(() => {
    if (location.pathname === '/' && ['#booking', '#equipment', '#contact'].includes(location.hash)) {
      void scrollToSection(location.hash.slice(1));
    }
  }, [location.pathname, location.hash]);

  // Keep the floating chat clear of the booking controls on touch screens.
  React.useEffect(() => {
    const root = document.documentElement;
    const booking = document.getElementById('booking');
    const hero = document.getElementById('home');
    const visible = new Set<Element>();
    const update = () => root.toggleAttribute('data-studio-quiet-chat', showCookieBanner
      || (!!booking && visible.has(booking)) || (!!hero && visible.has(hero) && window.innerHeight < 760));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      update();
    });
    if (booking) observer.observe(booking);
    if (hero) observer.observe(hero);
    update();
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.removeAttribute('data-studio-quiet-chat');
    };
  }, [location.pathname, showCookieBanner]);

  // The reviews and chat share one loader. Only mount the requested widget(s).
  React.useEffect(() => {
    if (location.pathname === '/admin' || !(reviews || chat)) return;
    const scriptId = 'elfsight-platform-script';
    if (document.getElementById(scriptId)) return;
    const inject = () => {
      if (document.getElementById(scriptId)) return;
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://elfsightcdn.com/platform.js';
      script.async = true;
      script.onerror = () => script.remove();
      document.head.appendChild(script);
    };
    if (manualReviews || manualChat) {
      inject();
      return;
    }
    const events = ['pointerdown', 'touchstart', 'keydown', 'scroll'] as const;
    const timer = window.setTimeout(inject, 5000);
    events.forEach(name => window.addEventListener(name, inject, { once: true, passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach(name => window.removeEventListener(name, inject));
    };
  }, [location.pathname, reviews, chat, manualReviews, manualChat]);

  React.useEffect(() => {
    if (!supabase) {
      setAdminAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setAdminSession(data.session ?? null);
      setAdminAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAdminSession(session);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const routeFallback = (
    <div className="flex min-h-screen items-center justify-center bg-white text-sm font-medium text-gray-600">
      Loading…
    </div>
  );

  // Main routing
  return (
    <ErrorBoundary>
    <OptionalWidgets.Provider value={{
      allowAll, reviews, chat, openSettings: () => setShowSettings(true),
      enableReviews: () => enableReviews(true), enableChat: () => enableChat(true),
    }}>
    <div className={`relative ${showCookieBanner ? 'pb-28 sm:pb-24' : ''}`}>
      {location.pathname === '/admin' && (
        <Helmet>
          <title>Admin | 23 Photo Studio</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
      )}
      <Routes>
        <Route 
          path="/" 
          element={
            <WebsiteLayout
              bookings={calendarSlots}
              returningBooking={returningBooking}
              availability={error ? 'error' : loading ? 'loading' : 'ready'}
              onBookingFinalized={refetchBookings}
              stripePublishableKey={STRIPE_PUBLISHABLE_KEY}
              onNavigateAndScroll={handleNavigateAndScroll}
            />
          } 
        />
        <Route 
          path="/privacy" 
          element={
            <PrivacyPolicyPage 
              onNavigateAndScroll={handleNavigateAndScroll}
            />
          } 
        />
        <Route 
          path="/terms" 
          element={
            <TermsOfServicePage 
              onNavigateAndScroll={handleNavigateAndScroll}
            />
          } 
        />
        <Route
          path="/studio"
          element={
            <StudioPage
              onNavigateAndScroll={handleNavigateAndScroll}
            />
          }
        />
        <Route
          path="/admin"
          element={
            adminAuthLoading ? (
              <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-700">
                Checking admin session...
              </div>
            ) : adminSession ? (
              <Suspense fallback={routeFallback}>
                <AdminBookingsPage
                  bookings={bookings}
                  onRefresh={refetchBookings}
                  contactMessages={contactMessages}
                  messagesLoading={messagesLoading}
                  messagesError={messagesError}
                  onClearMessagesError={clearMessagesError}
                  onRefreshMessages={refetchMessages}
                  onUpdateMessageStatus={updateContactMessageStatus}
                  onDeleteMessage={deleteContactMessage}
                  onSignOut={async () => {
                    if (!supabase) return;
                    await supabase.auth.signOut();
                  }}
                />
              </Suspense>
            ) : (
              <AdminLoginCard />
            )
          }
        />
        <Route path="*" element={<Suspense fallback={routeFallback}><NotFoundPage /></Suspense>} />
      </Routes>

      {/* Admin-only loading overlay (kept for /admin where data IS the page) */}
      {adminSession && (loading || messagesLoading) && location.pathname === '/admin' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 shadow-2xl text-center max-w-sm mx-4">
            <div className="w-16 h-16 border-4 border-gray-300 border-t-studio-green rounded-full animate-spin mx-auto mb-4"></div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Loading Studio Data</h3>
            <p className="text-gray-600">Please wait while we load your information...</p>
          </div>
        </div>
      )}

      {/* Error Overlay — only for booking conflicts (real user-blocking issues). */}
      {/* Other read errors are logged in hooks; the homepage stays usable. */}
      {(error || messagesError) && (error || messagesError)?.includes('time slot') && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 shadow-2xl text-center max-w-md mx-4">
            <div className="text-red-600 mb-4">
              <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Booking Conflict</h3>
            <p className="text-gray-600 mb-4">{error || messagesError}</p>
            <button
              onClick={() => window.location.reload()}
              className="bg-studio-green text-white px-6 py-2 rounded hover:bg-studio-green-darker transition-colors duration-200 mr-2"
            >
              Refresh Calendar
            </button>
            <button
              onClick={() => {
                clearError();
                clearMessagesError();
              }}
              className="bg-gray-500 text-white px-6 py-2 rounded hover:bg-gray-600 transition-colors duration-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
      {location.pathname !== '/admin' && (
        <div
          id="whatsapp-chat-widget"
          className={chat ? 'elfsight-app-501d5393-5e8f-4d92-a575-3e7e35112618' : undefined}
          data-elfsight-app-lazy
        />
      )}

      {showCookieBanner && (
        <CookieNoticeBanner onChoose={(choice) => {
          setCookieNoticeChoice(choice);
          setShowSettings(false);
          if (choice !== 'all') {
            enableReviews(false);
            enableChat(false);
          }
        }} />
      )}
    </div>
    </OptionalWidgets.Provider>
    </ErrorBoundary>
  );
}

export default App;
