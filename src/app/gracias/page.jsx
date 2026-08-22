"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

const confetti = Array.from({ length: 30 }, (_, index) => ({
  x: `${((index * 47) % 112) - 56}vw`,
  y: `${((index * 71) % 72) - 28}vh`,
  rotation: `${180 + ((index * 83) % 540)}deg`,
  delay: `${(index % 6) * 24}ms`,
  color: ["#e2523f", "#211f1a", "#e5ad32", "#5f8e68", "#f4d6ce"][index % 5],
}));

function imageUrl(path) {
  return path?.replace(/^\./, "") || "/favicon.ico";
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function Celebration({ active }) {
  if (!active) return null;

  return (
    <div className="confetti" aria-hidden="true">
      {confetti.map((piece, index) => (
        <i
          className="confetti-piece"
          key={index}
          style={{
            "--confetti-x": piece.x,
            "--confetti-y": piece.y,
            "--confetti-rotation": piece.rotation,
            "--confetti-delay": piece.delay,
            "--confetti-color": piece.color,
          }}
        />
      ))}
    </div>
  );
}

export default function ThankYouPage() {
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Confirmando tu lugar con Stripe…");
  const [shared, setShared] = useState(false);

  useEffect(() => {
    let active = true;
    let retryTimer;
    const sessionId = new URLSearchParams(window.location.search).get("session_id");

    if (!sessionId) {
      setError("No encontramos la referencia de este pago.");
      return undefined;
    }

    async function confirmPayment(attempt = 0) {
      try {
        const response = await fetch(`/api/checkout-session?session_id=${encodeURIComponent(sessionId)}`, {
          cache: "no-store",
        });
        const payload = await response.json();

        if (response.status === 409 && attempt < 4) {
          if (active) setStatus("Stripe recibió el pago. Estamos acomodando la silla…");
          retryTimer = window.setTimeout(() => confirmPayment(attempt + 1), 1200 * (attempt + 1));
          return;
        }

        if (!response.ok) throw new Error(payload.error || "No pudimos confirmar el pago.");
        if (active) setPayment(payload.payment);
      } catch (confirmationError) {
        if (active) setError(confirmationError.message);
      }
    }

    confirmPayment();
    return () => {
      active = false;
      window.clearTimeout(retryTimer);
    };
  }, []);

  async function shareResult() {
    if (!payment) return;
    const text = `Apoyé a ${payment.president.name} en La Silla. Ahora va en el #${payment.rank}.`;
    const url = `${window.location.origin}/#ranking`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "La Silla", text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setShared(true);
      }
    } catch {
      // Cerrar el menú nativo de compartir no necesita mostrar un error.
    }
  }

  return (
    <main className="thanks-page">
      <header className="site-header thanks-header">
        <a className="brand" href="/" aria-label="La Silla, inicio">
          <BrandMark />
          <span>la silla</span>
        </a>
        <a className="thanks-header-link" href="/#ranking">Ver el ranking →</a>
      </header>

      <Celebration active={Boolean(payment)} />

      {!payment ? (
        <section className={`thanks-status ${error ? "error" : ""}`} aria-live="polite">
          <span className="thanks-status-mark" aria-hidden="true">{error ? "!" : ""}</span>
          <p>{error || status}</p>
          {error && <a href="/">Volver a La Silla</a>}
        </section>
      ) : (
        <section className="thanks-stage">
          <div className="thanks-copy">
            <span className="thanks-kicker"><i /> Pago confirmado por Stripe</span>
            <h1>
              <span>Gracias por apoyar a</span>
              {payment.president.name}.
            </h1>
            <p>
              Tus {money.format(payment.amount)} ya cuentan. La silla se movió y el ranking quedó actualizado.
            </p>

            <dl className="thanks-receipt">
              <div>
                <dt>Tu apoyo</dt>
                <dd>{money.format(payment.amount)}</dd>
              </div>
              <div>
                <dt>Nueva posición</dt>
                <dd>#{payment.rank}</dd>
              </div>
              <div>
                <dt>Total acumulado</dt>
                <dd>{money.format(payment.total)}</dd>
              </div>
            </dl>

            <div className="thanks-actions">
              <a className="primary-button" href="/#ranking">Ver el ranking</a>
              <button type="button" className="thanks-share" onClick={shareResult}>
                {shared ? "Enlace copiado ✓" : "Compartir resultado"}
              </button>
              <a className="thanks-again" href="/#puja">Apoyar a otro</a>
            </div>
          </div>

          <div className="thanks-portrait" aria-label={`${payment.president.name}, lugar ${payment.rank}`}>
            <span className="thanks-stamp">La silla<br />se movió</span>
            <div className="thanks-portrait-frame">
              <Image
                src={imageUrl(payment.president.img)}
                alt={`Retrato de ${payment.president.name}`}
                width={560}
                height={700}
                priority
                sizes="(max-width: 760px) 220px, 360px"
              />
            </div>
            <span className="thanks-rank"><small>Ahora va en</small>#{payment.rank}</span>
            <p>{payment.president.tiempo} · {payment.president.partido}</p>
          </div>
        </section>
      )}
    </main>
  );
}
