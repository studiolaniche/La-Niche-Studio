export const MAIL_DEFAULTS = {
  sujet_validation: "La Baie Vitrée — Validation de la programmation {{mois}}",
  message_validation: "Salut {{prenom}},\n\nVoici la sélection proposée pour {{mois}}. La diffusion est prévue le {{date_diffusion}}.\n\n{{films}}\n\nPeux-tu prendre le temps de voir ces films et nous transmettre ton avis ?\n\n{{lien_validation}}\n\nMerci !\nMartin — La Niche Studio",
  sujet_ayants_droit: "La Baie Vitrée — Programmation de {{mois}}",
  message_ayants_droit: "Salut {{prenom}},\n\nOn est super heureux de t'annoncer la diffusion sur La Baie Vitrée, à partir du {{date_diffusion}}, des films suivants :\n\n{{films}}\n\nVoici les liens à partager à partir de la date de diffusion :\n{{liens_films}}\n\nOn préparera également une annonce sur Instagram. N'hésite pas à la relayer auprès de ton équipe.\n\nEncore merci pour ta confiance !\nMartin — La Niche Studio",
};
export const TEST_VALIDATION_LINK = "[lien personnel généré lors de l’envoi]";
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

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));
function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

function titleOf(film) { return film.titre || "Film sans titre"; }

