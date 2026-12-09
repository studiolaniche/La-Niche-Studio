
import { Link, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import DonModal from "../components/DonModal";
import Breadcrumb from "../components/Breadcrumb";
import WindowButton from "../components/WindowButton";
import ShareButton from "../components/ShareButton";
import VimeoCustomPlayer from "../components/VimeoCustomPlayer";

const recentViews = new Map();

function extractVimeoInfo(value) {
  if (!value) return null;

  const raw = String(value).trim();

  if (/^\d+$/.test(raw)) {
    return { id: raw, hash: "" };
  }

  const match = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);

  if (!match) return null;

  const hash = raw.match(/[?&]h=([^&]+)/i);

  return {
    id: match[1],
    hash: hash ? hash[1] : "",
  };
}

function cleanQuotes(s) {
  return s
    ? String(s)
        .trim()
        .replace(/^["'“”«»\s]+/, "")
        .replace(/["'“”«»\s]+$/, "")
    : "";
}

function Detail({ label, children }) {
  return (
    <div className="border-t border-white/25 py-5">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-white/60">
        {label}
      </h3>

      <div className="whitespace-pre-line text-base leading-relaxed">
        {children}
      </div>
    </div>
  );
}

export default function Projet() {
  const { id } = useParams();

  const [film, setFilm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  // Chargement du film

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setFilm(null);
    setFailed(false);
    setOpen(false);

    async function loadFilm() {
      try {
        const { data, error } = await supabase
          .from("films")
          .select("*")
          .eq("is_published", true)
          .eq("slug", id)
          .maybeSingle();

        if (error) throw error;

        if (!cancelled) {
          setFilm(data || null);
        }
      } catch (error) {
        console.error("Erreur chargement film :", error);

        if (!cancelled) {
          setFailed(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadFilm();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Statistiques de consultation

  useEffect(() => {
    if (!film?.id) return;

    async function recordView() {
      const now = Date.now();
      const lastView = recentViews.get(film.id);

      if (lastView && now - lastView < 30 * 60 * 1000) {
        return;
      }

      recentViews.set(film.id, now);

      try {
        const { error } = await supabase
          .from("film_views")
          .insert({ film_id: film.id });

        if (error) throw error;
      } catch (error) {
        recentViews.delete(film.id);
        console.error("Erreur enregistrement vue :", error);
      }
    }

    recordView();
  }, [film?.id]);

  // Chargement et erreurs

  if (loading) {
    return (
      <p className="p-8" role="status">
        Chargement…
      </p>
    );
  }

  if (!film) {
    return (
      <div className="p-8">
        <p>
          {failed
            ? "Impossible de charger le film pour le moment."
            : "Film introuvable."}
        </p>

        <Link
          className="mt-4 inline-block underline"
          to="/catalogue"
        >
          Retour au catalogue ↗
        </Link>
      </div>
    );
  }

  // Informations du film

  const vimeoInfo = extractVimeoInfo(film.vimeo_id);

  const directors = [
    film.realisateur_1,
    film.realisateur_2,
  ].filter(Boolean);

  const duration =
    film.duree && String(film.duree).match(/\d+/)
      ? `${String(film.duree).match(/\d+/)[0]} min`
      : film.duree || null;

  const miniature =
    film.miniature_url ||
    (vimeoInfo
      ? `https://vumbnail.com/${vimeoInfo.id}.jpg`
      : "/miniatures/placeholder.jpg");

  const hasDetails =
    directors.length > 0 ||
    film.collectif ||
    film.selection_festival ||
    film.prix_festival ||
    film.chaine_de_droits;

  return (
    <div
      className="mx-auto w-full max-w-6xl bg-black text-white"
      style={{
        fontFamily: '"Space Grotesk", sans-serif',
      }}
    >
      {/* Fil d'Ariane */}

      <div className="px-4 py-4 md:px-8">
        <Breadcrumb
          items={[
            { label: "Accueil", href: "/" },
            { label: "Catalogue", href: "/catalogue" },
            { label: film.titre },
          ]}
        />
      </div>

      {/* Titre et informations principales */}

      <header className="px-4 pb-6 pt-2 md:px-8">
        <h1 className="break-words text-3xl font-bold tracking-tight md:text-[40px] leading-tight">
          {film.titre}
        </h1>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-white/75 md:text-base">
          {directors.map((director, index) => (
            <Link
              key={`${director}-${index}`}
              to={`/catalogue?realisateur=${encodeURIComponent(
                director
              )}`}
              className="underline underline-offset-4 hover:text-[#FFB800]"
            >
              {director} ↗
            </Link>
          ))}

          {[film.annee, duration, film.genre]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </header>

      {/* Lecteur vidéo */}

      <section
        aria-label="Visionnage du film"
        className="bg-black"
      >
        {vimeoInfo ? (
          <VimeoCustomPlayer
            key={film.id}
            vimeoId={vimeoInfo.id}
            vimeoHash={vimeoInfo.hash}
            poster={miniature}
            title={film.titre}
          />
        ) : (
          <img
            src={miniature}
            alt={film.titre}
            className="aspect-video w-full object-cover"
          />
        )}
      </section>

      {/* Ma fenêtre et partage */}

      <div className="grid gap-3 border-y border-white/20 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] md:px-8">
        <WindowButton
          key={film.id}
          filmId={film.id}
        />

        <ShareButton
          key={`share-${film.id}`}
          title={film.titre}
        />
      </div>

      {/* Synopsis et fiche du film */}

      <div
        className={`grid gap-10 px-5 py-10 md:px-10 md:py-16 ${
          film.synopsis && hasDetails
            ? "lg:grid-cols-[3fr_2fr]"
            : ""
        }`}
      >
        {film.synopsis && (
          <section>
            <h2 className="mb-6 text-xl font-bold tracking-tight md:text-2xl">
              Synopsis.
            </h2>

            <p className="max-w-3xl whitespace-pre-line text-base leading-relaxed md:text-lg">
              {cleanQuotes(film.synopsis)}
            </p>
          </section>
        )}

        {hasDetails && (
          <section>
            <h2 className="mb-5 text-xl font-bold tracking-tight md:text-2xl">
              Fiche du film.
            </h2>

            {directors.length > 0 && (
              <Detail label="Réalisateur·ice·s">
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {directors.map((director, index) => (
                    <Link
                      key={`${director}-${index}`}
                      to={`/catalogue?realisateur=${encodeURIComponent(
                        director
                      )}`}
                      className="underline underline-offset-4 hover:text-white/70"
                    >
                      {director} ↗
                    </Link>
                  ))}
                </div>
              </Detail>
            )}

            {film.collectif && (
              <Detail label="Collectif">
                <Link
                  to={`/catalogue?collectif=${encodeURIComponent(
                    film.collectif
                  )}`}
                  className="underline underline-offset-4 hover:text-white/70"
                >
                  {film.collectif} ↗
                </Link>
              </Detail>
            )}

            {film.selection_festival && (
              <Detail label="Sélections">
                {cleanQuotes(film.selection_festival)}
              </Detail>
            )}

            {film.prix_festival && (
              <Detail label="Prix">
                {cleanQuotes(film.prix_festival)}
              </Detail>
            )}

            {film.chaine_de_droits && (
              <Detail label="Chaîne de droits">
                {cleanQuotes(film.chaine_de_droits)}
              </Detail>
            )}
          </section>
        )}
      </div>

      {/* Soutien à la plateforme */}

      <section className="grid gap-4 border-t border-white/20 px-5 py-8 text-white md:grid-cols-[1fr_2fr] md:items-start md:px-10">
        <h2 className="text-xl font-bold tracking-tight md:text-2xl">
          Soutenir La Baie Vitrée.
        </h2>

        <div>
          <p className="max-w-xl text-lg leading-relaxed">
            La Baie Vitrée est accessible gratuitement.
            Vous pouvez soutenir son fonctionnement et la
            diffusion du cinéma indépendant en faisant un
            don à l’association La Niche Studio.
          </p>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-5 bg-white px-6 py-3 font-bold text-black hover:bg-white/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Faire un don ↗
          </button>

          <p className="mt-4 text-xs text-white/60">
            Don libre, sans contrepartie ni réduction fiscale.
          </p>
        </div>
      </section>

      {/* Retour au catalogue */}

      <Link
        to="/catalogue"
        className="block border-b border-white/20 px-5 py-6 font-bold hover:bg-white/10 md:px-10"
      >
        ← Retour au catalogue
      </Link>

      {/* Modale de donation */}

      {open && (
        <DonModal onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
