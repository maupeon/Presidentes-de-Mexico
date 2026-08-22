import { demoTotals, presidentesUnicos } from "@/lib/presidentes";
import { buildStripeRanking } from "@/lib/stripe-ranking";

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

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Método no permitido." });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(200).json({ mode: "demo", ranking: demoRanking() });

  try {
    const ranking = await buildStripeRanking(secret);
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