// Email HTML conservateur : tableaux, styles inline, aucun script, aucune
// image externe. Les textes saisis par l'admin sont toujours échappés.
function renderHtml({type, body, program, films, filmList, filmLinks, validationLink, origin, test}) {
  const rights = type === "ayants_droit";
  const accent = rights ? "#00C49A" : "#FFB800";
  const dark = "#111111";
  const label = rights ? "DIFFUSION / COMMUNICATION" : "CURATION / VALIDATION";
  const headline = rights ? "À l’affiche." : "La sélection.";
  const month = formatDateFR(program.mois, true);
  const title = program.titre || ("Programmation de " + month);
  const nextDate = formatDateFR(program.date_diffusion);
  const site = safeHttps(origin || "https://www.labaievitree.com") || "https://www.labaievitree.com/";
  const linkStyle = "color:#111111;text-decoration:underline;word-wrap:break-word;";
  const external = (url, label, style = linkStyle) => {
    const href = safeHttps(url);
    return href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="${style}">${esc(label)}</a>` : esc(label);
  };
  const button = (url, label) => {
    const href = safeHttps(url);
    const style = "display:inline-block;background:" + accent + ";color:#111111;padding:14px 22px;font-size:15px;font-weight:bold;text-decoration:none;border-radius:4px;";
    if (!href) return `<span style="${style}">${esc(label)}</span><div style="font-size:12px;color:#666666;margin-top:8px;">Lien personnel dans le mail définitif.</div>`;
    return `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="${accent}" style="border-radius:4px;">${external(href,label,style)}</td></tr></table><div style="font-size:12px;color:#666666;margin-top:9px;line-height:1.5;">Lien personnel · valable 21 jours · ne pas transférer.</div>`;
  };
  const list = (linked) => {
    if (!films.length) return "";
    const rows = films.map(film => {
      const title = titleOf(film);
      const meta = [film.annee, film.genre].filter(Boolean).map(esc).join(" · ");
      return `<tr><td valign="top" width="15" style="padding:13px 8px 13px 0;border-bottom:1px solid #e8e5df;font-size:15px;line-height:1.3;color:#4b4b4b;">•</td><td valign="top" style="padding:13px 0;border-bottom:1px solid #e8e5df;font-size:16px;line-height:1.4;color:#111111;font-weight:bold;word-wrap:break-word;">${linked ? external(filmPublicUrl(film,origin),title+" ↗") : esc(title)}${meta ? `<div style="font-size:12px;color:#6b6b6b;font-weight:normal;margin-top:3px;">${meta}</div>` : ""}</td></tr>`;
    }).join("");
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;"><tr><td colspan="2" style="padding:9px 0;border-bottom:2px solid #111111;font-size:11px;letter-spacing:1px;font-weight:bold;color:#444444;">${linked ? "LIENS À PARTAGER" : rights ? "TES FILMS À L’AFFICHE" : "LES FILMS PROPOSÉS"}</td></tr>${rows}</table>`;
  };
  const inlineText = text => String(text).split(/(https:\/\/[^\s<>"']+)/g).map((part,i)=>{
    if(i%2===0)return esc(part).replace(/\r?\n/g,"<br>");
    const url=part.replace(/[.,;:!?]+$/,"");
    return external(url,url,"color:#111111;text-decoration:underline;word-break:break-all;")+esc(part.slice(url.length));
  }).join("");
  const paragraph = text => String(text).trim().split(/\n\s*\n/).filter(Boolean).map(p =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#272727;white-space:normal;word-wrap:break-word;">${inlineText(p)}</p>`
  ).join("");
  // Transforme uniquement les blocs issus des variables métier, sans interpréter
  // le texte libre comme du HTML. Le texte brut conserve tous les liens.
  const blocks = [
    rights && filmLinks ? {value:filmLinks, html:()=>list(true)} : null,
    filmList ? {value:filmList, html:()=>list(false)} : null,
    !rights && validationLink ? {value:validationLink, html:()=>`<div style="margin:4px 0 23px;">${button(validationLink,"Consulter la programmation →")}</div>`} : null,
  ].filter(Boolean);
  let htmlBody = "", rest = body;
  while (rest) {
    const matches = blocks.map(block => ({block,index:rest.indexOf(block.value)})).filter(m=>m.index>=0)
      .sort((a,b)=>a.index-b.index || b.block.value.length-a.block.value.length);
    if (!matches.length) { htmlBody += paragraph(rest); break; }
    const {block,index} = matches[0];
    htmlBody += paragraph(rest.slice(0,index)) + block.html();
    rest = rest.slice(index+block.value.length);
  }
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eae8e3;font-family:Arial,Helvetica,sans-serif;color:#111111;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eae8e3"><tr><td align="center" style="padding:18px 10px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;">
${test ? '<tr><td bgcolor="#fff3cd" style="padding:12px 24px;color:#503b00;font-size:13px;font-weight:bold;">EMAIL DE TEST — aucun destinataire réel contacté.</td></tr>' : ""}
<tr><td bgcolor="${dark}" style="padding:24px;color:#ffffff;background:${dark};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="font-size:23px;line-height:0.93;letter-spacing:-1.1px;font-weight:900;color:#ffffff;">LA BAIE<br>VITRÉE</td><td align="right" valign="bottom" style="font-size:11px;color:#ffffff;">Cinéma indépendant</td></tr></table>
</td></tr>
<tr><td bgcolor="${accent}" style="background:${accent};padding:23px 24px;color:#111111;">
<div style="font-size:11px;font-weight:bold;letter-spacing:1.4px;margin-bottom:12px;">${label}</div>
<div style="font-size:38px;line-height:1;letter-spacing:-1.7px;font-weight:900;">${headline}</div>
<div style="margin-top:11px;font-size:16px;line-height:1.4;font-weight:bold;">${esc(title)}</div>
</td></tr>
<tr><td style="padding:22px 24px 0;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding:0 0 17px;border-bottom:1px solid #dadada;"><div style="font-size:11px;letter-spacing:1px;font-weight:bold;color:#626262;">${rights?"MISE EN LIGNE":"DIFFUSION PRÉVUE"}</div><div style="font-weight:bold;font-size:19px;margin-top:5px;color:#111111;">${esc(nextDate)}</div></td></tr></table></td></tr>
<tr><td style="padding:23px 24px 14px;">${htmlBody}</td></tr>
<tr><td bgcolor="${dark}" style="padding:22px 24px;color:#ffffff;background:${dark};font-size:12px;line-height:1.6;"><strong style="font-size:14px;">La Baie Vitrée</strong><br>Un projet porté par La Niche Studio.<br>${external(site,"labaievitree.com","color:#ffffff;text-decoration:underline;")}</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderMail({ type, subject, message, program = {}, films = [], name, validationLink = "", origin, test = false }) {
  const filmList = films.map(f => `• ${titleOf(f)}`).join("\n");
  const filmLinks = films.map(f => `${titleOf(f)} : ${filmPublicUrl(f, origin)}`).join("\n");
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
  body = body.trim();
  const actualSubject = interpolate(subject).replace(/[\r\n]+/g, " ").trim().slice(0, 255);
  const text = test ? "EMAIL DE TEST — aucun destinataire réel contacté.\n\n" + body : body;
  return { subject: test ? "[TEST] " + actualSubject : actualSubject, text,
    html: renderHtml({type,body,program,films,filmList,filmLinks,validationLink,origin,test}) };
}
