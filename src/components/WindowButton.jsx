import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

function getVisitorId() {
  let id = localStorage.getItem("lbv_visitor_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("lbv_visitor_id", id);
  }
  return id;
}

export default function WindowButton({ filmId }) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setIsOpen(false);
    async function check() {
      try {
        if (!filmId) return;
        const { data, error } = await supabase.from("film_windows")
          .select("id").eq("film_id", filmId)
          .eq("session_id", getVisitorId()).maybeSingle();
        if (error) throw error;
        if (!cancelled) setIsOpen(!!data);
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Impossible de vérifier votre fenêtre.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    check();
    return () => { cancelled = true; };
  }, [filmId]);

  async function toggleWindow() {
    if (!filmId || loading || busy) return;
    setBusy(true);
    setError("");
    try {
      const visitorId = getVisitorId();
      const { error } = isOpen
        ? await supabase.from("film_windows").delete().eq("film_id", filmId).eq("session_id", visitorId)
        : await supabase.from("film_windows").insert({ film_id: filmId, session_id: visitorId });
      if (error) throw error;
      setIsOpen(!isOpen);
    } catch (e) {
      console.error(e);
      setError("La modification a échoué. Réessayez.");
    } finally { setBusy(false); }
  }

  const panel = (origin, direction) => ({
    transformOrigin: origin,
    transform: isOpen ? `scaleX(-0.65) skewY(${direction * 12}deg)` : "scaleX(1)",
  });
  return (
    <div>
      <button type="button" onClick={toggleWindow} disabled={!filmId || loading || busy}
        aria-pressed={isOpen} aria-busy={loading || busy}
        className="group flex w-full items-center gap-3 md:gap-5 px-4 py-4 text-left text-black transition-colors duration-500 disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        style={{ backgroundColor: isOpen ? "#00C49A" : "#FFB800", fontFamily: '"Space Grotesk", sans-serif' }}>
        <svg aria-hidden="true" viewBox="0 0 80 64" className="h-12 w-14 md:h-16 md:w-20 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
          <rect x="20" y="10" width="40" height="44" />
          <g className="transition-transform duration-[450ms] ease-in-out motion-reduce:transition-none" style={panel("20px 32px", 1)}>
            <rect x="20" y="10" width="20" height="44" /><path d="M20 32H40" />
          </g>
          <g className="transition-transform duration-[450ms] ease-in-out motion-reduce:transition-none" style={panel("60px 32px", -1)}>
            <rect x="40" y="10" width="20" height="44" /><path d="M40 32H60" />
          </g>
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-base md:text-xl font-bold leading-tight">{loading ? "CHARGEMENT…" : isOpen ? "FENÊTRE OUVERTE" : "OUVRIR UNE FENÊTRE"}</span>
          <span className="mt-1 block text-xs md:text-sm leading-snug">{isOpen ? "Vous suivez ce film. Cliquez pour le retirer." : "Retrouvez ce film et suivez son actualité."}</span>
        </span>
        <span aria-hidden="true" className="text-2xl shrink-0">{isOpen ? "✓" : "+"}</span>
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
