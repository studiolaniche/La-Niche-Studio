import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import usePublicNews from "../hooks/usePublicNews";

const COLORS = [
  "#FF0054",
  "#0096FF",
  "#00C49A",
  "#FFB800",
  "#C83CB9",
];

const HERO_PALETTE = [
  "#E94B35",
  "#F2C14E",
  "#2A9D8F",
  "#3A86FF",
  "#C77DFF",
  "#FF6B9A",
];

const FLICKER_FONTS = [
  {
    className: "font-flicker-anton",
    letterSpacing: "-0.035em",
    lineHeight: 0.82,
    transform: "scaleX(0.98)",
  },
  {
    className: "font-flicker-archivo",
    letterSpacing: "-0.075em",
    lineHeight: 0.84,
    transform: "scaleX(0.9)",
  },
  {
    className: "font-flicker-bebas",
    letterSpacing: "0.005em",
    lineHeight: 0.78,
    transform: "scaleX(1.03)",
  },
  {
    className: "font-flicker-cormorant",
    letterSpacing: "-0.055em",
    lineHeight: 0.76,
    transform: "scaleX(1)",
  },
  {
    className: "font-flicker-dm-serif",
    letterSpacing: "-0.065em",
    lineHeight: 0.8,
    transform: "scaleX(0.94)",
  },
  {
    className: "font-flicker-ibm",
    letterSpacing: "-0.09em",
    lineHeight: 0.84,
    transform: "scaleX(0.78)",
  },
  {
    className: "font-flicker-inter",
    letterSpacing: "-0.085em",
    lineHeight: 0.8,
    transform: "scaleX(0.92)",
  },
  {
    className: "font-flicker-oswald",
    letterSpacing: "-0.045em",
    lineHeight: 0.8,
    transform: "scaleX(0.96)",
  },
  {
    className: "font-flicker-playfair",
    letterSpacing: "-0.07em",
    lineHeight: 0.76,
    transform: "scaleX(0.92)",
  },
];

/*
  La police finale n’est pas incluse dans le tirage aléatoire.
  Elle apparaît seulement à la fin des cinq secondes.
*/
const REFERENCE_FONT = {
  className: "font-title-reference",
  letterSpacing: "-0.065em",
  lineHeight: 0.8,
  transform: "scaleX(1)",
};

const FLICKER_DURATION = 5000;

const FALLBACK_THUMB = "/miniatures/placeholder.jpg";
const HELLOASSO_URL = "https://www.helloasso.com/associations/la-niche-studio/formulaires/2";

function shuffleArray(array) {
  const shuffled = [...array];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));

    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[index],
    ];
  }

  return shuffled;
}

function getRandomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function hexToRgb(hexColor) {
  const cleanHex = hexColor.replace("#", "");

  const normalizedHex =
    cleanHex.length === 3
      ? cleanHex
          .split("")
          .map((character) => character + character)
          .join("")
      : cleanHex;

  return {
    red: parseInt(normalizedHex.slice(0, 2), 16),
    green: parseInt(normalizedHex.slice(2, 4), 16),
    blue: parseInt(normalizedHex.slice(4, 6), 16),
  };
}

function getRelativeLuminance(hexColor) {
  const { red, green, blue } = hexToRgb(hexColor);

  const channels = [red, green, blue].map((channel) => {
    const normalized = channel / 255;

    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  });

  return (
    0.2126 * channels[0] +
    0.7152 * channels[1] +
    0.0722 * channels[2]
  );
}

function getRandomHeroTheme() {
  const backgroundColor = getRandomItem(HERO_PALETTE);
  const luminance = getRelativeLuminance(backgroundColor);
  const isLightBackground = luminance > 0.42;

  return {
    backgroundColor,

    textColor: isLightBackground ? "#111111" : "#FFFFFF",

    subtleTextColor: isLightBackground
      ? "rgba(17, 17, 17, 0.64)"
      : "rgba(255, 255, 255, 0.70)",

    faintTextColor: isLightBackground
      ? "rgba(17, 17, 17, 0.48)"
      : "rgba(255, 255, 255, 0.52)",

    borderColor: isLightBackground
      ? "rgba(17, 17, 17, 0.24)"
      : "rgba(255, 255, 255, 0.28)",
  };
}

