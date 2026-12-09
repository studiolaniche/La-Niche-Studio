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
          {sortedEditos.length > 0 && (
            <section className="border-b border-white/20">
              <h2 className={`${heading} px-6 py-8 sm:px-10 lg:px-14 text-3xl md:text-5xl`}>Des nouvelles de votre fenêtre.</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/20">
                {sortedEditos.map((edito, index) => {
                  const content = (
                    <article className="flex h-full flex-col bg-black">
                      {edito.image_url && <img src={edito.image_url} alt={edito.titre} loading="lazy" className="aspect-video w-full object-cover" />}
                      <div className={`flex flex-1 flex-col gap-4 p-6 ${edito.image_url ? "text-white" : "min-h-[240px] text-black"}`} style={edito.image_url ? undefined : { backgroundColor: COLORS[index % COLORS.length] }}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#9333EA] px-3 py-1 text-xs font-bold text-white uppercase">{edito.status || "ÉDITO"}</span>
                          {edito.films && <span className="text-xs font-bold">{edito.films.titre}</span>}
                        </div>
                        <h3 className={`${heading} text-3xl`}>{edito.titre}</h3>
                        {edito.texte && <p className="whitespace-pre-line text-sm leading-relaxed">{edito.texte}</p>}
                        <div className="mt-auto flex items-center justify-between gap-3 text-xs">
                          <span>{edito.created_at ? new Date(edito.created_at).toLocaleDateString("fr-FR") : ""}</span>
                          {edito.url && <span className="font-bold">Découvrir ↗</span>}
                        </div>
                      </div>
                    </article>
                  );
                  if (!edito.url) return <div key={edito.id}>{content}</div>;
                  return edito.url.startsWith("/") ? (
                    <Link key={edito.id} to={edito.url} className="block hover:opacity-90">{content}</Link>
                  ) : (
                    <a key={edito.id} href={edito.url} target="_blank" rel="noopener noreferrer" className="block hover:opacity-90">{content}</a>
                  );
                })}
              </div>
            </section>
          )}
          <section>
            <h2 className={`${heading} px-6 py-8 sm:px-10 lg:px-14 text-3xl md:text-5xl`}>Fenêtres ouvertes.</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/20">
              {visibleItems.map((item) => {
                const film = item.films;
                const miniature = film.miniature_url || (film.vimeo_id ? `https://vumbnail.com/${film.vimeo_id}.jpg` : "/miniatures/placeholder.jpg");
                const realisateurs = [film.realisateur_1, film.realisateur_2].filter(Boolean).join(" & ");
                const to = `/projet/${film.slug || film.id}`;
                return (
                  <article key={item.id} className="flex flex-col bg-black">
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
