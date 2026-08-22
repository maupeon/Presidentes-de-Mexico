import { findPresident } from "@/lib/presidentes";
import {
  buildStripeRanking,
  isPaidAppSession,
  retrieveCheckoutSession,
} from "@/lib/stripe-ranking";

const SESSION_ID_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9]+$/;

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Método no permitido." });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  const sessionId = String(req.query.session_id || "");
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    return res.status(400).json({ error: "La confirmación de pago no es válida." });
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(503).json({ error: "Stripe no está conectado." });

  try {
    const session = await retrieveCheckoutSession(secret, sessionId);
    if (!isPaidAppSession(session)) {
      return res.status(409).json({ error: "Stripe todavía no confirma este pago." });
    }

    const president = findPresident(session.metadata?.president_id);
    if (!president) return res.status(404).json({ error: "No encontramos al presidente de esta puja." });

    const ranking = await buildStripeRanking(secret, session);
    const rankingEntry = ranking.find((item) => String(item.id) === String(president.id));
    const rank = ranking.findIndex((item) => String(item.id) === String(president.id)) + 1;

    return res.status(200).json({
      payment: {
        president: {
          id: president.id,
          name: president.name,
          img: president.img,
          tiempo: president.tiempo,
          partido: president.partido,
        },
        amount: Math.round((session.amount_total || 0) / 100),
        supporter: session.metadata?.supporter || "Anónimo",
        rank,
        total: rankingEntry?.total || 0,
        backers: rankingEntry?.backers || 0,
        paidAt: new Date(session.created * 1000).toISOString(),
      },
    });
  } catch (error) {
    return res.status(502).json({ error: "No pudimos confirmar el pago con Stripe." });
  }
}