function getFilmThumbnail(film) {
  return (
    film.miniature_url ||
    film.hero_image_url ||
    (film.vimeo_id
      ? `https://vumbnail.com/${film.vimeo_id}.jpg`
      : FALLBACK_THUMB)
  );
}

function getFilmUrl(film) {
  return `/film/${film.slug || film.id}`;
}

function getDirectors(film) {
  return [film.realisateur_1, film.realisateur_2]
    .filter(Boolean)
    .join(" & ");
}

function getStableColor(text) {
  if (!text) {
    return "#666666";
  }

  let hash = 0;

  for (let index = 0; index < text.length; index += 1) {
    hash = text.charCodeAt(index) + ((hash << 5) - hash);
  }

  const hue = Math.abs(hash) % 360;

  return `hsl(${hue}, 70%, 45%)`;
}

function MobileIntroHero() {
  const theme = useMemo(() => getRandomHeroTheme(), []);

  const [activeFont, setActiveFont] = useState(() =>
    getRandomItem(FLICKER_FONTS)
  );

  const [flickerFinished, setFlickerFinished] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setActiveFont(REFERENCE_FONT);
      setFlickerFinished(true);
      return undefined;
    }

    let timeoutId;
    let previousIndex = -1;
    let cancelled = false;

    const startTime = performance.now();

    function scheduleNextFont() {
      if (cancelled) {
        return;
      }

      const elapsed = performance.now() - startTime;

      if (elapsed >= FLICKER_DURATION) {
        setActiveFont(REFERENCE_FONT);
        setFlickerFinished(true);
        return;
      }

      const progress = elapsed / FLICKER_DURATION;

      /*
        Rapide au début, puis de plus en plus lent.
        Environ 65 ms au départ et 450 ms à la fin.
      */
      const delay = 65 + Math.pow(progress, 2.3) * 385;

      let nextIndex;

      do {
        nextIndex = Math.floor(Math.random() * FLICKER_FONTS.length);
      } while (
        FLICKER_FONTS.length > 1 &&
        nextIndex === previousIndex
      );

      previousIndex = nextIndex;
      setActiveFont(FLICKER_FONTS[nextIndex]);

      timeoutId = window.setTimeout(scheduleNextFont, delay);
    }

    scheduleNextFont();

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const smallTextColor = getRelativeLuminance(theme.backgroundColor) > 0.18 ? "#111111" : "#FFFFFF";
  return (
    <section className="lbv-mobile-hero" style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}>
      <h1
        className={`title-font-flicker lbv-mobile-title ${activeFont.className} ${flickerFinished ? "title-font-flicker-finished" : ""}`}
        style={{ letterSpacing: activeFont.letterSpacing, lineHeight: activeFont.lineHeight, transform: activeFont.transform }}
        aria-label="La Baie Vitrée"
      >
        <span className="block whitespace-nowrap" aria-hidden="true">La Baie</span>
        <span className="block whitespace-nowrap" aria-hidden="true">Vitrée</span>
      </h1>
      <p className="text-sm font-medium" style={{ color: smallTextColor }}>La plateforme grenobloise du court métrage indépendant.</p>
      <a href="#a-l-affiche" className="lbv-mobile-discover" style={{ color: smallTextColor }}>
        Découvrir les films <span aria-hidden="true">↓</span>
      </a>
    </section>
  );
}

