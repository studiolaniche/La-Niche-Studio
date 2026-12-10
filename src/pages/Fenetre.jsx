
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabaseVisitor } from "../lib/supabaseVisitor";
import { getVisitorId } from "../lib/visitor";

const COLORS = [
  "#FF0054",
  "#0096FF",
  "#00C49A",
  "#FFB800",
  "#C83CB9",
];

const heading = "font-bold tracking-[-0.055em] leading-[0.94]";

export default function Fenetre() {
  const [color] = useState(
    () => COLORS[Math.floor(Math.random() * COLORS.length)]
  );

  const [items, setItems] = useState([]);
  const [editos, setEditos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState(null);

  // Chargement de la fenêtre du visiteur

  async function loadFenetre() {
    setLoading(true);
    setError("");

    try {
      const visitorId = await getVisitorId();

      // Ne pas créer de session lors d'une simple consultation.

      if (!visitorId) {
        setItems([]);
        setEditos([]);
        return;
      }

      const { data: windowData, error: windowError } =
        await supabaseVisitor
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
          .eq("user_id", visitorId)
          .order("created_at", { ascending: false });

      if (windowError) throw windowError;

      const windowItems = windowData || [];

      setItems(windowItems);

      const filmIds = windowItems
        .map((item) => item.films?.id)
        .filter(Boolean);

      if (filmIds.length === 0) {
        setEditos([]);
        return;
      }

      // Actualités des films fenêtrés

      const { data: editosData, error: editosError } =
        await supabaseVisitor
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
        console.error(
          "Erreur éditos fenêtre :",
          editosError
        );

        setEditos([]);
      } else {
        setEditos(editosData || []);
      }
    } catch (error) {
      console.error("Erreur fenêtre :", error);

      setItems([]);
      setEditos([]);

      setError(
        "Impossible de charger votre fenêtre. Veuillez réessayer."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFenetre();
  }, []);

  // Retirer un film de la fenêtre

  const removeFromWindow = async (windowId) => {
    if (removingId) return;

    setRemovingId(windowId);

    try {
      const visitorId = await getVisitorId();

      if (!visitorId) {
        throw new Error("Session visiteur indisponible.");
      }

      const { error } = await supabaseVisitor
        .from("film_windows")
        .delete()
        .eq("id", windowId)
        .eq("user_id", visitorId);

      if (error) throw error;

      await loadFenetre();
    } catch (error) {
      console.error(
        "Erreur suppression fenêtre :",
        error
      );

      alert("Impossible de retirer ce film.");
    } finally {
      setRemovingId(null);
    }
  };

  // Tri des actualités

  const sortedEditos = useMemo(() => {
    return editos.slice().sort((a, b) => {
      const poidsDiff =
        (Number(b.poids) || 0) -
        (Number(a.poids) || 0);

      if (poidsDiff !== 0) return poidsDiff;

      return (
        new Date(b.created_at || 0) -
        new Date(a.created_at || 0)
      );
    });
  }, [editos]);

  const visibleItems = items.filter(
    (item) => item.films
  );

  return (
    <div
      className="min-h-[calc(100vh-4rem)] bg-black text-white"
      style={{
        fontFamily: '"Space Grotesk", sans-serif',
      }}
    >
      {/* En-tête */}

      <section className="grid md:grid-cols-2">
        <div
          className="flex min-h-[260px] flex-col justify-between gap-8 p-6 text-black sm:p-10 lg:p-14"
          style={{ backgroundColor: color }}
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em]">
            La Baie Vitrée / Votre sélection
          </p>

          <h1
            className={`${heading} text-[clamp(3rem,8vw,8rem)]`}
          >
            MA
            <br />
            FENÊTRE.
          </h1>
        </div>

        <div className="flex flex-col justify-between gap-8 border-b border-white/20 p-6 sm:p-10 lg:p-14">
          <p className="max-w-lg text-xl font-medium leading-tight md:text-3xl">
            Les films que vous avez choisi de garder
            près de vous.
          </p>

          {!loading && !error && (
            <p className="text-sm font-bold uppercase tracking-wider">
              {visibleItems.length}{" "}
              {visibleItems.length === 1
                ? "film conservé"
                : "films conservés"}
            </p>
          )}

          <Link
            to="/catalogue"
            className="inline-flex self-start items-center gap-8 border-b border-white pb-2 font-bold hover:opacity-70"
          >
            Explorer le catalogue
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      {/* Chargement */}

      {loading ? (
        <p
          role="status"
          className="p-6 sm:p-10"
        >
          Chargement de votre fenêtre…
        </p>
      ) : error ? (
        <section className="space-y-6 border-b border-white/20 p-6 sm:p-10 lg:p-14">
          <p
            role="alert"
            className="text-lg text-white/75"
          >
            {error}
          </p>

          <button
            type="button"
            onClick={loadFenetre}
            className="bg-white px-5 py-3 font-bold text-black hover:bg-neutral-200"
          >
            Réessayer
          </button>
        </section>
      ) : visibleItems.length === 0 ? (
        /* Fenêtre vide */

        <section className="grid gap-6 border-b border-white/20 p-6 sm:p-10 md:grid-cols-2 lg:p-14">
          <h2
            className={`${heading} text-4xl md:text-6xl`}
          >
            Votre fenêtre est encore vide.
          </h2>

          <div className="space-y-6">
            <p className="text-lg text-white/75">
              Ouvrez une fenêtre sur un film depuis
              sa page.
            </p>

            <Link
              to="/catalogue"
              className="inline-flex items-center gap-8 bg-white px-5 py-3 font-bold text-black hover:bg-neutral-200"
            >
              Voir les films
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* Actualités des films */}

          {sortedEditos.length > 0 && (
            <section className="border-b border-white/20">
              <h2
                className={`${heading} px-6 py-8 text-3xl sm:px-10 md:text-5xl lg:px-14`}
              >
                Des nouvelles de votre fenêtre.
              </h2>

              <div className="grid gap-px bg-white/20 sm:grid-cols-2 lg:grid-cols-3">
                {sortedEditos.map((edito, index) => {
                  const content = (
                    <article className="flex h-full flex-col bg-black">
                      {edito.image_url && (
                        <img
                          src={edito.image_url}
                          alt={edito.titre}
                          loading="lazy"
                          className="aspect-video w-full object-cover"
                        />
                      )}

                      <div
                        className={`flex flex-1 flex-col gap-4 p-6 ${
                          edito.image_url
                            ? "text-white"
                            : "min-h-[240px] text-black"
                        }`}
                        style={
                          edito.image_url
                            ? undefined
                            : {
                                backgroundColor:
                                  COLORS[
                                    index % COLORS.length
                                  ],
                              }
                        }
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#9333EA] px-3 py-1 text-xs font-bold uppercase text-white">
                            {edito.status || "ÉDITO"}
                          </span>

                          {edito.films && (
                            <span className="text-xs font-bold">
                              {edito.films.titre}
                            </span>
                          )}
                        </div>

                        <h3
                          className={`${heading} text-3xl`}
                        >
                          {edito.titre}
                        </h3>

                        {edito.texte && (
                          <p className="whitespace-pre-line text-sm leading-relaxed">
                            {edito.texte}
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-3 text-xs">
                          <span>
                            {edito.created_at
                              ? new Date(
                                  edito.created_at
                                ).toLocaleDateString(
                                  "fr-FR"
                                )
                              : ""}
                          </span>

                          {edito.url && (
                            <span className="font-bold">
                              Découvrir ↗
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );

                  if (!edito.url) {
                    return (
                      <div key={edito.id}>
                        {content}
                      </div>
                    );
                  }

                  if (
                    edito.url.startsWith("/") &&
                    !edito.url.startsWith("//")
                  ) {
                    return (
                      <Link
                        key={edito.id}
                        to={edito.url}
                        className="block hover:opacity-90"
                      >
                        {content}
                      </Link>
                    );
                  }

                  if (
                    /^https?:\/\//i.test(edito.url)
                  ) {
                    return (
                      <a
                        key={edito.id}
                        href={edito.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block hover:opacity-90"
                      >
                        {content}
                      </a>
                    );
                  }

                  return (
                    <div key={edito.id}>
                      {content}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Films fenêtrés */}

          <section>
            <h2
              className={`${heading} px-6 py-8 text-3xl sm:px-10 md:text-5xl lg:px-14`}
            >
              Fenêtres ouvertes.
            </h2>

            <div className="grid gap-px bg-white/20 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => {
                const film = item.films;

                const miniature =
                  film.miniature_url ||
                  (film.vimeo_id
                    ? `https://vumbnail.com/${film.vimeo_id}.jpg`
                    : "/miniatures/placeholder.jpg");

                const realisateurs = [
                  film.realisateur_1,
                  film.realisateur_2,
                ]
                  .filter(Boolean)
                  .join(" & ");

                const to = `/projet/${
                  film.slug || film.id
                }`;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col bg-black"
                  >
                    <Link
                      to={to}
                      className="group block overflow-hidden"
                    >
                      <img
                        src={miniature}
                        alt={film.titre}
                        loading="lazy"
                        className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col gap-4 p-6">
                      <div>
                        <h3
                          className={`${heading} text-3xl`}
                        >
                          <Link
                            to={to}
                            className="hover:underline"
                          >
                            {film.titre}
                          </Link>
                        </h3>

                        <p className="mt-2 text-sm text-white/65">
                          {[realisateurs, film.annee]
                            .filter(Boolean)
                            .join(" — ")}
                        </p>
                      </div>

                      {film.synopsis && (
                        <p className="line-clamp-3 text-sm leading-relaxed text-white/75">
                          {film.synopsis}
                        </p>
                      )}

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-4">
                        <Link
                          to={to}
                          className="font-bold hover:underline"
                        >
                          Regarder ↗
                        </Link>

                        <button
                          type="button"
                          disabled={removingId !== null}
                          onClick={() =>
                            removeFromWindow(item.id)
                          }
                          className="text-xs text-white/65 underline underline-offset-4 hover:text-white disabled:opacity-50"
                        >
                          {removingId === item.id
                            ? "Retrait en cours…"
                            : "Retirer de ma fenêtre"}
                        </button>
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
