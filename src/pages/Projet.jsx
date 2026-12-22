
import { Link, useParams } from "react-router-dom";
import { useEffect, useLayoutEffect, useState } from "react";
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

// Les noms sont comparés sans tenir compte des accents, de la casse
// ni des espaces superflus. Les deux postes de réalisation sont pris en compte.
function normalizeName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function directorNames(film) {
  return [film.realisateur_1, film.realisateur_2]
    .map(normalizeName)
    .filter(Boolean);
}

// Les identifiants évitent de rapprocher deux homonymes.
function directorIds(film) {
  return (film.film_credits || [])
    .filter(credit => credit.role === "realisation" && credit.person_id)
    .map(credit => credit.person_id);
}

const CREDIT_LABELS = {
  realisation: "Réalisation",
  interpretation: "Interprétation",
  scenario: "Scénario",
  production: "Production",
  image: "Image",
  son: "Son",
  montage: "Montage",
  musique: "Musique",
  etalonnage: "Étalonnage",
  animation: "Animation",
  decors: "Décors",
  costumes: "Costumes",
  maquillage: "Maquillage",
  effets_visuels: "Effets visuels",
};

function creditGroups(credits) {
  const groups = new Map();
  for (const credit of credits) {
    if (!credit.people?.name || !credit.person_id || !credit.role) continue;
    if (!groups.has(credit.role)) groups.set(credit.role, []);
    groups.get(credit.role).push({
      id: credit.id,
      personId: credit.person_id,
      name: credit.people.name,
      character: credit.character_name,
    });
  }
  return [...groups].map(([role, people]) => ({
    role,
    label: Object.prototype.hasOwnProperty.call(CREDIT_LABELS, role) ? CREDIT_LABELS[role] : role.replace(/_/g, " "),
    people,
  }));
}

function personUrl(person) {
  return person.personId
    ? `/catalogue?personne=${encodeURIComponent(person.personId)}`
    : `/catalogue?realisateur=${encodeURIComponent(person.name)}`;
}

function CreditLinks({ people, showCharacters = false, header = false }) {
  return (
    <div className={header
      ? "flex flex-wrap items-baseline gap-x-4 gap-y-2"
      : "flex min-w-0 flex-col gap-1"}>
      {people.map(person => (
        <span key={person.id} className={header ? "break-words" : "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 break-words leading-snug"}>
          <Link
            to={personUrl(person)}
            className={header
              ? "underline underline-offset-4 hover:text-[#FFB800]"
              : "min-w-0 font-medium text-white underline decoration-white/25 underline-offset-[3px] transition-colors hover:text-[#FFB800] hover:decoration-[#FFB800] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800]"}
          >
            {person.name}{header && <span aria-hidden="true"> ↗</span>}
          </Link>
          {!header && showCharacters && person.character && (
            <span className="text-xs font-normal text-white/55">({person.character})</span>
          )}
        </span>
      ))}
    </div>
  );
}

