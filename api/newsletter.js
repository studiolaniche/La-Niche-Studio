import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { normalizeBlocks, collectFilmIds } from "../src/lib/newsletterBlocks.js";
import { CONSENT_TEXT, CONSENT_VERSION, confirmationMail, renderNewsletter } from "../src/lib/newsletterTemplates.js";

class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const id=v=>{if(!uuid(v))fail(400,"Identifiant invalide.");return v;};
const str=(v,max,required=false)=>{if(typeof v!=="string"||v.length>max||(required&&!v.trim()))fail(400,"Champ invalide ou trop long.");return v.trim();};
const hash=v=>createHash("sha256").update(v).digest("hex");
const tokenSecret=()=>{const v=process.env.NEWSLETTER_TOKEN_SECRET;if(!v||v.length<32)fail(503,"Secret newsletter manquant.");return v;};
const digest=(kind,value)=>createHmac("sha256",tokenSecret()).update(`${kind}:${value}`).digest("hex");
const now=()=>new Date().toISOString();
const enabled=()=>process.env.VERCEL_ENV!=="preview"&&process.env.NEWSLETTER_ENABLE_EMAILS==="true";
const signups=()=>process.env.VERCEL_ENV!=="preview"&&process.env.NEWSLETTER_ENABLE_SIGNUPS==="true";
function site(){try{const u=new URL(process.env.NEWSLETTER_SITE_URL||process.env.PROGRAMMATION_SITE_URL||"https://www.labaievitree.com");if(u.protocol==="https:"&&!u.username&&!u.password)return u.origin;}catch{}fail(503,"URL newsletter invalide.");}
function dbClient(){const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)fail(503,"API newsletter non configurée.");return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}
function data(r){if(r.error)fail(409,"Opération impossible en base. Vérifiez la migration Newsletter.");return r.data;}
async function admin(db,req){const m=String(req.headers.authorization||"").match(/^Bearer (\S+)$/i);if(!m)fail(401,"Connectez-vous.");const {data:result,error}=await db.auth.getUser(m[1]);const u=result?.user;if(error||!u||u.is_anonymous)fail(401,"Session invalide.");const p=data(await db.from("profiles").select("role").eq("id",u.id).maybeSingle());if(p?.role!=="admin")fail(403,"Accès réservé à l'administration.");return u;}
function config(){const key=process.env.NEWSLETTER_RESEND_API_KEY,segment=process.env.NEWSLETTER_SEGMENT_ID,from=process.env.NEWSLETTER_FROM||process.env.PROGRAMMATION_FROM,replyTo=process.env.NEWSLETTER_REPLY_TO||process.env.PROGRAMMATION_REPLY_TO||"studiolaniche@gmail.com";if(!key||!uuid(segment)||!from)fail(503,"Resend newsletter non configuré (clé, segment ou expéditeur).");return {key,segment,from,replyTo};}
// En cas d'incertitude réseau, ne relance jamais une campagne automatiquement.
class ProviderError extends Error{constructor(status){super(status?`Resend HTTP ${status}`:"Réponse Resend non confirmée");this.status=status;}}
async function provider(cfg,path,method="GET",body,allow404=false,retried=false){
  let response;try {response=await fetch("https://api.resend.com"+path,{method,headers:{Authorization:"Bearer "+cfg.key,"Content-Type":"application/json"},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});}catch{throw new ProviderError(0);}
  if(allow404&&response.status===404)return null;
  // 429 = refus explicite, un seul nouvel essai. Jamais après un timeout.
  if(response.status===429&&!retried){const seconds=Math.min(3,Math.max(1,Number(response.headers.get("retry-after"))||1));await new Promise(r=>setTimeout(r,seconds*1000));return provider(cfg,path,method,body,allow404,true);}
  if(!response.ok)throw new ProviderError(response.status);
  try{return await response.json();}catch{throw new ProviderError(0);}
}
function email(v){const e=str(v,254,true).toLowerCase();if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(e)||e.includes(".."))fail(400,"Adresse email invalide.");return e;}
const accepted={message:"Si votre demande peut être traitée, vous recevrez un lien de confirmation par email. Vérifiez aussi vos indésirables. Si rien n’arrive, réessayez plus tard."};
function publicOrigin(req){if(req.headers.origin!==site())fail(403,"Requête non autorisée.");}
async function subscribe(db,req,b){
  publicOrigin(req);if(!signups())fail(503,"Les inscriptions ne sont pas encore ouvertes.");
  if(b.website)return accepted; // honeypot
  const e=email(b.email);if(b.consent!==true)fail(400,"Merci de confirmer votre accord.");
  const cfg=config();const t=randomBytes(32).toString("base64url");
  // Vercel fournit cet en-tête côté plateforme. Sans lui : quota commun conservateur.
  const ip=String(req.headers["x-vercel-forwarded-for"]||"unknown").split(",")[0].trim().slice(0,128);
  const requestId=data(await db.rpc("lbv_newsletter_request",{p_email:e,p_email_hash:digest("email",e),p_ip_hash:digest("ip",ip),p_token_hash:hash(t),p_version:CONSENT_VERSION}));
  if(!requestId)return accepted;
  const mail=confirmationMail(site(),site()+"/newsletter/confirmer#"+t);
  // Pas d'email dans les logs, ni dans les réponses. Retour non discriminant.
  try{await provider(cfg,"/emails","POST",{from:cfg.from,to:[e],reply_to:cfg.replyTo,...mail});}catch(err){console.error("Newsletter confirmation: "+err.message);}
  return accepted;
}
async function confirm(db,req,b){
  publicOrigin(req);if(!signups())fail(503,"Les inscriptions ne sont pas encore ouvertes.");
  if(typeof b.token!=="string"||!/^[a-zA-Z0-9_-]{43}$/.test(b.token))fail(400,"Lien invalide ou expiré.");
  const cfg=config();const rows=data(await db.rpc("lbv_newsletter_confirm",{p_token_hash:hash(b.token)}));const row=rows?.[0];
  if(!row)fail(410,"Ce lien a expiré ou a déjà été utilisé. Si nécessaire, inscrivez-vous de nouveau.");
  try{
    const path="/contacts/"+encodeURIComponent(row.email);
    let contact=await provider(cfg,path,"GET",undefined,true);
    if(!contact){
      contact=await provider(cfg,"/contacts","POST",{email:row.email,unsubscribed:false,segments:[{id:cfg.segment}]});
    }else{
      // Réactivation uniquement après cette nouvelle confirmation explicite.
      // Le compte Resend doit être réservé au marketing newsletter LBV.
      const contactPath="/contacts/"+id(contact.id);
      const segments=await provider(cfg,contactPath+"/segments");
      if(!Array.isArray(segments.data)||segments.has_more)throw new ProviderError(0);
      if(contact.unsubscribed===true&&segments.data.some(s=>s.id!==cfg.segment))throw new ProviderError(409);
      if(!segments.data.some(s=>s.id===cfg.segment))await provider(cfg,contactPath+"/segments/"+cfg.segment,"POST",{});
      if(contact.unsubscribed===true)await provider(cfg,contactPath,"PATCH",{unsubscribed:false});
    }
    if(!contact?.id)throw new ProviderError(0);
    data(await db.from("newsletter_inscriptions").update({sync_status:"synced",contact_id:contact.id}).eq("id",row.id));
  }catch(err){
    await db.from("newsletter_inscriptions").update({sync_status:"failed"}).eq("id",row.id);
    console.error("Newsletter contact: "+err.message);
    fail(503,"La confirmation n'a pas pu être finalisée. Réessayez une inscription après 15 minutes ou contactez-nous.");
  }
  return {message:"Votre inscription est confirmée. À bientôt !"};
}
const filmFields="id,slug,titre,annee,genre,duree,realisateur_1,realisateur_2,miniature_url,vimeo_id,synopsis,is_published";
function campaignFields(b){
  let blocks=null, film_ids=b.film_ids;
  if(b.blocks!==undefined&&b.blocks!==null){
    try{blocks=normalizeBlocks(b.blocks);film_ids=collectFilmIds(blocks);}catch(e){fail(400,e.message);}
  }
  if(!Array.isArray(film_ids)||film_ids.length>25||new Set(film_ids).size!==film_ids.length||!film_ids.every(uuid))fail(400,"Sélection invalide (25 films maximum).");
  return {titre:str(b.titre,160,true),sujet:str(b.sujet,200,true),introduction:str(b.introduction??"",8000),film_ids,programmation_id:b.programmation_id?id(b.programmation_id):null,blocks};
}
function scheduleTime(value){
  if(value===undefined||value===null||value==="")return null;
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value))fail(400,"Date d’envoi invalide.");
  const ms=Date.parse(value), nowMs=Date.now();
  if(!Number.isFinite(ms)||ms<nowMs+120000||ms>nowMs+365*86400000)fail(400,"Choisissez une date entre 2 minutes et 365 jours dans le futur.");
  return new Date(ms).toISOString();
}
async function getCampaign(db,cid){const row=data(await db.from("newsletter_campagnes").select("*").eq("id",id(cid)).maybeSingle());if(!row)fail(404,"Campagne introuvable.");return row;}
async function getFilms(db,ids){if(!ids.length)return [];const found=data(await db.from("films").select(filmFields).in("id",ids));const map=new Map(found.map(f=>[f.id,f]));if(ids.some(i=>!map.has(i)))fail(409,"Un des films n'existe plus.");return ids.map(i=>map.get(i));}
async function index(db){const [campaigns,films,programs,templates]=await Promise.all([
  db.from("newsletter_campagnes").select("id,titre,sujet,statut,provider_id,provider_status,erreur,updated_at,created_at,sent_at,scheduled_at").order("created_at",{ascending:false}).limit(150),
  db.from("films").select(filmFields).order("titre"),
  db.from("programmations").select("id,titre,mois,statut").order("mois",{ascending:false}),
  db.from("newsletter_modeles").select("id,nom,created_at").order("created_at",{ascending:false}).limit(100)]);
  return {campaigns:data(campaigns),films:data(films),programs:data(programs),templates:data(templates),enabled:enabled(),signups:signups()};}
