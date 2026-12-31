// Champs publics utiles aux cartes, sans notes ni coordonnées privées.
const FIELDS = "id,slug,titre,annee,realisateur_1,realisateur_2,miniature_url,hero_image_url,vimeo_id,created_at";

const alphabetical = (a, b) =>
  (a.titre || "").localeCompare(b.titre || "", "fr", { sensitivity: "base" }) ||
  String(a.id).localeCompare(String(b.id));

export async function loadPublicNews(client) {
  // La RPC renvoie exclusivement les ID des films publiés du dernier programme.
  const programme = await client.rpc("lbv_latest_public_programme_films");
  if (programme.error) {
    // Une ancienne installation ou une panne de la RPC ne doit pas vider l'accueil.
    console.warn("Nouveautés : programmation indisponible, derniers ajouts utilisés.", programme.error.message);
  } else {
    const ids = [...new Set((programme.data || []).map(row => row.film_id).filter(Boolean))];
    if (ids.length) {
      const current = await client.from("films").select(FIELDS)
        .eq("is_published", true).in("id", ids);
      if (current.error) throw current.error;
      if (current.data?.length) {
        return { films: [...current.data].sort(alphabetical), source: "programme" };
      }
    }
  }

  // Si aucune programmation n'est publiée, utiliser la date de création
  // en base, jamais la date de modification ni la valeur featured.
  const recent = await client.from("films").select(FIELDS)
    .eq("is_published", true)
    .order("created_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .limit(6);
  if (recent.error) throw recent.error;
  return { films: recent.data || [], source: "recent" };
}

export function publicNewsImage(film) {
  return film.miniature_url || film.hero_image_url ||
    (film.vimeo_id ? `https://vumbnail.com/${film.vimeo_id}.jpg` : "/miniatures/placeholder.jpg");
}
