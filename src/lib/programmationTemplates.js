export const MAIL_DEFAULTS = {
  sujet_validation: "La Baie Vitrée — Validation de la programmation {{mois}}",
  message_validation: "Salut {{prenom}},\n\nVoici la sélection proposée pour {{mois}}. La diffusion est prévue le {{date_diffusion}}.\n\n{{films}}\n\nPeux-tu prendre le temps de voir ces films et nous transmettre ton avis ?\n\n{{lien_validation}}\n\nMerci !\nMartin — La Niche Studio",
  sujet_ayants_droit: "La Baie Vitrée — Programmation de {{mois}}",
  message_ayants_droit: "Salut {{prenom}},\n\nOn est super heureux de t'annoncer la diffusion sur La Baie Vitrée, à partir du {{date_diffusion}}, des films suivants :\n\n{{films}}\n\nVoici les liens à partager à partir de la date de diffusion :\n{{liens_films}}\n\nOn préparera également une annonce sur Instagram. N'hésite pas à la relayer auprès de ton équipe.\n\nEncore merci pour ta confiance !\nMartin — La Niche Studio",
};
export function formatDateFR(value, monthOnly = false) {
  if (!value) return "À confirmer";
  const date = new Date(String(value).slice(0, 10) + "T12:00:00Z");
  if (Number.isNaN(date.getTime())) return "À confirmer";
  return new Intl.DateTimeFormat("fr-FR", monthOnly
    ? { month: "long", year: "numeric", timeZone: "UTC" }
    : { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}
export function filmPublicUrl(film, origin = "https://www.labaievitree.com") {
  return `${origin.replace(/\/$/, "")}/film/${encodeURIComponent(film.slug || film.id)}`;
}
export function renderMail({ type, subject, message, program, films = [], name, validationLink = "", origin }) {
  const filmList = films.map(f => `• ${f.titre || "Film sans titre"}`).join("\n");
  const filmLinks = films.map(f => `${f.titre || "Film sans titre"} : ${filmPublicUrl(f, origin)}`).join("\n");
  const data = {
    prenom: String(name || "").trim().split(/\s+/)[0] || "",
    nom: name || "",
    mois: formatDateFR(program.mois, true),
    titre_programmation: program.titre || "",
    date_diffusion: formatDateFR(program.date_diffusion),
    films: filmList,
    liens_films: type === "ayants_droit" ? filmLinks : "",
    lien_validation: type === "validation" ? validationLink : "",
  };
  const interpolate = str => String(str || "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g,
    (match, key) => Object.prototype.hasOwnProperty.call(data, key) ? data[key] : match);
  let body = interpolate(message);
  if (type === "validation" && validationLink && !body.includes(validationLink)) {
    body += "\n\nConsulter et valider la programmation :\n" + validationLink;
  }
  if (type === "ayants_droit" && filmLinks && !films.every(f => body.includes(filmPublicUrl(f,origin)))) {
    body += "\n\nLiens des films (disponibles à leur mise en ligne) :\n" + filmLinks;
  }
  return { subject: interpolate(subject).replace(/[\r\n]+/g, " ").trim().slice(0, 255), text: body.trim() };
}