async function save(db,user,b){const fields=campaignFields(b);await getFilms(db,fields.film_ids);
  if(!b.id)return data(await db.from("newsletter_campagnes").insert({...fields,created_by:user.id}).select("*").single());
  const r=data(await db.from("newsletter_campagnes").update({...fields,updated_at:now()}).eq("id",id(b.id)).eq("statut","brouillon").eq("updated_at",str(b.updated_at,80,true)).select("*").maybeSingle());
  if(!r)fail(409,"Le brouillon a changé ou n'est plus modifiable. Actualisez.");return r;}
async function send(db,b){
  if(!enabled())fail(503,"Envois réels de newsletter désactivés.");
  const scheduledAt=scheduleTime(b.scheduled_at);
  if(b.confirmation!==(scheduledAt?"PROGRAMMER":"ENVOYER"))fail(400,"Confirmez l'envoi.");

  const cfg=config();const c=await getCampaign(db,b.id);
  if(c.statut!=="brouillon"||c.updated_at!==b.updated_at)fail(409,"Campagne modifiée ou déjà soumise.");
  const fields=campaignFields(c);const films=await getFilms(db,fields.film_ids);if(films.some(f=>!f.is_published||!f.slug))fail(409,"Publiez tous les films sélectionnés avant l'envoi.");
  const audience=await provider(cfg,`/segments/${cfg.segment}/contacts?limit=100`);
  if(!Array.isArray(audience.data))throw new ProviderError(0);
  if(!audience.has_more&&!audience.data.some(x=>x.unsubscribed===false))fail(409,"Aucun abonné actif dans le segment newsletter.");
  const mail=renderNewsletter({campaign:{...c,...fields},films,origin:site()});
  const claim=data(await db.from("newsletter_campagnes").update({statut:"en_cours",snapshot:{films,mail,scheduled_at:scheduledAt},scheduled_at:scheduledAt,updated_at:now(),erreur:null})
    .eq("id",c.id).eq("statut","brouillon").eq("updated_at",c.updated_at).select("id").maybeSingle());
  if(!claim)fail(409,"Campagne déjà soumise ou modifiée.");
  let providerId=null;
  try{
    // Créer d'abord le brouillon Resend. Conserver son ID AVANT de commander l'envoi.
    const draft=await provider(cfg,"/broadcasts","POST",{name:`LBV ${c.id} — ${c.titre}`,segment_id:cfg.segment,from:cfg.from,...mail,send:false});
    if(!uuid(draft.id))throw new ProviderError(0);providerId=draft.id;
    data(await db.from("newsletter_campagnes").update({provider_id:providerId,provider_status:"draft",updated_at:now()}).eq("id",c.id));
    const sent=await provider(cfg,"/broadcasts/"+providerId+"/send","POST",scheduledAt?{scheduled_at:scheduledAt}:{});
    if(sent.id!==providerId)throw new ProviderError(0);
    data(await db.from("newsletter_campagnes").update({statut:"accepte",provider_status:scheduledAt?"scheduled":"accepted",sent_at:scheduledAt?null:now(),updated_at:now()}).eq("id",c.id));
    return {message:scheduledAt?"Programmation acceptée par Resend. Vérifiez la date dans Historique.":"Campagne acceptée par Resend. Livraison à suivre dans Resend."};
  }catch(err){
    await db.from("newsletter_campagnes").update({statut:"incertain",...(providerId?{provider_id:providerId}:{}),erreur:"Envoi non confirmé. Vérifiez Resend avant toute reprise.",updated_at:now()}).eq("id",c.id);
    fail(503,"Envoi non confirmé. Ne recréez pas la campagne avant d'avoir vérifié Resend.");
  }
}
async function refresh(db,b){const cfg=config();const c=await getCampaign(db,b.id);if(c.statut==="en_cours"&&Date.now()-Date.parse(c.updated_at)<120000)fail(409,"Envoi en cours. Attendez deux minutes avant de vérifier son état.");if(!c.provider_id)fail(409,"ID Resend absent. Vérifiez le nom de campagne dans Resend.");const live=await provider(cfg,"/broadcasts/"+encodeURIComponent(c.provider_id));const canConfirm=["queued","sending","sent","scheduled"].includes(live.status);return data(await db.from("newsletter_campagnes").update({provider_status:String(live.status||"inconnu").slice(0,80),...(live.scheduled_at&&Number.isFinite(Date.parse(live.scheduled_at))?{scheduled_at:new Date(live.scheduled_at).toISOString()}:{}),...(canConfirm?{statut:"accepte",erreur:null,sent_at:live.status==="sent"||live.status==="sending"?(live.sent_at||c.sent_at||null):(c.sent_at||null)}:{}),updated_at:now()}).eq("id",c.id).select("*").single());}
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  const respond=(status,payload)=>res.status(status).json(payload);
  if(req.method!=="POST")return respond(405,{error:"POST uniquement."});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>60000)return respond(400,{error:"Requête invalide."});}catch{return respond(400,{error:"JSON invalide."});}
  const isPublic=["subscribe","confirm"].includes(b.action);
  try{
    const db=dbClient();let result;
    if(b.action==="subscribe")result=await subscribe(db,req,b);
    else if(b.action==="confirm")result=await confirm(db,req,b);
    else {
      const user=await admin(db,req);
      switch(b.action){
        case "index":result=await index(db);break;
        case "import_programme":{const rows=data(await db.from("programmation_films").select("film_id").eq("programmation_id",id(b.id)).order("position"));result={film_ids:rows.map(r=>r.film_id)};break;}
        case "get_campaign":{
          const c=await getCampaign(db,b.id);
          const {snapshot, ...fields}=c;result=fields;break;
        }
        case "get_template":{
          result=data(await db.from("newsletter_modeles").select("id,nom,composition").eq("id",id(b.id)).maybeSingle());
          if(!result)fail(404,"Composition introuvable.");break;
        }
        case "save":result=await save(db,user,b);break;
        case "save_template":{
          const nom=str(b.nom,120,true);const composition=campaignFields(b);
          await getFilms(db,composition.film_ids);
          result=data(await db.from("newsletter_modeles").insert({nom,composition,created_by:user.id}).select("*").single());break;
        }
        case "delete_template":{
          data(await db.from("newsletter_modeles").delete().eq("id",id(b.id)));result={message:"Composition supprimée."};break;
        }
        case "preview":case "test":{
          const fields=campaignFields(b);const films=await getFilms(db,fields.film_ids);const mail=renderNewsletter({campaign:fields,films,origin:site(),test:true});
          if(b.action==="preview"){result=mail;break;}
          const cfg=config();if(!user.email)fail(409,"Adresse admin indisponible.");
          await provider(cfg,"/emails","POST",{from:cfg.from,to:[user.email],reply_to:cfg.replyTo,...mail});result={message:"Test accepté par Resend pour votre adresse admin uniquement."};break;
        }
        case "send":result=await send(db,b);break;
        case "refresh":result=await refresh(db,b);break;
        case "subscribers":{
          const cfg=config();const after=b.after?id(b.after):null;const r=await provider(cfg,`/segments/${cfg.segment}/contacts?limit=100${after?"&after="+encodeURIComponent(after):""}`);
          if(!Array.isArray(r.data))throw new ProviderError(0);
          result={contacts:r.data.map(c=>({id:c.id,email:c.email,unsubscribed:c.unsubscribed,created_at:c.created_at})),has_more:!!r.has_more};break;
        }
        default:fail(400,"Action inconnue.");
      }
    }
    return respond(200,result);
  }catch(err){
    // Aucun contenu de requête, email, jeton ou clé dans les logs.
    const message=err instanceof HttpError?err.message:(err instanceof ProviderError?"Resend indisponible ("+(err.status||"réseau")+").":"Erreur interne.");
    if(!(err instanceof HttpError))console.error("Newsletter API: "+(err instanceof ProviderError?err.message:"erreur interne"));
    return respond(err instanceof HttpError?err.status:503,{error:isPublic&&err instanceof ProviderError?"Service temporairement indisponible.":message});
  }
}
