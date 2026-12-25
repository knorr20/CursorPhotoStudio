-- Only the two studio analytics Edge Functions use these private, RLS-protected tables.
-- No change to bookings, payments, authorizations or email delivery.
begin;
create table public.studio_analytics_visits (
  intent text primary key,
  amount_cents integer not null check (amount_cents > 0),
  transaction_id uuid unique not null default gen_random_uuid(),
  consent_version integer not null check (consent_version = 3),
  consent_id uuid not null,
  client_id text not null,
  session_id text not null,
  created_at timestamptz not null default now()
);
create table public.studio_analytics_events (
  event_key text primary key,
  intent text not null references public.studio_analytics_visits(intent) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  delivered boolean not null default false,
  created_at timestamptz not null default now()
);
-- Short-lived revocations also cover opt-outs racing an in-flight visit request.
create table public.studio_analytics_revocations (
  consent_id uuid primary key,
  created_at timestamptz not null default now()
);
create index studio_revoked_created on public.studio_analytics_revocations (created_at);
create index studio_visits_created on public.studio_analytics_visits (created_at);
create index studio_visits_consent on public.studio_analytics_visits (consent_id);
create index studio_events_intent on public.studio_analytics_events (intent);
alter table public.studio_analytics_visits enable row level security;
alter table public.studio_analytics_events enable row level security;
alter table public.studio_analytics_revocations enable row level security;
revoke all on public.studio_analytics_revocations from public, anon, authenticated;
grant select,insert,update,delete on public.studio_analytics_revocations to service_role;
revoke all on public.studio_analytics_visits, public.studio_analytics_events from public, anon, authenticated;
grant select,insert,update,delete on public.studio_analytics_visits, public.studio_analytics_events to service_role;
notify pgrst, 'reload schema';
commit;