function CreditsList({ groups }) {
  return (
    <dl className="grid gap-y-3 border-t border-white/20 py-5 text-sm md:text-[15px]">
      {groups.map(group => (
        <div key={group.role} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)] items-baseline gap-x-4">
          <dt className="min-w-0 break-words text-xs font-normal leading-snug text-white/55 md:text-sm">
            {group.label}
          </dt>
          <dd className="min-w-0">
            <CreditLinks people={group.people} showCharacters={group.role === "interpretation"} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function getRecommendations(currentFilm, candidates) {
  const directors = new Set(directorNames(currentFilm));
  const ids = new Set(directorIds(currentFilm));
  const genre = normalizeName(currentFilm.genre);

  return candidates
    .filter((film) =>
      film.id !== currentFilm.id &&
      film.slug &&
      extractVimeoInfo(film.vimeo_id)
    )
    .map((film) => {
      const otherIds = directorIds(film);
      const sharedDirector = ids.size && otherIds.length
        ? otherIds.some(personId => ids.has(personId))
        : directorNames(film).some(name => directors.has(name));
      const sameGenre = Boolean(genre && normalizeName(film.genre) === genre);
      const vimeo = extractVimeoInfo(film.vimeo_id);

      return {
        ...film,
        score: sharedDirector ? 2 : sameGenre ? 1 : 0,
        random: Math.random(),
        reason: sharedDirector
          ? "Même réalisation"
          : sameGenre
            ? "Même genre"
            : "",
        thumbnail: film.miniature_url ||
          `https://vumbnail.com/${vimeo.id}.jpg`,
      };
    })
    .sort((a, b) => b.score - a.score || a.random - b.random)
    .slice(0, 3);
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

  // Revenir au lecteur lorsque la fiche d'un autre film est ouverte.
  useLayoutEffect(() => {
    const scrollToTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };

    scrollToTop();
    const frame = window.requestAnimationFrame(scrollToTop);

    return () => window.cancelAnimationFrame(frame);
  }, [id]);

  const [film, setFilm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [creditsState, setCreditsState] = useState({
    filmId: null,
    rows: [],
    status: "loading",
  });
  const [suggestions, setSuggestions] = useState({
    filmId: null,
    films: [],
    loading: false,
  });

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

  // Le générique est indépendant du chargement du film et du lecteur.
  useEffect(() => {
    if (!film?.id) return;
    let cancelled = false;
    const filmId = film.id;
    setCreditsState({ filmId, rows: [], status: "loading" });

    async function loadCredits() {
      try {
        const rows = [];
        const pageSize = 100;
        for (let offset = 0; !cancelled; offset += pageSize) {
          const { data, error } = await supabase
            .from("film_credits")
            .select("id, person_id, role, character_name, position, people(id, name), films!inner(is_published)")
            .eq("film_id", filmId)
            .eq("films.is_published", true)
            .order("position")
            .order("id")
            .range(offset, offset + pageSize - 1);
          if (error) throw error;
          if (cancelled) return;
          rows.push(...(data || []));
          if ((data || []).length < pageSize) break;
        }
        if (!cancelled) setCreditsState({ filmId, rows, status: "ready" });
      } catch (error) {
        console.error("Erreur chargement générique :", error);
        if (!cancelled) setCreditsState({ filmId, rows: [], status: "error" });
      }
    }

    loadCredits();
    return () => { cancelled = true; };
  }, [film?.id]);

  // Suggestions préparées pendant le visionnage, sans bloquer le lecteur.
  useEffect(() => {
    if (!film?.id || !extractVimeoInfo(film.vimeo_id)) return;
    if (creditsState.filmId !== film.id || creditsState.status === "loading") return;

    let cancelled = false;
    setSuggestions({ filmId: film.id, films: [], loading: true });

    async function loadSuggestions() {
      try {
        const candidates = [];
        const pageSize = 100;
        let offset = 0;

        // Un tri stable et des pages courtes permettent de consulter
        // le catalogue au-delà de la limite de lignes d'une réponse.
        while (!cancelled) {
          const fields = "id, titre, slug, annee, realisateur_1, realisateur_2, genre, miniature_url, vimeo_id";
          const readPage = fields => supabase
            .from("films")
            .select(fields)
            .eq("is_published", true)
            .neq("id", film.id)
            .order("id", { ascending: true })
            .range(offset, offset + pageSize - 1);
          let response = await readPage(fields + ", film_credits(person_id, role)");
          // Les anciennes suggestions restent disponibles si la relation échoue.
          if (response.error) response = await readPage(fields);
          const { data, error } = response;
          if (error) throw error;
          if (cancelled) return;

          const rows = data || [];
          candidates.push(...rows);
          if (rows.length < pageSize) break;
          offset += rows.length;
        }

        if (!cancelled) {
          setSuggestions({
            filmId: film.id,
            films: getRecommendations({ ...film, film_credits: creditsState.rows }, candidates),
            loading: false,
          });
        }
      } catch (error) {
        console.error("Erreur chargement des suggestions :", error);
        if (!cancelled) {
          setSuggestions({ filmId: film.id, films: [], loading: false });
        }
      }
    }

    loadSuggestions();
    return () => { cancelled = true; };
  }, [film, creditsState]);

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

  const currentCredits = creditsState.filmId === film.id ? creditsState.rows : [];
  const creditsLoading = creditsState.filmId !== film.id || creditsState.status === "loading";
  const creditsError = creditsState.filmId === film.id && creditsState.status === "error";
  const groups = creditGroups(currentCredits);
  const legacyDirectors = [film.realisateur_1, film.realisateur_2]
    .filter(Boolean)
    .map((name, index) => ({ id: `legacy-${index}`, name }));
  // Le générique est prioritaire. Les anciennes fiches restent compatibles.
  const directors = groups.find(group => group.role === "realisation")?.people || legacyDirectors;
  if (!groups.some(group => group.role === "realisation") && directors.length) {
    groups.unshift({ role: "realisation", label: "Réalisation", people: directors });
  }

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
    groups.length > 0 ||
    creditsLoading || creditsError ||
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
          {directors.length > 0 && <CreditLinks people={directors} header />}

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
            recommendations={suggestions.filmId === film.id ? suggestions.films : []}
            recommendationsLoading={suggestions.filmId !== film.id || suggestions.loading}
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

            {groups.length > 0 && <CreditsList groups={groups} />}
            {creditsLoading && <p role="status" className="py-2 text-sm text-white/60">Chargement du générique…</p>}
            {creditsError && <p role="status" className="py-2 text-sm text-white/60">Générique complet momentanément indisponible.</p>}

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
