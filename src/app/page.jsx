"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { presidentesUnicos } from "@/lib/presidentes";

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

const BID_STEP = 10;
const MIN_BID = 10;
const MAX_BID = 250000;

const eras = [
  { id: "todos", label: "Todos" },
  { id: "xix", label: "Siglo XIX" },
  { id: "revolucion", label: "Revolución" },
  { id: "posrevolucion", label: "Posrevolución" },
  { id: "contemporaneo", label: "México contemporáneo" },
];

function eraOf(president) {
  const start = Number.parseInt(president.tiempo, 10);
  if (start < 1900) return "xix";
  if (start < 1929) return "revolucion";
  if (start < 1988) return "posrevolucion";
  return "contemporaneo";
}

function imageUrl(path) {
  return path.replace(/^\./, "");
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

function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

export default function Home() {
  const [ranking, setRanking] = useState([]);
  const [mode, setMode] = useState("demo");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("83");
  const [amount, setAmount] = useState(250);
  const [supporter, setSupporter] = useState("");
  const [era, setEra] = useState("todos");
  const [presidentSearch, setPresidentSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  async function loadRanking() {
    try {
      const response = await fetch("/api/leaderboard", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No pudimos cargar el ranking.");
      setRanking(payload.ranking);
      setMode(payload.mode);
    } catch (error) {
      setNotice({ kind: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRanking();
    const refreshRanking = () => loadRanking();
    const refreshTimer = window.setInterval(refreshRanking, 15000);
    window.addEventListener("focus", refreshRanking);

    const params = new URLSearchParams(window.location.search);
    if (params.get("pago") === "exito") {
      setNotice({
        kind: "success",
        text: "Pago recibido. Tu presidente subirá en cuanto Stripe termine de confirmarlo.",
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.get("pago") === "cancelado") {
      setNotice({ kind: "neutral", text: "No se hizo ningún cargo. La silla sigue disponible." });
      window.history.replaceState({}, "", window.location.pathname);
    }

    return () => {
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", refreshRanking);
    };
  }, []);

  const selected = useMemo(
    () => presidentesUnicos.find((president) => String(president.id) === selectedId) || presidentesUnicos[0],
    [selectedId]
  );

  const selectedScore = ranking.find((item) => String(item.id) === selectedId)?.total || 0;
  const leaderScore = ranking[0]?.total || 0;
  const priceForFirst = Math.max(
    MIN_BID,
    Math.ceil((leaderScore - selectedScore + BID_STEP) / BID_STEP) * BID_STEP
  );

  const visibleRanking = useMemo(() => {
    if (era === "todos") return ranking;
    return ranking.filter((president) => eraOf(president) === era);
  }, [era, ranking]);

  const hasPaidRanking = ranking.some((president) => president.total > 0);

  const pickerPresidents = useMemo(() => {
    const query = presidentSearch.trim().toLocaleLowerCase("es-MX");
    if (!query) return visibleRanking;

    return visibleRanking.filter((president) =>
      `${president.name} ${president.partido} ${president.tiempo}`
        .toLocaleLowerCase("es-MX")
        .includes(query)
    );
  }, [presidentSearch, visibleRanking]);

  const latestActivity = useMemo(
    () =>
      [...ranking]
        .filter((item) => item.lastBid)
        .sort((a, b) => new Date(b.lastBid) - new Date(a.lastBid))
        .slice(0, 5),
    [ranking]
  );

  function choosePresident(id, suggested = MIN_BID) {
    setSelectedId(String(id));
    setAmount(Math.max(MIN_BID, Math.ceil(suggested / BID_STEP) * BID_STEP));
    document.querySelector("#puja")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function placeBid(event) {
    event.preventDefault();
    setSubmitting(true);
    setNotice(null);

    try {
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presidentId: selectedId, amount, supporter }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No pudimos iniciar el pago.");

      if (payload.demo) {
        setRanking((current) =>
          current
            .map((item) =>
              String(item.id) === selectedId
                ? {
                    ...item,
                    total: item.total + amount,
                    backers: item.backers + 1,
                    lastBid: new Date().toISOString(),
                  }
                : item
            )
            .sort((a, b) => b.total - a.total)
        );
        setNotice({
          kind: "success",
          text: `Demo lista: ${selected.name} recibió ${money.format(amount)}. Añade tu clave de Stripe para cobrar de verdad.`,
        });
        return;
      }

      window.location.assign(payload.url);
    } catch (error) {
      setNotice({ kind: "error", text: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="La Silla, inicio">
          <BrandMark />
          <span>la silla</span>
        </a>
        <nav aria-label="Navegación principal">
          <a href="#ranking">{hasPaidRanking ? "Ranking" : "Elegir"}</a>
          <a href="#reglas">Reglas</a>
          <a href="#acerca">Qué es</a>
        </nav>
        <span className="light-only" title="Esta página siempre usa modo claro" aria-label="Modo claro permanente">☀</span>
      </header>

      <section className="hero" id="inicio">
        <div className="eyebrow"><span />La presidencia se gana cada seis años. Este ranking, cada peso.</div>
        <h1>¿Quién merece la silla?</h1>
        <p className="hero-copy">
          Un ranking público y descaradamente simple. Impulsa a un presidente; el total recaudado decide su lugar.
        </p>

        <form className="bid-panel" id="puja" onSubmit={placeBid}>
          <p className="claim-line">
            {hasPaidRanking ? "Lleva a " : "Abre el ranking con "}<strong>{selected.name}</strong>{hasPaidRanking ? " al #1 por" : " por"}
          </p>
          <div className="amount-stepper" aria-label="Cantidad de la puja">
            <button type="button" onClick={() => setAmount((value) => Math.max(MIN_BID, value - BID_STEP))} aria-label="Restar diez pesos">−</button>
            <label>
              <span>Cantidad en pesos mexicanos</span>
              <b>$</b>
              <input
                aria-label="Cantidad en pesos mexicanos"
                type="number"
                min={MIN_BID}
                max={MAX_BID}
                step={BID_STEP}
                value={amount}
                onChange={(event) => setAmount(Number(event.target.value))}
              />
            </label>
            <button type="button" onClick={() => setAmount((value) => Math.min(MAX_BID, value + BID_STEP))} aria-label="Sumar diez pesos">+</button>
          </div>
          <button className="price-for-first" type="button" onClick={() => setAmount(priceForFirst)}>
            {hasPaidRanking
              ? `Usar ${money.format(priceForFirst)} para llegar al #1`
              : `Empezar con ${money.format(MIN_BID)}`}
          </button>

          <div className="bid-fields">
            <label className="select-field">
              <span className="field-icon">♙</span>
              <span className="sr-only">Presidente</span>
              <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                {presidentesUnicos.map((president) => (
                  <option value={president.id} key={president.id}>{president.name}</option>
                ))}
              </select>
            </label>
            <label className="text-field">
              <span className="field-icon">✎</span>
              <span className="sr-only">Tu nombre o alias</span>
              <input
                value={supporter}
                maxLength="40"
                onChange={(event) => setSupporter(event.target.value)}
                placeholder="Apodo público (opcional)"
              />
            </label>
            <button className="primary-button" type="submit" disabled={submitting || amount < MIN_BID || amount % BID_STEP !== 0}>
              {submitting
                ? <><Spinner /> Preparando</>
                : mode === "live"
                  ? hasPaidRanking ? "Pujar con Stripe" : "Abrir el ranking"
                  : "Probar puja"}
            </button>
          </div>
          <p className="panel-note">
            Desde $10 MXN, siempre de 10 en 10. Puedes pagar menos que el #1: tu presidente quedará en el lugar que alcance.
          </p>
        </form>

        {!loading && hasPaidRanking && ranking.length >= 3 && (
          <div className="podium-preview" aria-label="Los tres primeros presidentes">
            <div className="podium-preview-title">
              <span>El podio ahora</span>
              <a href="#ranking">Ver ranking completo ↓</a>
            </div>
            <ol>
              {ranking.slice(0, 3).map((president, index) => (
                <li key={president.id}>
                  <span className="podium-number">#{index + 1}</span>
                  <Image
                    src={imageUrl(president.img)}
                    alt={`Retrato de ${president.name}`}
                    width={88}
                    height={88}
                    sizes="44px"
                  />
                  <div>
                    <strong>{president.name}</strong>
                    <span>{president.tiempo}</span>
                  </div>
                  <b>{money.format(president.total)}</b>
                </li>
              ))}
            </ol>
          </div>
        )}

        {notice && (
          <div className={`notice ${notice.kind}`} role="status">
            <span>{notice.kind === "success" ? "✓" : notice.kind === "error" ? "!" : "i"}</span>
            {notice.text}
            <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso">×</button>
          </div>
        )}
      </section>

      <section className="ranking-section" id="ranking">
        <div className="section-heading">
          <div>
            <span className="kicker">{hasPaidRanking ? "El tablero nacional" : "La primera decisión"}</span>
            <h2>{hasPaidRanking ? "Ranking presidencial" : "Escoge al primero"}</h2>
          </div>
          <p>
            {hasPaidRanking
              ? `${ranking.reduce((sum, item) => sum + item.backers, 0)} pujas registradas`
              : "La silla todavía está vacía"}
          </p>
        </div>

        <div className="era-tabs" role="navigation" aria-label="Filtrar por época">
          {eras.map((item) => (
            <button
              key={item.id}
              className={era === item.id ? "active" : ""}
              type="button"
              onClick={() => setEra(item.id)}
              aria-pressed={era === item.id}
            >
              {item.id === "todos" && <span className="tiny-grid" aria-hidden="true" />}
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <ol className="leaderboard loading-board" aria-label="Cargando presidentes">
            {Array.from({ length: 6 }).map((_, index) => <li className="ranking-row skeleton" key={index} />)}
          </ol>
        ) : hasPaidRanking ? (
          <div className="board-layout">
            <ol className="leaderboard">
              {visibleRanking.map((president) => {
                const actualRank = ranking.findIndex((item) => item.id === president.id) + 1;
                const nextAmount = actualRank === 1 ? BID_STEP : Math.max(MIN_BID, (ranking[actualRank - 2]?.total || 0) - president.total + BID_STEP);
                return (
                  <li className={`ranking-row ${actualRank <= 3 ? `podium podium-${actualRank}` : ""}`} key={president.id}>
                    <span className="rank">#{actualRank}</span>
                    <div className="portrait-wrap">
                      <Image
                        src={imageUrl(president.img)}
                        alt={`Retrato de ${president.name}`}
                        width={104}
                        height={134}
                        sizes="52px"
                      />
                    </div>
                    <div className="president-copy">
                      <h3>{president.name}</h3>
                      <p>{president.tiempo} · {president.partido}</p>
                      <span>{president.backers ? `${president.backers} ${president.backers === 1 ? "puja" : "pujas"}` : "Aún sin apoyo"}</span>
                    </div>
                    <div className="score">
                      <strong>{money.format(president.total)}</strong>
                      <button type="button" onClick={() => choosePresident(president.id, nextAmount)}>
                        {actualRank === 1 ? "Defender por $10" : `Subir por ${money.format(nextAmount)}`}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>

            <aside className="activity-card" aria-labelledby="activity-title">
              <div className="activity-title">
                <span className="pulse-dot" />
                <h3 id="activity-title">Últimos movimientos</h3>
              </div>
              {latestActivity.length ? (
                <ul>
                  {latestActivity.map((item) => (
                    <li key={item.id}>
                      <Image src={imageUrl(item.img)} alt="" width={68} height={68} sizes="34px" />
                      <div><strong>{item.name}</strong><span>{item.lastSupporter ? `${item.lastSupporter} · ` : ""}va en #{ranking.findIndex((entry) => entry.id === item.id) + 1}</span></div>
                      <b>{money.format(item.total)}</b>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty-activity">La historia espera su primera puja.</p>}
              <p className="live-note"><span /> Los pagos confirmados actualizan este tablero.</p>
            </aside>
          </div>
        ) : (
          <div className="president-picker">
            <label className="picker-search">
              <span aria-hidden="true">⌕</span>
              <span className="sr-only">Buscar presidente</span>
              <input
                type="search"
                value={presidentSearch}
                onChange={(event) => setPresidentSearch(event.target.value)}
                placeholder="Buscar por nombre, partido o año"
              />
            </label>

            {pickerPresidents.length ? (
              <div className="picker-grid">
                {pickerPresidents.map((president) => (
                  <button
                    className={`picker-option ${String(president.id) === selectedId ? "selected" : ""}`}
                    key={president.id}
                    type="button"
                    onClick={() => choosePresident(president.id)}
                    aria-label={`Elegir a ${president.name}`}
                  >
                    <Image
                      src={imageUrl(president.img)}
                      alt=""
                      width={96}
                      height={120}
                      sizes="48px"
                    />
                    <span>
                      <strong>{president.name}</strong>
                      <small>{president.tiempo} · {president.partido}</small>
                    </span>
                    <i aria-hidden="true">→</i>
                  </button>
                ))}
              </div>
            ) : (
              <p className="picker-empty">No encontramos a nadie con esa búsqueda.</p>
            )}
          </div>
        )}
      </section>

      <section className="rules-section" id="reglas">
        <div className="rules-intro">
          <span className="kicker">Sin letra chiquita</span>
          <h2>Tres reglas.<br />Ni una más.</h2>
        </div>
        <div className="rules-list">
          <article><span>01</span><h3>El dinero es el ranking</h3><p>Cada peso suma al total del presidente. Los empates respetan quién llegó primero.</p></article>
          <article><span>02</span><h3>Stripe decide</h3><p>Sólo aparece una puja cuando Checkout la marca como pagada. Un intento o cancelación no cuenta.</p></article>
          <article><span>03</span><h3>Esto no es política</h3><p>Es un experimento satírico e independiente. El dinero no llega a partidos, campañas ni expresidentes.</p></article>
        </div>
      </section>

      <footer id="acerca">
        <div className="footer-brand"><BrandMark /><span>la silla</span></div>
        <p>Un mercado de atención para la historia de México.<br />Hecho con humor, no con afiliación política.</p>
        <a href="#inicio">Volver arriba ↑</a>
      </footer>
    </main>
  );
}
