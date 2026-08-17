/*
  # Restore public read access to bookings for the calendar

  The site calendar uses the Supabase anon key (useBookings.ts). Without a SELECT
  policy for the public role, PostgREST returns zero rows even though bookings exist.
*/

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view bookings" ON bookings;
CREATE POLICY "Anyone can view bookings"
  ON bookings
  FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Anyone can create bookings" ON bookings;
CREATE POLICY "Anyone can create bookings"
  ON bookings
  FOR INSERT
  TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can update bookings" ON bookings;
CREATE POLICY "Authenticated users can update bookings"
  ON bookings
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can delete bookings" ON bookings;
CREATE POLICY "Authenticated users can delete bookings"
  ON bookings
  FOR DELETE
  TO authenticated
  USING (true);

NOTIFY pgrst, 'reload schema';
