import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

const COLORS = ["#FF0054", "#0096FF", "#00C49A", "#FFB800", "#C83CB9"];
const heading = "font-bold tracking-[-0.055em] leading-[0.94]";

function getVisitorId() {
  let visitorId = localStorage.getItem("lbv_visitor_id");

  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem("lbv_visitor_id", visitorId);
  }

  return visitorId;
}

export default function Fenetre() {
  const [color] = useState(() => COLORS[Math.floor(Math.random() * COLORS.length)]);
  const [items, setItems] = useState([]);
  const [editos, setEditos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedNews, setExpandedNews] = useState({});

  async function loadFenetre() {
    setLoading(true);

    const visitorId = getVisitorId();

    const { data: windowData, error: windowError } = await supabase
      .from("film_windows")
      .select(
        `
        id,
        created_at,
        films (
          id,
          titre,
          slug,
          annee,
          realisateur_1,
          realisateur_2,
          miniature_url,
          vimeo_id,
          synopsis
        )
      `
      )
      .eq("session_id", visitorId)
      .order("created_at", { ascending: false });

    if (windowError) {
      console.error("Erreur fenêtre :", windowError);
      setItems([]);
      setEditos([]);
      setLoading(false);
      return;
    }

    const windowItems = windowData || [];
    setItems(windowItems);

    const filmIds = windowItems
      .map((item) => item.films?.id)
      .filter(Boolean);

    if (filmIds.length === 0) {
      setEditos([]);
      setLoading(false);
      return;
    }

    const { data: editosData, error: editosError } = await supabase
      .from("editos")
      .select(
        `
        id,
        titre,
        texte,
        image_url,
        url,
        status,
        poids,
        created_at,
        film_id,
        films (
          id,
          titre,
          slug
        )
      `
      )
      .eq("is_published", true)
      .in("film_id", filmIds)
      .order("created_at", { ascending: false });

    if (editosError) {
      console.error("Erreur éditos fenêtre :", editosError);
      setEditos([]);
    } else {
      setEditos(editosData || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadFenetre();
  }, []);

  const removeFromWindow = async (windowId) => {
    const { error } = await supabase
      .from("film_windows")
      .delete()
      .eq("id", windowId);

    if (error) {
      alert("Erreur : " + error.message);
      return;
    }

    loadFenetre();
  };

  const sortedEditos = useMemo(() => {
    return editos.slice().sort((a, b) => {
      const poidsDiff = (Number(b.poids) || 0) - (Number(a.poids) || 0);
      if (poidsDiff !== 0) return poidsDiff;

      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }, [editos]);

  const visibleItems = items.filter((item) => item.films);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-black text-white" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
      <section className="grid md:grid-cols-2">
        <div className="flex min-h-[260px] flex-col justify-between gap-8 p-6 sm:p-10 lg:p-14 text-black" style={{ backgroundColor: color }}>
          <p className="text-xs font-bold uppercase tracking-[0.18em]">La Baie Vitrée / Votre sélection</p>
          <h1 className={`${heading} text-[clamp(3rem,8vw,8rem)]`}>MA<br />FENÊTRE.</h1>
        </div>
        <div className="flex flex-col justify-between gap-8 p-6 sm:p-10 lg:p-14 border-b border-white/20">
          <p className="max-w-lg text-xl md:text-3xl font-medium leading-tight">Les films que vous avez choisi de garder près de vous.</p>
          {!loading && <p className="text-sm font-bold uppercase tracking-wider">{visibleItems.length} {visibleItems.length === 1 ? "film conservé" : "films conservés"}</p>}
          <Link to="/catalogue" className="inline-flex self-start items-center gap-8 border-b border-white pb-2 font-bold hover:opacity-70">Explorer le catalogue <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      {loading ? (
        <p role="status" className="p-6 sm:p-10">Chargement de votre fenêtre…</p>
      ) : visibleItems.length === 0 ? (
        <section className="grid gap-6 p-6 sm:p-10 lg:p-14 md:grid-cols-2 border-b border-white/20">
          <h2 className={`${heading} text-4xl md:text-6xl`}>Votre fenêtre est encore vide.</h2>
          <div className="space-y-6">
            <p className="text-lg text-white/75">Ouvrez une fenêtre sur un film depuis sa page.</p>
            <Link to="/catalogue" className="inline-flex items-center gap-8 bg-white px-5 py-3 font-bold text-black hover:bg-neutral-200">Voir les films <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      ) : (
        <>
          <section>
            <h2 className={`${heading} px-6 py-8 sm:px-10 lg:px-14 text-3xl md:text-5xl`}>Fenêtres ouvertes.</h2>
            {visibleItems.length > 1 && <p className="px-6 pb-3 text-xs text-white/60 md:hidden">Glissez pour voir les autres films →</p>}
            <div className="flex w-full min-w-0 snap-x snap-mandatory gap-px overflow-x-auto overscroll-x-contain bg-white/20 md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible">
              {visibleItems.map((item) => {
                const film = item.films;
                const filmEditos = sortedEditos.filter((edito) => String(edito.film_id) === String(film.id));
                const miniature = film.miniature_url || (film.vimeo_id ? `https://vumbnail.com/${film.vimeo_id}.jpg` : "/miniatures/placeholder.jpg");
                const realisateurs = [film.realisateur_1, film.realisateur_2].filter(Boolean).join(" & ");
                const to = `/projet/${film.slug || film.id}`;
                return (
                  <article key={item.id} className={`flex min-w-0 shrink-0 snap-start flex-col bg-black ${visibleItems.length === 1 ? "w-full" : "w-[88%]"} md:w-auto`}>
                    <Link to={to} className="group block overflow-hidden">
                      <img src={miniature} alt={film.titre} loading="lazy" className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                    </Link>
                    <div className="flex flex-1 flex-col gap-4 p-6">
                      <div>
                        <h3 className={`${heading} text-3xl`}><Link to={to} className="hover:underline">{film.titre}</Link></h3>
                        <p className="mt-2 text-sm text-white/65">{[realisateurs, film.annee].filter(Boolean).join(" — ")}</p>
                      </div>
                      {film.synopsis && <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{film.synopsis}</p>}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-4">
                        <Link to={to} className="font-bold hover:underline">Regarder ↗</Link>
                        <button type="button" onClick={() => removeFromWindow(item.id)} className="text-xs text-white/65 underline underline-offset-4 hover:text-white">Retirer de ma fenêtre</button>
                      </div>
                    </div>
                    {filmEditos.length > 0 && (
                      <div className="bg-[#FFB800] px-4 py-3 text-black">
                        <p className="mb-1 text-xs font-bold uppercase tracking-wider">News !</p>
                        {filmEditos.map((edito) => {
                          const rawUrl = String(edito.url || "").trim();
                          const url = rawUrl.startsWith("//")
                            ? `https:${rawUrl}`
                            : /^(?:www\.|[a-z0-9-]+(?:\.[a-z0-9-]+)+(?=[:/?#]|$))/i.test(rawUrl)
                              ? `https://${rawUrl}`
                              : rawUrl;
                          const buttonClass = "inline-flex h-9 w-9 shrink-0 items-center justify-center bg-black text-xl font-bold text-white hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";
                          const label = <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m9 6 6 6-6 6" /></svg>;
                          return (
                            <div key={edito.id} className="border-t border-black/15 py-2 text-sm font-medium">
                              <div className="flex items-center justify-between gap-2">
                              <span className="min-w-0 flex-1 break-words">{edito.titre}</span>
                              {url && (url.startsWith("/") && !url.startsWith("//") ? (
                                <Link to={url} className={buttonClass} aria-label={`Ouvrir l’actualité : ${edito.titre}`}>{label}</Link>
                              ) : /^https?:\/\//i.test(url) ? (
                                <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass} aria-label={`Ouvrir l’actualité : ${edito.titre}`}>{label}</a>
                              ) : null)}
                              {!(/^https?:\/\//i.test(url) || (url.startsWith("/") && !url.startsWith("//"))) && (
                                <button type="button" className={buttonClass} aria-label={`Afficher l’actualité : ${edito.titre}`} aria-expanded={!!expandedNews[edito.id]} onClick={() => setExpandedNews(prev => ({ ...prev, [edito.id]: !prev[edito.id] }))}>{label}</button>
                              )}
                              </div>
                              {expandedNews[edito.id] && <p className="mt-2 whitespace-pre-wrap break-words">{edito.texte || "Aucun détail supplémentaire."}</p>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
