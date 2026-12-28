import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { renderMail, TEST_VALIDATION_LINK } from "../src/lib/programmationTemplates.js";

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const isUuid = value => typeof value === "string" && uuidPattern.test(value);
const trim = value => typeof value === "string" ? value.trim() : "";
const tokenHash = token => createHash("sha256").update(token).digest("hex");
function id(value) { if (!isUuid(value)) fail(400, "Identifiant invalide."); return value; }
function clean(value, max) {
  const result = trim(value);
  if (result.length > max) fail(400, "Le texte est trop long.");
  return result;
}
function date(value, required = false) {
  if (!value && !required) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) {
    fail(400,"Date invalide.");
  }
  return value;
}
function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function siteOrigin() {
  const origin = httpsUrl(process.env.PROGRAMMATION_SITE_URL || "https://www.labaievitree.com");
  if (!origin) fail(503,"Adresse du site mal configurée.");
  return new URL(origin).origin;
}
function client() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail(503,"API de programmation non configurée.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
function data(result) {
  if (result.error) {
    // Ces erreurs ne remontent qu'après authentification admin,
    // sauf pour les actions publiques qui sont masquées ci-dessous.
    throw new HttpError(409, result.error.message || "Opération impossible.");
  }
  return result.data;
}
async function adminUser(db, req) {
  const match = String(req.headers.authorization || "").match(/^Bearer (\S+)$/i);
  if (!match) fail(401,"Connectez-vous à l’administration.");
  const { data: result, error } = await db.auth.getUser(match[1]);
  const user = result?.user;
  if (error || !user || user.is_anonymous === true) fail(401,"Session invalide.");
  const profile = data(await db.from("profiles").select("role").eq("id",user.id).maybeSingle());
  if (profile?.role !== "admin") fail(403,"Accès réservé à l’administration.");
  return user;
}
function invitationToken(inviteId) {
  const secret = process.env.PROGRAMMATION_TOKEN_SECRET;
  if (!secret || secret.length < 32) fail(503,"Secret des invitations non configuré.");
  return createHmac("sha256", secret).update("lbv-programmation-v1:" + inviteId).digest("base64url");
}
function readToken(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value)) fail(404,"Invitation indisponible.");
  return tokenHash(value);
}
async function loadProgram(db, programId) {
  const program = data(await db.from("programmations").select("*").eq("id",id(programId)).maybeSingle());
  if (!program) fail(404,"Programmation introuvable.");
  return program;
}
async function loadSnapshot(db, program) {
  const row = data(await db.from("programmation_revisions").select("snapshot")
    .eq("programmation_id",program.id).eq("revision",program.revision).maybeSingle());
  if (!row?.snapshot) fail(409,"Version de validation introuvable.");
  return row.snapshot;
}
async function review(db, hash) {
  const inv = data(await db.from("programmation_approbations").select(
    "id,programmation_id,revision,nom_destinataire,decision,commentaire,expire_at,revoked_at"
  ).eq("token_hash",hash).maybeSingle());
  if (!inv || inv.revoked_at || Date.parse(inv.expire_at) <= Date.now()) fail(404,"Invitation expirée ou indisponible.");
  const program = await loadProgram(db, inv.programmation_id);
  if (program.revision !== inv.revision || program.statut === "brouillon") fail(404,"Invitation expirée ou indisponible.");
  const snapshot = await loadSnapshot(db, program);
  // Ne jamais renvoyer en bloc la ligne d'invitation ou le snapshot.
  // Pas d'email, de note interne, de token hash ou de données d'administration.
  const films = (snapshot.films || []).map(film => ({
    id: film.id, titre: film.titre, annee: film.annee, genre: film.genre,
    duree: film.duree, synopsis: film.synopsis,
    realisateurs: [film.realisateur_1,film.realisateur_2].filter(Boolean).join(" & "),
    lien: httpsUrl(film.lien_visionnage) || (film.is_published
      ? siteOrigin() + "/film/" + encodeURIComponent(film.slug || film.id) : null),
  }));
  return {
    titre: snapshot.titre, mois: snapshot.mois, date_diffusion: snapshot.date_diffusion,
    notes: snapshot.notes, films, nom: inv.nom_destinataire, revision: inv.revision,
    decision: inv.decision, commentaire: inv.commentaire,
    ouvert: program.statut === "en_validation" && !inv.decision,
  };
}
function mailConfig(test = false) {
  if (!test && process.env.PROGRAMMATION_ENABLE_EMAILS !== "true") {
    fail(503,"Envois réels désactivés dans cet environnement.");
  }
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.PROGRAMMATION_FROM;
  const replyTo = process.env.PROGRAMMATION_REPLY_TO || "studiolaniche@gmail.com";
  if (!apiKey || !from) fail(503,"Resend n’est pas encore configuré.");
  return { apiKey, from, replyTo };
}
async function resend(config, to, mail, key) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + config.apiKey, "Content-Type":"application/json", "Idempotency-Key":key },
      body: JSON.stringify({ from:config.from, to:[to], reply_to:config.replyTo, subject:mail.subject, text:mail.text, html:mail.html }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      // Un refus explicite peut être retenté ; un timeout ou une erreur serveur
      // reste incertain, pour éviter de renvoyer un mail déjà parti.
      const definiteRejection = [400,401,403,422,429].includes(response.status);
      return { statut:definiteRejection ? "echec" : "incertain", erreur:"Resend HTTP " + response.status };
    }
    const result = await response.json();
    if (!result.id) return { statut:"incertain", erreur:"Réponse Resend incomplète." };
    return { statut:"accepte", provider_id:result.id, sent_at:new Date().toISOString(), erreur:null };
  } catch {
    return { statut:"incertain", erreur:"Réponse du prestataire non confirmée." };
  }
}
async function announcedIfComplete(db, program) {
  const mails = data(await db.from("programmation_emails").select("statut")
    .eq("programmation_id",program.id).eq("revision",program.revision).eq("type_envoi","ayants_droit"));
  if (mails.length && mails.every(mail=>mail.statut==="accepte")) {
    data(await db.from("programmations").update({statut:"annoncee",updated_at:new Date().toISOString()})
      .eq("id",program.id).eq("revision",program.revision).eq("statut","validee"));
  }
}
async function sendBatch(db, programId, type, config) {
  const program=await loadProgram(db,programId);
  if (type==="validation" && program.statut!=="en_validation") fail(409,"La validation n’est pas ouverte.");
  if (type==="ayants_droit" && program.statut!=="validee") fail(409,"La programmation doit être validée.");
  const snapshot=await loadSnapshot(db,program);
  const mails=data(await db.from("programmation_emails").select("*")
    .eq("programmation_id",program.id).eq("revision",program.revision).eq("type_envoi",type)
    .in("statut",["en_attente","echec"]).order("created_at").limit(6));
  const invitations=type==="validation" ? data(await db.from("programmation_approbations").select("id,email_destinataire,token_hash,decision,expire_at,revoked_at")
    .eq("programmation_id",program.id).eq("revision",program.revision)) : [];
  const summary={acceptes:0,echecs:0,incertains:0,ignores:0};
  for (const mail of mails) {
    let validationLink="", selectedFilms=snapshot.films || [];
    if (type==="validation") {
      const inv=invitations.find(x=>x.email_destinataire===mail.email_destinataire);
      if (!inv || inv.decision || inv.revoked_at || Date.parse(inv.expire_at)<=Date.now()) { summary.ignores++; continue; }
      const token=invitationToken(inv.id);
      if (tokenHash(token)!==inv.token_hash) fail(409,"Le secret des invitations a changé. Rouvrez une nouvelle validation.");
      // Le jeton reste dans le fragment, pas dans les logs d'accès ou le Referer.
      validationLink=siteOrigin()+"/validation-programmation#"+token;
    } else {
      const set=new Set(mail.film_ids || []);
      selectedFilms=selectedFilms.filter(f=>set.has(f.id));
    }
    const rendered=renderMail({
      type, subject:type==="validation"?snapshot.sujet_validation:program.sujet_ayants_droit,
      message:type==="validation"?snapshot.message_validation:program.message_ayants_droit,
      program:snapshot,films:selectedFilms,name:mail.nom_destinataire,validationLink,origin:siteOrigin(),
    });
    if (!rendered.subject || !rendered.text) fail(400,"Rédigez le sujet et le message.");
    const claimed=data(await db.rpc("lbv_programmation_claim_email",{p_email_id:mail.id}));
    if (!claimed) { summary.ignores++; continue; }
    // Après cette réservation atomique, un échec imprévu laisse "incertain"
    // et ne déclenche jamais un deuxième envoi automatique.
    const result=await resend(config,mail.email_destinataire,rendered,mail.idempotency_key);
    data(await db.from("programmation_emails").update({...result,sujet:rendered.subject})
      .eq("id",mail.id).eq("statut","incertain"));
    if(result.statut==="accepte") summary.acceptes++;
    else if(result.statut==="echec") summary.echecs++;
    else summary.incertains++;
    // Éviter les rafales sur une petite liste de destinataires.
    await new Promise(resolve=>setTimeout(resolve,350));
  }
  if (type==="ayants_droit") await announcedIfComplete(db,program);
  return summary;
}
function savePayload(body) {
  const fields=body.fields || {};
  const mois=date(fields.mois,true);
  if (!mois.endsWith("-01")) fail(400,"Choisissez un mois.");
  const titre=clean(fields.titre,160);
  if (!titre) fail(400,"Indiquez un titre.");
  if (!Array.isArray(body.films) || body.films.length>100) fail(400,"Sélection invalide.");
  const seen=new Set();
  const films=body.films.map(f=>{
    const filmId=id(f.film_id);
    if(seen.has(filmId)) fail(400,"Un film apparaît deux fois.");
    seen.add(filmId);
    const raw=clean(f.lien_visionnage,2000);
    const lien=raw?httpsUrl(raw):null;
    if(raw && !lien) fail(400,"Utilisez des liens de visionnage HTTPS.");
    return {film_id:filmId,lien_visionnage:lien,note_interne:clean(f.note_interne,2000)};
  });
  return {films,fields:{
    mois,titre,date_diffusion:date(fields.date_diffusion),
    notes:clean(fields.notes,6000),
    sujet_validation:clean(fields.sujet_validation,255),message_validation:clean(fields.message_validation,15000),
    sujet_ayants_droit:clean(fields.sujet_ayants_droit,255),message_ayants_droit:clean(fields.message_ayants_droit,15000),
  }};
}

