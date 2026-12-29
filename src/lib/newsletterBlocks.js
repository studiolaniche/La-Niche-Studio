// Modèle commun au formulaire, à la validation serveur et au rendu email.
export const BLOCK_TYPES = {
  edito:"Édito", featured:"Film à la une", films:"Sélection de films",
  rencontre:"Rencontre", avenir:"À venir", citation:"Citation",
  appel_films:"Appel à films", dons:"Appel aux dons", image:"Image libre", bouton:"Bouton / lien",
};
export const FILM_LAYOUTS = {large:"Grandes images",grid:"Deux colonnes",compact:"Liste compacte"};
const uuid = v => typeof v==="string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const defaults = {
  dons:{title:"Gardons la fenêtre ouverte.",text:"La Baie Vitrée est une plateforme associative, indépendante et gratuite. Si vous aimez découvrir des films autrement, vous pouvez nous aider à poursuivre l’aventure.",button_label:"Soutenir La Baie Vitrée",button_url:"/participer"},
  appel_films:{title:"Proposez votre film.",text:"Vous avez réalisé un court métrage indépendant ? Faites-nous découvrir votre travail.",button_label:"Proposer un film",button_url:"/participer"},
  avenir:{title:"À venir"}, films:{title:"À découvrir",layout:"large"}, featured:{title:"À la une"},
  bouton:{button_label:"Explorer le catalogue",button_url:"/catalogue"}
};
export function newBlock(type) {
  return {type,title:"",text:"",image:"",alt:"",button_label:"",button_url:"",film_ids:[],layout:"large",film_button:"Voir le film",show_synopsis:true,...defaults[type]};
}
export function legacyBlocks(c={}) {
  if(Array.isArray(c.blocks))return c.blocks;
  const blocks=[];
  if(c.introduction)blocks.push({...newBlock("edito"),text:c.introduction});
  if(c.film_ids?.length)blocks.push({...newBlock("films"),title:"",film_ids:[...c.film_ids]});
  // La V1 contenait toujours un bouton vers le catalogue.
  blocks.push(newBlock("bouton"));
  return blocks;
}
export function collectFilmIds(blocks) {
  return [...new Set((blocks||[]).flatMap(b=>["films","featured"].includes(b.type)?b.film_ids||[]:[]))];
}
function text(value,limit) {
  if(value==null)return "";
  if(typeof value!=="string"||value.length>limit)throw Error("Champ de bloc invalide ou trop long.");
  return value.trim();
}
function url(value,limit=1200) {
  const s=text(value,limit);if(!s)return "";
  if(/[{}\s]/.test(s))throw Error("Lien ou image invalide.");
  if(s.startsWith("/")&&!s.startsWith("//")&&!s.includes("\\"))return s;
  try {const u=new URL(s);if(u.protocol==="https:"&&!u.username&&!u.password)return u.href;}catch{}
  throw Error("Les liens et images doivent utiliser HTTPS (ou un chemin interne /…).");
}
export function normalizeBlocks(raw) {
  if(!Array.isArray(raw)||raw.length>20)throw Error("20 blocs maximum.");
  const blocks=raw.map(b=>{
    if(!b||typeof b!=="object"||!Object.hasOwn(BLOCK_TYPES,b.type))throw Error("Type de bloc inconnu.");
    const film=["featured","films"].includes(b.type);
    const film_ids=film?(b.film_ids??[]):[];
    if(!Array.isArray(film_ids)||film_ids.length>(b.type==="featured"?1:25)||!film_ids.every(uuid)||new Set(film_ids).size!==film_ids.length)throw Error("Sélection de films invalide.");
    const out={type:b.type,title:text(b.title,160),text:text(b.text,8000),image:url(b.image),alt:text(b.alt,160),button_label:text(b.button_label,100),button_url:url(b.button_url),film_ids,layout:film&&Object.hasOwn(FILM_LAYOUTS,b.layout)?b.layout:"large",film_button:text(b.film_button,100)||"Voir le film",show_synopsis:b.show_synopsis!==false};
    if(Boolean(out.button_label)!==Boolean(out.button_url))throw Error("Chaque bouton doit avoir un texte et un lien.");
    if(out.image&&!out.alt)throw Error("Ajoutez un texte alternatif à chaque image.");
    return out;
  });
  if(blocks.reduce((n,b)=>n+b.film_ids.length,0)>25)throw Error("25 films affichés maximum (répétitions comprises).");
  if(JSON.stringify(blocks).length>44000)throw Error("Composition trop longue.");
  return blocks;
}
