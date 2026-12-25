// Keep Supabase JWT verification ON here. No Stripe charge, booking write or GA request.
import Stripe from "npm:stripe@14.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const env = (name: string) => Deno.env.get(name)?.trim();
const visits = "studio_analytics_visits";
const revoked = "studio_analytics_revocations";
const day = 86400000;

Deno.serve(async req => {
  const origin = req.headers.get("origin") || "";
  if (!["https://www.23photostudio.com","https://23photostudio.com"].includes(origin)) {
    return new Response(null, { status: 403 });
  }
  const headers = {
    "Access-Control-Allow-Origin": origin, "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization,content-type",
    "Access-Control-Allow-Methods": "POST,OPTIONS", "Cache-Control": "no-store",
  };
  const reply = (status = 204) => new Response(null, { status, headers });
  if (req.method === "OPTIONS") return reply();
  if (req.method !== "POST") return reply(405);
  if (!req.headers.get("authorization")?.startsWith("Bearer ")) return reply(401);
  if (Number(req.headers.get("content-length")) > 2048) return reply(413);
  try {
    const body = await req.text();
    if (body.length > 2048) return reply(413);
    const {action, consent_id, consent_version, intent, client_id, session_id, proof} = JSON.parse(body);
    if (typeof consent_id !== "string" ||
      !/^[0-9a-f]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(consent_id)) return reply(400);
    const db = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const unlink = async () => {
      const result = await db.from(visits).delete().eq("consent_id", consent_id);
      if (result.error) throw Error("unlink unavailable");
    };
    if (action === "withdraw") {
      const stop = await db.from(revoked).upsert({consent_id}, {ignoreDuplicates: true});
      if (stop.error) return reply(503);
      await unlink();
      return reply();
    }
    if (action !== "link" || consent_version !== 3 ||
      typeof intent !== "string" || !/^pi_[a-zA-Z0-9]{10,80}$/.test(intent) ||
      typeof client_id !== "string" || !/^\d{1,20}\.\d{1,20}$/.test(client_id) ||
      typeof session_id !== "string" || !/^[1-9]\d{0,12}$/.test(session_id) ||
      typeof proof !== "string" || !/^[0-9a-f]{64}$/.test(proof)) return reply(400);
    if (env("STUDIO_ANALYTICS_ENABLED") !== "true" || !env("GA4_API_SECRET") ||
      !env("STUDIO_ANALYTICS_SIGNING_SECRET")) return reply();
    // Only a fresh unpaid intent from this site's checkout can be linked.
    const stripe = new Stripe(env("STRIPE_SECRET_KEY")!, { timeout: 3500, maxNetworkRetries: 0 });
    const pi = await stripe.paymentIntents.retrieve(intent).catch(() => null);
    if (!pi || !pi.livemode || !pi.client_secret || pi.currency !== "usd" ||
      pi.status !== "requires_payment_method" || pi.metadata.agreedToTerms !== "true" ||
      pi.amount !== Math.round(Number(pi.metadata.totalPrice) * 100) ||
      Math.abs(Date.now()/1000 - pi.created) > 600) return reply();
    // Prove possession of the existing checkout without sending its secret to this endpoint.
    const input = new TextEncoder().encode(JSON.stringify([pi.client_secret, consent_id, client_id, session_id]));
    const expected = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
    let different = 0;
    for (let i=0;i<expected.length;i++) different |= expected[i] ^ parseInt(proof.slice(i*2,i*2+2),16);
    if (different) return reply();
    const stopped = async () => {
      const check = await db.from(revoked).select("consent_id").eq("consent_id", consent_id).maybeSingle();
      if (check.error) throw Error("verification unavailable");
      return !!check.data;
    };
    if (await stopped()) return reply();
    const result = await db.from(visits).insert({
      intent, consent_id, client_id, session_id, consent_version, amount_cents: pi.amount,
    });
    if (result.error && result.error.code !== "23505") return reply(503);
    if (await stopped()) await unlink();
    await db.from(visits).delete().lt("created_at", new Date(Date.now()-90*day).toISOString());
    await db.from(revoked).delete().lt("created_at", new Date(Date.now()-day).toISOString());
    return reply();
  } catch { return reply(503); }
});
