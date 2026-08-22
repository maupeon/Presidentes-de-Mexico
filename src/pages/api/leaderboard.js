import { demoTotals, presidentesUnicos } from "@/lib/presidentes";

const APP_ID = "la-silla-v1";

function baseRanking() {
  return presidentesUnicos.map((president) => ({
    ...president,
    total: 0,
    backers: 0,
    lastBid: null,
    lastSupporter: null,
  }));
}

function demoRanking() {
  const now = Date.now();
  return baseRanking()
    .map((president) => {
      const seed = demoTotals[president.id];
      return seed
        ? { ...president, ...seed, lastBid: new Date(now - seed.hoursAgo * 3600000).toISOString() }
        : president;
    })
    .sort((a, b) => b.total - a.total || b.id - a.id);
}

async function paidSessions(secret) {
  const sessions = [];
  let startingAfter = null;

  for (let page = 0; page < 3; page += 1) {
    const query = new URLSearchParams({ limit: "100", status: "complete" });
    if (startingAfter) query.set("starting_after", startingAfter);

    const response = await fetch(`https://api.stripe.com/v1/checkout/sessions?${query}`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message || "Stripe no respondió correctamente.");

    sessions.push(...payload.data);
    if (!payload.has_more || !payload.data.length) break;
    startingAfter = payload.data[payload.data.length - 1].id;
  }

  return sessions.filter(
    (session) => session.payment_status === "paid" && session.metadata?.app === APP_ID
  );
}

async function paidIntents(secret) {
  const intents = [];
  let pageToken = null;

  for (let page = 0; page < 10; page += 1) {
    const query = new URLSearchParams({
      limit: "100",
      query: `metadata["app"]:"${APP_ID}" AND status:"succeeded"`,
    });
    if (pageToken) query.set("page", pageToken);

    const response = await fetch(`https://api.stripe.com/v1/payment_intents/search?${query}`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message || "Stripe Search no respondió correctamente.");

    intents.push(...payload.data);
    if (!payload.has_more || !payload.next_page) break;
    pageToken = payload.next_page;
  }

  return intents;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Método no permitido." });

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(200).json({ mode: "demo", ranking: demoRanking() });

  try {
    const ranking = baseRanking();
    const byId = new Map(ranking.map((president) => [String(president.id), president]));
    let payments;
    try {
      payments = await paidIntents(secret);
    } catch {
      // Stripe Search no está disponible en todas las cuentas/regiones.
      payments = await paidSessions(secret);
    }

    for (const payment of payments) {
      const president = byId.get(String(payment.metadata?.president_id));
      if (!president) continue;
      const amount = payment.object === "payment_intent" ? payment.amount_received : payment.amount_total;
      president.total += Math.round((amount || 0) / 100);
      president.backers += 1;
      const createdAt = new Date(payment.created * 1000).toISOString();
      if (!president.lastBid || createdAt > president.lastBid) {
        president.lastBid = createdAt;
        president.lastSupporter = payment.metadata?.supporter || "Anónimo";
      }
    }

    ranking.sort((a, b) => b.total - a.total || new Date(a.lastBid || 0) - new Date(b.lastBid || 0));
    return res.status(200).json({ mode: "live", ranking });
  } catch (error) {
    return res.status(200).json({
      mode: "demo",
      stripeReady: false,
      warning: "Stripe todavía no está conectado.",
      ranking: demoRanking(),
    });
  }
}
