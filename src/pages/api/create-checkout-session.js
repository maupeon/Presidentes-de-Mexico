import { findPresident } from "@/lib/presidentes";

const APP_ID = "la-silla-v1";
const MIN_AMOUNT = 10;
const MAX_AMOUNT = 250000;
const BID_STEP = 10;

function cleanSupporter(value) {
  return String(value || "Anónimo")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40) || "Anónimo";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });

  const president = findPresident(req.body?.presidentId);
  const amount = Number(req.body?.amount);
  const supporter = cleanSupporter(req.body?.supporter);

  if (!president) return res.status(400).json({ error: "Elige un presidente válido." });
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT || amount % BID_STEP !== 0) {
    return res.status(400).json({ error: `La puja debe ser un múltiplo de $${BID_STEP} entre $${MIN_AMOUNT} y $${MAX_AMOUNT} MXN.` });
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(200).json({ demo: true });

  const origin = process.env.NEXT_PUBLIC_SITE_URL || req.headers.origin || `https://${req.headers.host}`;
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("locale", "es");
  params.set("submit_type", "donate");
  params.set("success_url", `${origin}/?pago=exito&session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${origin}/?pago=cancelado`);
  params.set("line_items[0][price_data][currency]", "mxn");
  params.set("line_items[0][price_data][unit_amount]", String(amount * 100));
  params.set("line_items[0][price_data][product_data][name]", `Impulso para ${president.name}`);
  params.set("line_items[0][price_data][product_data][description]", `Puja pública en La Silla · ${president.tiempo}`);
  params.set("line_items[0][quantity]", "1");
  params.set("metadata[app]", APP_ID);
  params.set("metadata[president_id]", String(president.id));
  params.set("metadata[president_name]", president.name);
  params.set("metadata[supporter]", supporter);
  params.set("metadata[contribution_mxn]", String(amount));
  params.set("payment_intent_data[metadata][app]", APP_ID);
  params.set("payment_intent_data[metadata][president_id]", String(president.id));
  params.set("payment_intent_data[metadata][supporter]", supporter);

  try {
    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });
    const session = await stripeResponse.json();
    if (!stripeResponse.ok) throw new Error(session.error?.message || "Stripe rechazó la sesión.");

    return res.status(200).json({ url: session.url });
  } catch (error) {
    return res.status(502).json({
      error: "No pudimos iniciar Checkout. Revisa la clave secreta de Stripe e inténtalo de nuevo.",
    });
  }
}
