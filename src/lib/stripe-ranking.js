import { presidentesUnicos } from "@/lib/presidentes";

export const STRIPE_APP_ID = "la-silla-v1";

async function stripeGet(secret, path, query) {
  const suffix = query ? `?${query.toString()}` : "";
  const response = await fetch(`https://api.stripe.com/v1/${path}${suffix}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error?.message || "Stripe no respondió correctamente.");
  }

  return payload;
}

export function isPaidAppSession(session) {
  return (
    session?.object === "checkout.session" &&
    session.status === "complete" &&
    session.payment_status === "paid" &&
    session.metadata?.app === STRIPE_APP_ID
  );
}

export async function retrieveCheckoutSession(secret, sessionId) {
  return stripeGet(secret, `checkout/sessions/${encodeURIComponent(sessionId)}`);
}

export async function listPaidCheckoutSessions(secret) {
  const sessions = [];
  let startingAfter = null;

  for (let page = 0; page < 10; page += 1) {
    const query = new URLSearchParams({ limit: "100", status: "complete" });
    if (startingAfter) query.set("starting_after", startingAfter);

    const payload = await stripeGet(secret, "checkout/sessions", query);
    sessions.push(...payload.data);

    if (!payload.has_more || !payload.data.length) break;
    startingAfter = payload.data[payload.data.length - 1].id;
  }

  return sessions.filter(isPaidAppSession);
}

export async function buildStripeRanking(secret, highlightedSession = null) {
  const sessions = await listPaidCheckoutSessions(secret);

  if (isPaidAppSession(highlightedSession) && !sessions.some((session) => session.id === highlightedSession.id)) {
    sessions.unshift(highlightedSession);
  }

  const ranking = presidentesUnicos.map((president) => ({
    ...president,
    total: 0,
    backers: 0,
    lastBid: null,
    lastSupporter: null,
  }));
  const byId = new Map(ranking.map((president) => [String(president.id), president]));

  for (const session of sessions) {
    const president = byId.get(String(session.metadata?.president_id));
    if (!president) continue;

    president.total += Math.round((session.amount_total || 0) / 100);
    president.backers += 1;

    const createdAt = new Date(session.created * 1000).toISOString();
    if (!president.lastBid || createdAt > president.lastBid) {
      president.lastBid = createdAt;
      president.lastSupporter = session.metadata?.supporter || "Anónimo";
    }
  }

  ranking.sort((a, b) => b.total - a.total || new Date(a.lastBid || 0) - new Date(b.lastBid || 0));
  return ranking;
}