function MobileFilmCard({ film, large = false }) {
  const title = film.titre || "Sans titre";
  const directors = getDirectors(film);
  return (
    <Link to={getFilmUrl(film)} className="lbv-mobile-film-card" aria-label={`Découvrir ${title}`}>
      <div className="relative aspect-video overflow-hidden bg-white/10">
        <img src={getFilmThumbnail(film)} alt="" loading="lazy" decoding="async"
          className="h-full w-full object-cover"
          onError={event => {
            if (!event.currentTarget.src.endsWith(FALLBACK_THUMB)) event.currentTarget.src = FALLBACK_THUMB;
          }} />
        {large && <span className="lbv-mobile-play" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </span>}
      </div>
      <h3 className="mt-2 break-words text-base font-bold leading-tight">{title}</h3>
      {(directors || film.annee) && <p className="mt-1 text-xs leading-snug text-white/65">{[directors, film.annee].filter(Boolean).join(" · ")}</p>}
    </Link>
  );
}

function EditorialSection({ editos, showHeading = true }) {
  if (!editos.length) return null;

  return (
    <section className="border-b border-black/10 bg-white text-black">
      <div className="mx-auto max-w-6xl px-5 py-14 md:px-10">
        {showHeading && <p className="mb-8 text-[10px] font-bold uppercase tracking-[0.28em] text-black/45">
          Éditos / Actualités
        </p>}
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {editos.map((edito) => (
            <article key={edito.id} className="border-t border-black/20 pt-6">
              {edito.image_url && (
                <img
                  src={edito.image_url}
                  alt={edito.titre || ""}
                  loading="lazy"
                  decoding="async"
                  className="mb-6 aspect-video w-full object-cover"
                />
              )}
              <h2 className="text-3xl font-black leading-tight tracking-tight">
                {edito.titre}
              </h2>
              {edito.texte && (
                <p className="mt-4 whitespace-pre-wrap break-words text-base leading-relaxed text-black/65">
                  {edito.texte}
                </p>
              )}
              {edito.url && edito.url !== "#" && (
                <a
                  href={edito.url}
                  className="mt-6 flex items-center justify-between border-t border-black/20 pt-4 text-xs font-bold uppercase tracking-[0.18em]"
                >
                  Lire la suite
                  <span className="text-2xl font-light">→</span>
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// Navigation tactile native + commandes explicites, sans défilement automatique.
function MobileFilmCarousel({ id, title, films, loading = false, error = false }) {
  const rowRef = useRef(null);
  const [edges, setEdges] = useState({ overflow: false, previous: false, next: false });

  useEffect(() => {
    const row = rowRef.current;
    if (!row) {
      setEdges({ overflow: false, previous: false, next: false });
      return;
    }
    const update = () => {
      const max = Math.max(0, row.scrollWidth - row.clientWidth);
      const next = { overflow: max > 2, previous: row.scrollLeft > 2, next: row.scrollLeft < max - 2 };
      setEdges(current => current.overflow === next.overflow && current.previous === next.previous && current.next === next.next ? current : next);
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [films.length, loading]);

  function move(direction) {
    const row = rowRef.current;
    if (!row || row.children.length < 2) return;
    // Un clic correspond à une carte entière, espacement compris.
    const first = row.children[0].getBoundingClientRect();
    const second = row.children[1].getBoundingClientRect();
    const step = Math.abs(second.left - first.left);
    row.scrollBy({
      left: direction * step,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section id={id} className="lbv-mobile-section" aria-labelledby={`${id}-heading`}>
      <div className="lbv-mobile-section-heading">
        <h2 id={`${id}-heading`}>{title}</h2>
        <div className="lbv-carousel-actions">
          {edges.overflow && <div className="lbv-carousel-arrows" role="group" aria-label="Défiler les films">
            <button type="button" aria-label={`Films précédents — ${title}`} aria-controls={`${id}-row`}
              disabled={!edges.previous} onClick={() => move(-1)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
            <button type="button" aria-label={`Films suivants — ${title}`} aria-controls={`${id}-row`}
              disabled={!edges.next} onClick={() => move(1)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>}
        </div>
      </div>
      {loading ? <div className="mx-4 aspect-video animate-pulse bg-white/10" role="status" aria-label="Chargement des films" /> :
        error ? <p role="alert" className="px-4 text-sm text-white/65">Nouveautés indisponibles pour le moment.</p> :
        films.length ? <div id={`${id}-row`} ref={rowRef}
          className="lbv-mobile-film-row"
          aria-label={title}>
          {films.map(film => <MobileFilmCard key={film.id} film={film} />)}
        </div> : <p className="px-4 text-sm text-white/65">Aucun film disponible pour le moment.</p>}
    </section>
  );
}

function MobileHome() {
  const { films, loading, error } = usePublicNews();

  return (
    <div className="bg-black text-white md:hidden">
      <MobileIntroHero />
      <MobileFilmCarousel id="a-l-affiche" title="Nouveautés."
        films={films} loading={loading} error={error} />
      <Link to="/catalogue" className="mx-5 mb-4 mt-5 flex min-h-[50px] items-center justify-between border border-[#FFB800] px-4 py-3 text-sm font-bold text-[#FFB800] transition-colors hover:bg-[#FFB800] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB800]">
        Voir le catalogue complet <span aria-hidden="true" className="text-xl">→</span>
      </Link>
      <a href={HELLOASSO_URL} target="_blank" rel="noopener noreferrer"
        aria-label="Faire un don sur HelloAsso (nouvel onglet)"
        className="mx-5 mb-2 mt-4 flex min-h-[48px] items-center justify-between border border-white/40 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB800]">
        Faire un don <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}

// Un seul affichage est monté : pas de miniatures desktop chargées sur mobile.
function useMobileHome() {
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return mobile;
}

export function Actualites() {
  const [editos, setEditos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await supabase.from("editos").select("*").eq("is_published", true)
          .order("poids", { ascending: false }).order("created_at", { ascending: false });
        if (result.error) throw result.error;
        if (!cancelled) setEditos(result.data || []);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);
  return <div className="min-h-[60vh] bg-white text-black">
    <h1 className="mx-auto max-w-6xl px-5 pt-10 text-4xl font-black tracking-tight md:px-10">Actualités.</h1>
    {loading ? <p role="status" className="p-5">Chargement…</p> :
      error ? <p role="alert" className="p-5">Impossible de charger les actualités pour le moment.</p> :
      editos.length ? <EditorialSection editos={editos} showHeading={false} /> :
      <p className="p-5">Aucune actualité pour le moment.</p>}
  </div>;
}

function DesktopTile({ item, index, fixedColor }) {
  if (item.type === "title") {
    return (
      <div
        className="flex items-center justify-center overflow-hidden p-6 transition-colors duration-500 motion-reduce:transition-none"
        style={{
          backgroundColor: fixedColor || COLORS[index % COLORS.length],
        }}
      >
        <p className="text-center text-6xl font-black uppercase leading-none tracking-tight lg:text-8xl">
          {item.content}
        </p>
      </div>
    );
  }

  if (item.type === "intro") {
    return (
      <div
        className="flex flex-col items-center justify-center p-6 text-center transition-colors duration-500 motion-reduce:transition-none"
        style={{
          backgroundColor: fixedColor || COLORS[index % COLORS.length],
        }}
      >
        <p className="max-w-sm text-xl font-light leading-snug lg:text-2xl">
          La plateforme grenobloise du court-métrage indépendant.
        </p>

        <div className="mt-6 flex gap-3">
          <Link
            to="/nouveautes"
            className="rounded bg-white px-4 py-2 text-sm font-semibold text-black"
          >
            Nouveautés
          </Link>

          <Link
            to="/catalogue"
            className="rounded border border-white px-4 py-2 text-sm font-semibold"
          >
            Catalogue
          </Link>
        </div>
      </div>
    );
  }

  if (item.type === "edito") {
    const edito = item.edito;
    const content = (
      <>
        {edito.image_url && (
          <img src={edito.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
        )}
        {edito.image_url && <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-black/35" />}
        <div className="relative z-10 flex h-full min-h-0 flex-col justify-between gap-2 p-4 lg:p-6" style={{ color: edito.image_url ? "#fff" : item.theme.textColor }}>
          <span className="absolute left-3 top-3 rounded-full bg-[#9333EA] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">Édito</span>
          <div className="h-5 shrink-0" aria-hidden="true" />
          <div className="min-h-0 overflow-auto">
            <h2 className="break-words text-xl font-black leading-tight tracking-tight lg:text-3xl">{edito.titre}</h2>
            {edito.texte && <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed lg:text-sm">{edito.texte}</p>}
          </div>
          {edito.url && edito.url !== "#" && <span className="text-xs font-bold uppercase">Découvrir ↗</span>}
        </div>
      </>
    );
    const props = { className: "relative block h-full min-h-0 overflow-hidden", style: { backgroundColor: item.theme.backgroundColor } };
    return edito.url && edito.url !== "#" ? <a {...props} href={edito.url}>{content}</a> : <article {...props}>{content}</article>;
  }

  if (!item.film) {
    return <div className="bg-white/[0.04]" />;
  }

  const film = item.film;
  const image = getFilmThumbnail(film);
  const directors = getDirectors(film);

  return (
    <Link
      to={getFilmUrl(film)}
      className="group relative block overflow-hidden bg-black"
    >
      <img
        src={image}
        alt={film.titre || "Court-métrage"}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        onError={(event) => {
          if (event.currentTarget.src.endsWith(FALLBACK_THUMB)) {
            return;
          }

          event.currentTarget.src = FALLBACK_THUMB;
        }}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent opacity-75 transition-opacity group-hover:opacity-100" />

      {film.genre && (
        <span
          className="absolute left-3 top-3 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white"
          style={{
            backgroundColor: getStableColor(film.genre),
          }}
        >
          {film.genre}
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        <h2 className="text-xl font-black leading-tight">
          {film.titre}
        </h2>

        <p className="mt-2 text-xs text-white/70">
          {directors}
          {directors && film.annee ? " — " : ""}
          {film.annee || ""}
        </p>
      </div>
    </Link>
  );
}

const DYNAMIC_SLOTS = [1, 3, 4, 6, 7, 8, 9, 11];

// Une priorité modérée, sans empêcher les autres éditos de passer.
function editorialCycle(editos) {
  return editos.map(edito => ({
    edito,
    score: -Math.log(Math.max(Math.random(), Number.EPSILON)) /
      (1 + Math.min(3, Math.log10(1 + Math.max(0, Number(edito.poids) || 0))))
  })).sort((a, b) => a.score - b.score).map(item => item.edito);
}

function DesktopHome({ films, editos }) {
  const [tiles, setTiles] = useState([]);
  const [colorOffset, setColorOffset] = useState(() => Math.floor(Math.random() * COLORS.length));
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    let queue = editorialCycle(editos);
    let lastEdito = null;
    let position = -1;
    let current = [];
    function next() {
      if (!queue.length) {
        queue = editorialCycle(editos);
        if (queue.length > 1 && queue[0].id === lastEdito) queue.push(queue.shift());
      }
      const edito = queue.shift();
      const oldPosition = position;
      position = edito ? getRandomItem(DYNAMIC_SLOTS.map((_, i) => i).filter(i => i !== oldPosition)) : -1;
      const used = new Set();
      const updated = Array.from({ length: 8 }, (_, i) => {
        if (i === position) return { type: "edito", edito, theme: getRandomHeroTheme() };
        if (i !== oldPosition && current[i]?.film) {
          used.add(current[i].film.id);
          return current[i];
        }
        return null;
      });
      const pool = shuffleArray(films.filter(film => !used.has(film.id)));
      for (let i = 0; i < updated.length; i++) {
        if (!updated[i]) updated[i] = { type: "film", film: pool.shift() };
      }
      // Renouvelle également un film, si le catalogue le permet.
      const replaceable = updated.map((item, i) => item.film && i !== oldPosition ? i : -1).filter(i => i >= 0);
      if (pool.length && replaceable.length) updated[getRandomItem(replaceable)] = { type: "film", film: pool.shift() };
      current = updated;
      lastEdito = edito?.id;
      setTiles(updated);
    }
    next();
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!media.matches && !document.hidden && !pauseRef.current && window.matchMedia("(min-width: 768px)").matches) next();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [films, editos]);

  // Une couleur commune aux quatre cases identitaires, indépendante des films.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!media.matches && !document.hidden && window.matchMedia("(min-width: 768px)").matches) {
        setColorOffset(previous => (previous + 1 + Math.floor(Math.random() * (COLORS.length - 1))) % COLORS.length);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // La pause est lue par le timer sans réinitialiser la rotation.
  const pauseRef = useRef(false);
  pauseRef.current = paused;

  const fixed = { 0: { type: "title", content: "LA" }, 2: { type: "intro" }, 5: { type: "title", content: "BAIE" }, 10: { type: "title", content: "VITRÉE" } };
  return (
    <div className="hidden h-[calc(100vh-4rem)] grid-cols-2 grid-rows-6 bg-black md:grid lg:grid-cols-4 lg:grid-rows-3" onFocusCapture={() => setPaused(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false); }}>
      {Array.from({ length: 12 }, (_, index) => {
        const item = fixed[index] || tiles[DYNAMIC_SLOTS.indexOf(index)] || { type: "film" };
        return <div key={index} className="relative min-h-0 min-w-0 overflow-hidden" onMouseEnter={() => { if (item.type === "edito") setPaused(true); }} onMouseLeave={() => setPaused(false)}>
          <div key={item.edito?.id ? `edito-${item.edito.id}` : item.film?.id ? `film-${item.film.id}` : item.type} className="h-full w-full [&>*]:h-full desktop-tile-content" style={{ animation: fixed[index] ? undefined : "desktopTileFade 450ms ease-out" }}>
            <DesktopTile item={item} index={index} fixedColor={fixed[index] ? COLORS[colorOffset] : undefined} />
          </div>
        </div>;
      })}
      <style>{`@keyframes desktopTileFade { from { opacity: .35; } to { opacity: 1; } } @media (prefers-reduced-motion: reduce) { .desktop-tile-content { animation-duration: 0.01ms !important; } }`}</style>
    </div>
  );
}

function LoadingHome() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-black">
      <div className="md:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="min-h-[100svh] animate-pulse border-b border-white/10 bg-white/[0.05]"
          />
        ))}
      </div>

      <div className="hidden h-[calc(100vh-4rem)] grid-cols-4 grid-rows-3 md:grid">
        {Array.from({ length: 12 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse border border-white/5 bg-white/[0.04]"
          />
        ))}
      </div>
    </div>
  );
}

function DesktopAccueil() {
  const [films, setFilms] = useState([]);
  const [editos, setEditos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadHome() {
      setLoading(true);

      try {
        const [filmsResponse, editosResponse] = await Promise.all([
          supabase
            .from("films")
            .select("*")
            .eq("is_published", true)
            .order("created_at", {
              ascending: false,
            }),

          supabase
            .from("editos")
            .select("*")
            .eq("is_published", true)
            .order("poids", {
              ascending: false,
            })
            .order("created_at", {
              ascending: false,
            }),
        ]);

        if (filmsResponse.error) {
          throw filmsResponse.error;
        }

        if (editosResponse.error) {
          console.error(
            "Erreur Supabase lors du chargement des éditos :",
            editosResponse.error
          );
        }

        if (!cancelled) {
          setFilms(filmsResponse.data || []);
          setEditos(editosResponse.data || []);
        }
      } catch (error) {
        console.error("Erreur lors du chargement de l’accueil :", error);

        if (!cancelled) {
          setFilms([]);
          setEditos([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadHome();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <LoadingHome />;
  }

  if (!films.length && !editos.length) {
    return (
      <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-black px-6 text-center text-white">
        <div>
          <h1 className="text-4xl font-black">La Baie Vitrée</h1>

          <p className="mt-4 text-sm text-white/60">
            Aucun film publié n’est disponible pour le moment.
          </p>
        </div>
      </section>
    );
  }

  return (
    <main className="bg-black text-white">
      <DesktopHome films={films} editos={editos} />
    </main>
  );
}
export default function Accueil() {
  const mobile = useMobileHome();
  return mobile ? <MobileHome /> : <DesktopAccueil />;
}
