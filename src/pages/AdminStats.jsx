
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function AdminStats() {
  const navigate = useNavigate();

  const [views, setViews] = useState([]);
  const [films, setFilms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStats() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          navigate("/login");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!profile || profile.role !== "admin") {
          navigate("/login");
          return;
        }

        const { data: filmsData, error: filmsError } =
          await supabase
            .from("films")
            .select("id, titre, slug, miniature_url")
            .order("created_at", { ascending: false });

        if (filmsError) throw filmsError;

        // Chargement paginé pour éviter la limite
        // de résultats imposée par Supabase.

        const allViews = [];
        const pageSize = 500;
        let from = 0;

        while (true) {
          const { data, error } = await supabase
            .from("film_views")
            .select("id, film_id, viewed_at")
            .order("viewed_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, from + pageSize - 1);

          if (error) throw error;

          allViews.push(...(data || []));

          if (!data || data.length < pageSize) break;

          from += pageSize;
        }

        setFilms(filmsData || []);
        setViews(allViews);
      } catch (error) {
        console.error("Erreur stats :", error);
        setError("Impossible de charger les statistiques.");
      } finally {
        setLoading(false);
      }
    }

    loadStats();
  }, [navigate]);

  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDays = now - 7 * 24 * 60 * 60 * 1000;
    const thirtyDays = now - 30 * 24 * 60 * 60 * 1000;

    const byFilm = new Map();

    for (const view of views) {
      if (!view.film_id) continue;

      if (!byFilm.has(view.film_id)) {
        byFilm.set(view.film_id, {
          totalViews: 0,
          views7Days: 0,
          views30Days: 0,
        });
      }

      const entry = byFilm.get(view.film_id);
      const date = new Date(view.viewed_at).getTime();

      entry.totalViews++;

      if (date >= sevenDays && date <= now) {
        entry.views7Days++;
      }

      if (date >= thirtyDays && date <= now) {
        entry.views30Days++;
      }
    }

    return films
      .map((film) => ({
        ...film,
        ...(byFilm.get(film.id) || {
          totalViews: 0,
          views7Days: 0,
          views30Days: 0,
        }),
      }))
      .sort((a, b) => b.totalViews - a.totalViews);
  }, [films, views]);

  const totalViews = views.length;

  const total7Days = stats.reduce(
    (sum, film) => sum + film.views7Days,
    0
  );

  const total30Days = stats.reduce(
    (sum, film) => sum + film.views30Days,
    0
  );

  const consultedFilms = stats.filter(
    (film) => film.totalViews > 0
  ).length;

  if (loading) {
    return (
      <main className="min-h-screen bg-black px-6 py-16 text-white">
        Chargement des statistiques...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black px-6 py-16 text-white">
      <div className="mx-auto max-w-6xl">

        {/* En-tête */}

        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-white/40">
              Administration
            </p>

            <h1 className="mt-2 text-4xl font-bold">
              Statistiques
            </h1>
          </div>

          <Link
            to="/admin"
            className="rounded-full border border-white/20 px-5 py-3 text-sm transition hover:bg-white/10"
          >
            ← Retour admin
          </Link>
        </div>

        {error ? (
          <p role="alert" className="text-red-400">
            {error}
          </p>
        ) : (
          <>

            {/* Indicateurs */}

            <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Consultations totales"
                value={totalViews}
              />

              <StatCard
                label="7 derniers jours"
                value={total7Days}
              />

              <StatCard
                label="30 derniers jours"
                value={total30Days}
              />

              <StatCard
                label="Films consultés"
                value={consultedFilms}
              />
            </div>

            {/* Statistiques par film */}

            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
              <h2 className="mb-6 text-2xl font-semibold">
                Consultations par film
              </h2>

              {stats.length === 0 ? (
                <p className="text-white/50">
                  Aucun film.
                </p>
              ) : (
                <div className="space-y-3">
                  {stats.map((film) => (
                    <div
                      key={film.id}
                      className="grid gap-4 rounded-2xl border border-white/10 bg-black/30 p-4 md:grid-cols-[1fr_auto_auto_auto] md:items-center"
                    >
                      <div>
                        <h3 className="font-semibold">
                          {film.titre}
                        </h3>

                        <p className="mt-1 text-xs text-white/40">
                          /projet/{film.slug}
                        </p>
                      </div>

                      <div className="min-w-[80px]">
                        <p className="text-xs text-white/40">
                          7 jours
                        </p>

                        <p className="text-sm text-white/70">
                          {film.views7Days}
                        </p>
                      </div>

                      <div className="min-w-[80px]">
                        <p className="text-xs text-white/40">
                          30 jours
                        </p>

                        <p className="text-sm text-white/70">
                          {film.views30Days}
                        </p>
                      </div>

                      <div className="min-w-[80px]">
                        <p className="text-xs text-white/40">
                          Total
                        </p>

                        <p className="text-lg font-bold">
                          {film.totalViews}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="mt-6 text-xs leading-relaxed text-white/40">
              Les statistiques correspondent aux consultations
              des pages de films et non aux lectures vidéo.
              Aucun identifiant individuel n'est nécessaire
              au calcul de ces indicateurs.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
      <p className="text-sm text-white/50">
        {label}
      </p>

      <p className="mt-3 text-4xl font-bold">
        {value}
      </p>
    </div>
  );
}
