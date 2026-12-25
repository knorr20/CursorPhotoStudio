// This endpoint accepts only signed Stripe events. No booking, email or Stripe writes.
import Stripe from "npm:stripe@14.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const reply = (status = 200) => new Response(null, { status });
const day = 86400000;
const id = "G-T9KLWELJ72";
const env = (name: string) => Deno.env.get(name)?.trim();

Deno.serve(async req => {
  if (req.method !== "POST") return reply(405);
  const sig = req.headers.get("stripe-signature");
  if (!sig) return reply(401);
  const signing = env("STUDIO_ANALYTICS_SIGNING_SECRET");
  if (!signing) return reply(503);
  let event: Stripe.Event;
  try {
    // The SDK only verifies the signature locally. This endpoint never calls Stripe's API.
    const stripe = new Stripe("signature-verification-only");
    event = await stripe.webhooks.constructEventAsync(
      await req.text(), sig, signing, 300, Stripe.createSubtleCryptoProvider(),
    );
  } catch { return reply(400); }
  if (!event.livemode || event.account) return reply();

  try {
    const secret = env("GA4_API_SECRET");
    if (!secret || env("STUDIO_ANALYTICS_ENABLED") !== "true") return reply();
    const pi = event.type === "payment_intent.succeeded" ? event.data.object : null;
    const refund = event.type === "refund.created" || event.type === "refund.updated"
      ? event.data.object as Stripe.Refund : null;
    if (!pi && !refund) return reply();
    if (pi && (!pi.livemode || pi.status !== "succeeded" || pi.currency !== "usd" ||
      pi.amount_received !== pi.amount)) return reply();
    if (refund && (refund.status !== "succeeded" || refund.currency !== "usd")) return reply();
    const intent = pi?.id ?? refund?.payment_intent;
    const cents = pi?.amount ?? refund?.amount ?? 0;
    if (typeof intent !== "string" || !/^pi_[A-Za-z0-9]+$/.test(intent) ||
      !Number.isSafeInteger(cents) || cents < 1) return reply();
    const db = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: link, error } = await db.from("studio_analytics_visits")
      .select("transaction_id,client_id,session_id,created_at,consent_version,amount_cents")
      .eq("intent", intent).maybeSingle();
    if (error) return reply(503);
    if (!link || link.consent_version !== 3 || !/^\d{1,20}\.\d{1,20}$/.test(link.client_id)
      || !/^[1-9]\d{0,12}$/.test(link.session_id)) return reply();
    const age = Date.now() - Date.parse(link.created_at);
    if (!Number.isFinite(age) || age > (refund ? 90 : 3) * day ||
      event.created * 1000 < Date.parse(link.created_at) - 5000) return reply();
    const params: Record<string,unknown> = {
      transaction_id: link.transaction_id, currency: "USD", value: cents / 100,
    };
    if (pi) {
      if (link.amount_cents !== cents) return reply();
      // The signed event may arrive before the normal booking confirmation.
      const { data: booking, error: read } = await db.from("bookings")
        .select("payment_status,status,total_price,duration")
        .eq("stripe_payment_intent_id", intent).maybeSingle();
      if (read || !booking) return reply(503);
      if (booking.payment_status !== "paid" || booking.status !== "confirmed" ||
        Math.round(Number(booking.total_price) * 100) !== cents) return reply();
      const match = /^(\d{1,2}) hours$/.exec(booking.duration);
      const hours = Number(match?.[1]);
      if (hours >= 2 && hours <= 14) {
        params.rental_hours = hours;
        params.hourly_rate = cents / 100 / hours;
      }
      params.session_id = Number(link.session_id);
      params.engagement_time_msec = 1;
      params.items = [{ item_id: "studio_rental", item_name: "Studio rental", quantity: 1, price: cents / 100 }];
    } else {
      const { data: sale, error: read } = await db.from("studio_analytics_events")
        .select("delivered,amount_cents").eq("event_key", intent).maybeSingle();
      if (read || !sale?.delivered) return reply(503);
      if (cents > sale.amount_cents) return reply();
    }

    const key = refund?.id ?? intent;
    const ledger = db.from("studio_analytics_events");
    const { error: claim } = await ledger.insert({ event_key: key, intent, amount_cents: cents });
    if (claim?.code === "23503") return reply();
    if (claim?.code === "23505") {
      const prior = await db.from("studio_analytics_events").select("delivered").eq("event_key", key).maybeSingle();
      return reply(prior.data?.delivered ? 200 : 503);
    }
    if (claim) return reply(503);
    // Recheck after the atomic claim. Withdrawal cascades to the ledger.
    const check = await db.from("studio_analytics_visits").select("transaction_id")
      .eq("intent", intent).maybeSingle();
    if (check.error) return reply(503);
    if (check.data?.transaction_id !== link.transaction_id) return reply();
    const url = new URL("https://www.google-analytics.com/mp/collect");
    url.searchParams.set("measurement_id", id);
    url.searchParams.set("api_secret", secret);
    const result = await fetch(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(4500),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: link.client_id,
        consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
        events: [{ name: pi ? "purchase" : "refund", params }],
      }),
    });
    // On an ambiguous timeout leave the claim pending for review, never double-count.
    if (!result.ok) return reply(503);
    const mark = await db.from("studio_analytics_events").update({ delivered: true }).eq("event_key", key);
    return reply(mark.error ? 503 : 200);
  } catch { return reply(503); }
});
