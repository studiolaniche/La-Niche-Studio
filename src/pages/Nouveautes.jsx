import { Link } from "react-router-dom";
import usePublicNews from "../hooks/usePublicNews";
import { publicNewsImage } from "../lib/publicNews";

export default function Nouveautes() {
  const { films, loading, error } = usePublicNews();
  return (
    <div className="min-h-[65vh] bg-black text-white">
      <div className="mx-auto max-w-[1600px] px-5 py-8 md:px-10 md:py-12">
        <h1 className="mb-6 text-4xl font-black tracking-tight md:text-6xl">Nouveautés.</h1>
        {loading ? <p role="status" className="text-sm text-white/65">Chargement…</p> :
          error ? <p role="alert" className="text-sm text-white/65">Nouveautés indisponibles pour le moment.</p> :
          films.length === 0 ? <p className="text-sm text-white/65">Aucun film disponible pour le moment.</p> :
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 lg:grid-cols-3 xl:grid-cols-4">
            {films.map(film => <Link key={film.id} to={`/film/${film.slug || film.id}`}
              className="min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800]">
              <img src={publicNewsImage(film)} alt="" loading="lazy" decoding="async"
                className="aspect-video w-full bg-white/10 object-cover"
                onError={event => {
                  if (!event.currentTarget.src.endsWith("/miniatures/placeholder.jpg")) {
                    event.currentTarget.src = "/miniatures/placeholder.jpg";
                  }
                }} />
              <h2 className="mt-2 break-words text-base font-bold leading-tight md:text-xl">{film.titre || "Sans titre"}</h2>
              <p className="mt-1 text-xs text-white/65">
                {[[film.realisateur_1, film.realisateur_2].filter(Boolean).join(" & "), film.annee].filter(Boolean).join(" · ")}
              </p>
            </Link>)}
          </div>}
        <Link to="/catalogue" className="mt-8 flex min-h-[50px] w-full max-w-md items-center justify-between border border-[#FFB800] px-4 py-3 text-sm font-bold text-[#FFB800] transition-colors hover:bg-[#FFB800] hover:text-black">
          Voir le catalogue complet <span aria-hidden="true" className="text-xl">→</span>
        </Link>
      </div>
    </div>
  );
}