export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Méthode non autorisée."});}
  let body;
  try { body=typeof req.body==="string"?JSON.parse(req.body):req.body; }
  catch{return res.status(400).json({error:"Requête invalide."});}
  if(!body || typeof body!=="object" || JSON.stringify(body).length>300000) return res.status(400).json({error:"Requête invalide."});
  const isPublic=body.action==="review-read"||body.action==="review-respond";
  try{
    const db=client();
    if(isPublic){
      const hash=readToken(body.token);
      if(body.action==="review-respond"){
        if(!["approuvee","modifications_demandees"].includes(body.decision)) fail(400,"Choix invalide.");
        const commentaire=clean(body.commentaire,4000);
        if(body.decision==="modifications_demandees"&&!commentaire) fail(400,"Précisez les modifications souhaitées.");
        // Lecture avant vote pour éviter de retourner les erreurs internes SQL.
        const current=await review(db,hash);
        if(!current.ouvert) return res.status(200).json(current);
        const result=await db.rpc("lbv_programmation_vote",{p_token_hash:hash,p_decision:body.decision,p_commentaire:commentaire});
        if(result.error) fail(409,"Cette invitation n’est plus disponible pour voter.");
      }
      return res.status(200).json(await review(db,hash));
    }

    const user=await adminUser(db,req);
    switch(body.action){
      case "save": {
        const {films,fields}=savePayload(body);
        const programId=data(await db.rpc("lbv_programmation_save",{
          p_id:body.programId?id(body.programId):null,p_actor:user.id,
          p_expected_updated_at:body.updatedAt||null,p_fields:fields,p_films:films,
        }));
        return res.status(200).json({id:programId});
      }
      case "submit": {
        const config=mailConfig();
        const program=await loadProgram(db,body.programId);
        if(!program.sujet_validation.trim()||!program.message_validation.trim()) fail(400,"Rédigez le mail aux approbateurs.");
        if(!Array.isArray(body.approverIds)||!body.approverIds.length||body.approverIds.length>100) fail(400,"Sélectionnez des approbateurs.");
        const ids=[...new Set(body.approverIds.map(id))];
        const invites=ids.map(approbateur_id=>{
          const invite_id=randomUUID();
          return {invite_id,approbateur_id,token_hash:tokenHash(invitationToken(invite_id))};
        });
        data(await db.rpc("lbv_programmation_submit",{p_id:program.id,p_expected_updated_at:body.updatedAt||null,p_invites:invites}));
        return res.status(200).json(await sendBatch(db,program.id,"validation",config));
      }
      case "resume-review": {
        const config=mailConfig();
        return res.status(200).json(await sendBatch(db,id(body.programId),"validation",config));
      }
      case "approve":
      case "reopen":
      case "published": {
        const statut=data(await db.rpc("lbv_programmation_transition",{p_id:id(body.programId),p_action:body.action}));
        return res.status(200).json({statut});
      }
      case "save-rights": {
        const subject=clean(body.subject,255),message=clean(body.message,15000);
        if(!subject||!message)fail(400,"Rédigez le sujet et le message.");
        data(await db.rpc("lbv_programmation_rights_template",{p_id:id(body.programId),p_subject:subject,p_message:message}));
        return res.status(200).json({ok:true});
      }
      case "send-rights": {
        const config=mailConfig();
        const programId=id(body.programId);
        data(await db.rpc("lbv_programmation_prepare_rights",{p_id:programId}));
        const program=await loadProgram(db,programId);
        if(program.statut==="annoncee")return res.status(200).json({acceptes:0,echecs:0,incertains:0,ignores:0});
        return res.status(200).json(await sendBatch(db,programId,"ayants_droit",config));
      }
      case "resolve-email": {
        const mail=data(await db.from("programmation_emails").select("*").eq("id",id(body.emailId)).maybeSingle());
        if(!mail||mail.statut!=="incertain"||!mail.attempted_at||Date.now()-Date.parse(mail.attempted_at)<120000)fail(409,"Attendez deux minutes et vérifiez le journal Resend.");
        if(!["accepte","echec"].includes(body.statut))fail(400,"Statut invalide.");
        const result=body.statut==="accepte"?{statut:"accepte",erreur:null,sent_at:new Date().toISOString()}:{statut:"echec",erreur:"Échec confirmé dans le journal Resend."};
        const updated=data(await db.from("programmation_emails").update(result).eq("id",mail.id).eq("statut","incertain").select("id"));
        if(!updated.length)fail(409,"L’envoi a déjà été mis à jour.");
        if(mail.type_envoi==="ayants_droit"){
          const program=await loadProgram(db,mail.programmation_id);
          if(program.revision===mail.revision)await announcedIfComplete(db,program);
        }
        return res.status(200).json({ok:true});
      }
      case "test-email": {
        const config=mailConfig(true);
        if(!user.email)fail(400,"Aucune adresse sur votre compte admin.");
        const subject=clean(body.subject,255), message=clean(body.message,15000);
        if(!subject||!message)fail(400,"Rédigez le mail de test.");
        // Même moteur HTML pour les aperçus, les tests et les envois réels.
        // On n'accepte jamais du HTML fourni par le navigateur, ni un
        // destinataire de test autre que l'adresse du compte admin.
        const type=body.type==="ayants_droit"?"ayants_droit":"validation";
        const program={
          titre:clean(body.program?.titre,160),
          mois:date(body.program?.mois),
          date_diffusion:date(body.program?.date_diffusion),
        };
        const films=Array.isArray(body.films)?body.films.slice(0,100).map(f=>({
          id:clean(f?.id,100),slug:clean(f?.slug,300),titre:clean(f?.titre,300),
          annee:Number.isFinite(f?.annee)?f.annee:clean(f?.annee,20),genre:clean(f?.genre,100),
        })):[];
        const mail=renderMail({
          type,subject,message,program,films,name:clean(body.name,160),
          validationLink:body.type==="validation"?TEST_VALIDATION_LINK:"",
          origin:siteOrigin(),test:true,
        });
        const result=await resend(config,user.email,mail,"test:"+randomUUID());
        if(result.statut!=="accepte")fail(502,result.erreur||"Envoi de test non confirmé.");
        return res.status(200).json({ok:true,email:user.email});
      }
      default:fail(400,"Action inconnue.");
    }
  }catch(error){
    const status=error instanceof HttpError?error.status:500;
    if(status===500)console.error("Programmation : erreur serveur.");
    // Les erreurs de jeton ou de base ne révèlent jamais de détails internes.
    const message=isPublic
      ? status===400?error.message:status===409?"Cette invitation n’est plus disponible pour voter.":"Invitation indisponible. Contactez La Niche Studio."
      : error instanceof HttpError?error.message:"Une erreur est survenue. Actualisez la page avant de réessayer.";
    return res.status(status).json({error:message});
  }
}
