import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { MAIL_DEFAULTS, formatDateFR, renderMail, TEST_VALIDATION_LINK } from "../lib/programmationTemplates";

const inputClass = "w-full min-h-[44px] rounded-lg border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFB800] disabled:opacity-60";
const buttonClass = "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40";
const primaryClass = "inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#FFB800] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#ffca45] disabled:cursor-not-allowed disabled:opacity-40";
const rightsPrimaryClass = "inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#00C49A] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#6BE3C7] disabled:cursor-not-allowed disabled:opacity-40";
const STATUS = {
  brouillon:"Brouillon",en_validation:"En validation",validee:"Validée",annoncee:"Ayants droit informés",publiee:"Publiée",archivee:"Archivée",
};
const MAIL_STATUS = {en_attente:"À envoyer",accepte:"Accepté par Resend",echec:"Échec",incertain:"À vérifier"};
const VARIABLES = ["prenom","nom","mois","titre_programmation","date_diffusion","films"];
const SECTIONS = [
  {id:"selection",label:"Sélection",description:"Films et calendrier"},
  {id:"validation",label:"Curation",description:"Demande de validation"},
  {id:"communication",label:"Ayants droit",description:"Annonce et promotion"},
  {id:"historique",label:"Historique",description:"Suivi des envois"},
];
function SectionHeading({type,title,description,detail}) {
  const rights=type==="communication";
  const validation=type==="validation";
  return <div className={"rounded-2xl border px-5 py-5 sm:px-7 "+(rights?"border-[#00C49A]/35 bg-[#00C49A]/[0.07]":validation?"border-[#FFB800]/35 bg-[#FFB800]/[0.07]":"border-white/10 bg-white/[0.035]")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className={"text-2xl font-bold tracking-[-0.045em] sm:text-3xl "+(rights?"text-[#72E0C3]":validation?"text-[#FFB800]":"text-white")}>{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/65">{description}</p>
      </div>
      {detail&&<span className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70">{detail}</span>}
    </div>
  </div>;
}

function nextMonth() {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth()+1, 1);
  return String(next.getFullYear())+"-"+String(next.getMonth()+1).padStart(2,"0")+"-01";
}
function newFields() {
  const mois=nextMonth();
  return { mois,titre:"Programmation de "+formatDateFR(mois,true),date_diffusion:"",notes:"",...MAIL_DEFAULTS };
}
function fieldsOf(row) {
  const initial=newFields();
  return Object.fromEntries(Object.keys(initial).map(k=>[k,row[k]??""]));
}
function unpack(result) { if(result.error)throw new Error(result.error.message);return result.data; }
function formatTime(date) { return date?new Date(date).toLocaleString("fr-FR"):""; }
async function api(action,body={}) {
  const {data,error}=await supabase.auth.getSession();
  if(error||!data.session?.access_token)throw new Error("Session expirée. Reconnectez-vous.");
  const response=await fetch("/api/programmation",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},
    body:JSON.stringify({action,...body}),cache:"no-store",
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||("Erreur API ("+response.status+"). Vérifiez la configuration Vercel."));
  return result;
}
function Field({label,children}) { return <label className="block text-sm font-medium text-white/75"><span className="mb-2 block">{label}</span>{children}</label>; }
function Card({title,action,children}) {
  return <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold tracking-tight">{title}</h2>{action}</div>{children}
  </section>;
}
function Notice({children,error=false}) { return <p role={error?"alert":"status"} className={"rounded-lg border p-4 text-sm break-words "+(error?"border-red-400/35 bg-red-500/10 text-red-200":"border-[#00C49A]/30 bg-[#00C49A]/10 text-white/90")}>{children}</p>; }
function MailEditor({type,fields,onChange,disabled,preview,onTest,recipientPicker}) {
  const rights=type==="ayants_droit";
  const subjectKey=rights?"sujet_ayants_droit":"sujet_validation";
  const messageKey=rights?"message_ayants_droit":"message_validation";
  const [textMode,setTextMode]=useState(false);
  return <div className="space-y-5">
    <div className="space-y-4">
      <Field label="Objet du mail"><input className={inputClass} value={fields[subjectKey]} maxLength={255} onChange={e=>onChange(subjectKey,e.target.value)} disabled={disabled}/></Field>
      <Field label="Message"><textarea className={inputClass+" min-h-[230px] resize-y"} rows={11} value={fields[messageKey]} maxLength={15000} onChange={e=>onChange(messageKey,e.target.value)} disabled={disabled}/></Field>
      <details className="rounded-lg border border-white/10 p-3 text-xs text-white/55">
        <summary className="cursor-pointer font-semibold text-white/75">Variables de personnalisation</summary>
        <div className="mt-3 flex flex-wrap gap-2">{[...VARIABLES,rights?"liens_films":"lien_validation"].map(key=><code key={key} className="rounded bg-white/10 px-2 py-1">{"{{"+key+"}}"}</code>)}</div>
        <p className="mt-3">Elles seront remplacées automatiquement pour chaque destinataire.</p>
      </details>
    </div>
    <div className="overflow-hidden rounded-xl border border-white/15 bg-[#161616]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
        <h3 className="font-bold">Aperçu du mail</h3>
        <div className="flex flex-wrap items-center gap-2">{recipientPicker}
          <div className="flex rounded-lg border border-white/15 p-1 text-xs">
            <button type="button" aria-pressed={!textMode} onClick={()=>setTextMode(false)} className={"rounded px-3 py-2 "+(!textMode?"bg-white text-black":"text-white/60")}>Email</button>
            <button type="button" aria-pressed={textMode} onClick={()=>setTextMode(true)} className={"rounded px-3 py-2 "+(textMode?"bg-white text-black":"text-white/60")}>Texte</button>
          </div>
        </div>
      </div>
      <div className="border-b border-white/10 bg-black/40 px-4 py-3 text-sm">
        <span className="mr-2 text-white/45">Objet</span><strong className="break-words">{preview.subject||"(sans objet)"}</strong>
      </div>
      {textMode?<div className="max-h-[640px] overflow-auto px-5 py-5 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/80">{preview.text||"Rédigez le message."}</div>:
        <iframe title={rights?"Aperçu du mail aux ayants droit":"Aperçu du mail de validation"} sandbox="" referrerPolicy="no-referrer" srcDoc={preview.html} className="block h-[640px] w-full border-0 bg-[#eae8e3]"/>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4">
        <span className="text-xs text-white/50">Le test est envoyé uniquement à ton adresse admin.</span>
        <button type="button" className={buttonClass} disabled={!preview.subject||!preview.text||!onTest} onClick={()=>onTest(type)}>M’envoyer un test</button>
      </div>
    </div>
  </div>;
}

function Contacts({kind,rows,films,onSave,onToggle,busy,selectedFilmIds=[]}) {
  const rights=kind==="rights";
  const [form,setForm]=useState({id:null,nom:"",email:"",fonction:"",film_id:""});
  const [filter,setFilter]=useState("");
  useEffect(()=>{
    if(rights&&!form.film_id&&selectedFilmIds.length) setForm(current=>({...current,film_id:current.film_id||selectedFilmIds[0]}));
  },[rights,form.film_id,selectedFilmIds]);
  const clear=()=>setForm({id:null,nom:"",email:"",fonction:"",film_id:form.film_id});
  const visible=rights&&filter?rows.filter(r=>r.film_id===filter):rows;
  async function submit(e){
    e.preventDefault();
    const saved=await onSave(kind,form);
    if(saved)clear();
  }
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
    <div className="min-w-0">
      {rights&&<Field label="Filtrer par film"><select className={inputClass+" mb-3"} value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Tous les films</option>{films.map(f=><option key={f.id} value={f.id}>{f.titre}</option>)}
      </select></Field>}
      <div className="max-h-[420px] overflow-y-auto divide-y divide-white/10">
        {!visible.length&&<p className="py-3 text-sm text-white/50">Aucun contact enregistré.</p>}
        {visible.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className={"font-semibold break-words "+(!row.actif?"text-white/45":"")}>{row.nom}{!row.actif&&" (inactif)"}</p>
            <p className="text-xs break-all text-white/55">{row.email}</p>
            {rights&&<p className="text-xs text-white/45">{films.find(f=>f.id===row.film_id)?.titre||"Film"}{row.fonction?" · "+row.fonction:""}</p>}
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={buttonClass+" !min-h-[36px] !px-2.5 !text-xs"} disabled={busy} onClick={()=>setForm({id:row.id,nom:row.nom,email:row.email,fonction:row.fonction||"",film_id:row.film_id||""})}>Modifier</button>
            <button type="button" className={buttonClass+" !min-h-[36px] !px-2.5 !text-xs"} disabled={busy} onClick={()=>onToggle(kind,row)}>{row.actif?"Désactiver":"Réactiver"}</button>
          </div>
        </div>)}
      </div>
    </div>
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-white/10 bg-black/40 p-4">
      <h3 className="font-bold">{form.id?"Modifier le contact":rights?"Nouvel ayant droit":"Nouvel approbateur"}</h3>
      {rights&&<Field label="Film"><select required disabled={busy} value={form.film_id} onChange={e=>setForm(f=>({...f,film_id:e.target.value}))} className={inputClass}>
        <option value="">Choisir un film</option>{films.map(f=><option key={f.id} value={f.id}>{f.titre}</option>)}
      </select></Field>}
      <Field label="Nom"><input required maxLength={160} className={inputClass} value={form.nom} onChange={e=>setForm(f=>({...f,nom:e.target.value}))} disabled={busy}/></Field>
      <Field label="Adresse mail"><input required type="email" maxLength={320} className={inputClass} value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} disabled={busy}/></Field>
      {rights&&<Field label="Fonction (facultatif)"><input maxLength={100} className={inputClass} value={form.fonction} onChange={e=>setForm(f=>({...f,fonction:e.target.value}))} disabled={busy}/></Field>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={rights?rightsPrimaryClass:primaryClass} disabled={busy}>Enregistrer</button>
        {form.id&&<button type="button" className={buttonClass} onClick={clear} disabled={busy}>Annuler</button>}
      </div>
    </form>
  </div>;
}

export default function AdminProgrammation() {
  const navigate=useNavigate();
  const [loading,setLoading]=useState(true);
  const [section,setSection]=useState("selection");
  const [user,setUser]=useState(null);
  const [programmes,setProgrammes]=useState([]);
  const [catalogue,setCatalogue]=useState([]);
  const [approvers,setApprovers]=useState([]);
  const [contacts,setContacts]=useState([]);
  const [program,setProgram]=useState(null);
  const [fields,setFields]=useState(newFields);
  const [selection,setSelection]=useState([]);
  const [snapshot,setSnapshot]=useState(null);
  const [approvals,setApprovals]=useState([]);
  const [emails,setEmails]=useState([]);
  const [chosenApprovers,setChosenApprovers]=useState([]);
  const [filmToAdd,setFilmToAdd]=useState("");
  const [previewContact,setPreviewContact]=useState("");
  const [dirty,setDirty]=useState(false);
  const [rightsDirty,setRightsDirty]=useState(false);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const loadBase=useCallback(async()=>{
    const [p,f,a,c]=await Promise.all([
      supabase.from("programmations").select("*").order("mois",{ascending:false}),
      supabase.from("films").select("id,titre,slug,annee,genre,realisateur_1,realisateur_2,is_published").order("titre"),
      supabase.from("curation_approbateurs").select("*").order("nom"),
      supabase.from("film_ayants_droit").select("*").order("nom"),
    ]);
    const result={programmes:unpack(p)||[],catalogue:unpack(f)||[],approvers:unpack(a)||[],contacts:unpack(c)||[]};
    setProgrammes(result.programmes);setCatalogue(result.catalogue);setApprovers(result.approvers);setContacts(result.contacts);
    return result;
  },[]);
  const loadDetail=useCallback(async(programId)=>{
    const row=unpack(await supabase.from("programmations").select("*").eq("id",programId).single());
    const [f,a,e,r]=await Promise.all([
      supabase.from("programmation_films").select("film_id,position,lien_visionnage,note_interne").eq("programmation_id",programId).order("position"),
      supabase.from("programmation_approbations").select("id,revision,nom_destinataire,email_destinataire,decision,commentaire,responded_at,revoked_at,expire_at").eq("programmation_id",programId).order("revision",{ascending:false}).order("nom_destinataire"),
      supabase.from("programmation_emails").select("id,revision,type_envoi,email_destinataire,nom_destinataire,sujet,film_ids,statut,provider_id,erreur,sent_at,attempted_at").eq("programmation_id",programId).order("created_at",{ascending:false}),
      row.revision>0?supabase.from("programmation_revisions").select("snapshot").eq("programmation_id",programId).eq("revision",row.revision).maybeSingle():Promise.resolve({data:null,error:null}),
    ]);
    const nextSelection=unpack(f)||[], nextApprovals=unpack(a)||[], nextEmails=unpack(e)||[], nextSnapshot=unpack(r)?.snapshot||null;
    setProgram(row);setFields(fieldsOf(row));setSelection(nextSelection);setApprovals(nextApprovals);setEmails(nextEmails);setSnapshot(nextSnapshot);
    setDirty(false);setRightsDirty(false);setFilmToAdd("");setPreviewContact("");
    return row;
  },[]);
  useEffect(()=>{
    let cancelled=false;
    (async()=>{
      try{
        const {data,error}=await supabase.auth.getUser();
        if(cancelled)return;
        if(error||!data.user||data.user.is_anonymous){navigate("/login");return;}
        const profile=unpack(await supabase.from("profiles").select("role").eq("id",data.user.id).maybeSingle());
        if(cancelled)return;
        if(profile?.role!=="admin"){navigate("/login");return;}
        setUser(data.user);
        const result=await loadBase();
        if(cancelled)return;
        const preferred=result.programmes.find(p=>p.mois===nextMonth())||result.programmes[0];
        if(preferred){
          const row=await loadDetail(preferred.id);
          setSection(row.statut==="en_validation"?"validation":["validee","annoncee","publiee"].includes(row.statut)?"communication":"selection");
        }
      }catch(e){if(!cancelled)setError(e.message);}
      finally{if(!cancelled)setLoading(false);}
    })();
    return()=>{cancelled=true;};
  },[navigate,loadBase,loadDetail]);

  // Avertissement si l'on quitte un brouillon non enregistré.
  useEffect(()=>{
    if(!dirty&&!rightsDirty)return;
    const warn=e=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",warn);
    return()=>window.removeEventListener("beforeunload",warn);
  },[dirty,rightsDirty]);

  const status=program?.statut||"brouillon";
  const isDraft=status==="brouillon";
  const currentRevision=program?.revision||0;
  const currentApprovals=useMemo(()=>approvals.filter(a=>a.revision===currentRevision),[approvals,currentRevision]);
  const currentEmails=useMemo(()=>emails.filter(e=>e.revision===currentRevision),[emails,currentRevision]);
  const reviewMails=currentEmails.filter(e=>e.type_envoi==="validation");
  const rightsMails=currentEmails.filter(e=>e.type_envoi==="ayants_droit");
  const allApproved=currentApprovals.length>0&&currentApprovals.every(a=>a.decision==="approuvee"&&!a.revoked_at);
  const rightsEditable=status==="validee"&&!rightsMails.length;
  const selectedIds=useMemo(()=>selection.map(f=>f.film_id),[selection]);
  const activeApprovers=approvers.filter(a=>a.actif);
  const selectedApprovers=activeApprovers.filter(a=>chosenApprovers.includes(a.id));
  const selectedFilms=useMemo(()=>{
    if(!isDraft&&snapshot?.films)return snapshot.films;
    return selection.map(s=>catalogue.find(f=>f.id===s.film_id)).filter(Boolean);
  },[catalogue,selection,isDraft,snapshot]);
  const selectedFilmIds=useMemo(()=>selectedFilms.map(f=>f.id),[selectedFilms]);
  const rightsRecipients=useMemo(()=>{
    if(rightsMails.length)return rightsMails.map(m=>({nom:m.nom_destinataire,email:m.email_destinataire,filmIds:m.film_ids||[]}));
    const grouped=new Map();
    contacts.filter(c=>c.actif&&selectedFilmIds.includes(c.film_id)).forEach(c=>{
      const key=c.email.toLowerCase();
      if(!grouped.has(key))grouped.set(key,{nom:c.nom,email:key,filmIds:[]});
      grouped.get(key).filmIds.push(c.film_id);
    });
    return [...grouped.values()];
  },[contacts,selectedFilmIds,rightsMails]);
  const missingContacts=selectedFilms.filter(f=>!contacts.some(c=>c.actif&&c.film_id===f.id));
  const missingPreviews=isDraft?selection.filter(s=>{
    const f=catalogue.find(x=>x.id===s.film_id);
    return !f?.is_published&&!s.lien_visionnage?.trim();
  }):[];
  const reviewPreview=renderMail({
    type:"validation",subject:fields.sujet_validation,message:fields.message_validation,program:fields,
    films:selectedFilms,name:selectedApprovers[0]?.nom||currentApprovals[0]?.nom_destinataire||"Prénom",
    validationLink:TEST_VALIDATION_LINK,
  });
  const previewRecipient=rightsRecipients.find(r=>r.email===previewContact)||rightsRecipients[0];
  const rightsPreview=renderMail({
    type:"ayants_droit",subject:fields.sujet_ayants_droit,message:fields.message_ayants_droit,program:fields,
    films:previewRecipient?selectedFilms.filter(f=>previewRecipient.filmIds.includes(f.id)):selectedFilms,
    name:previewRecipient?.nom||"Prénom",origin:"https://www.labaievitree.com",
  });
  const anyUncertain=currentEmails.some(m=>m.statut==="incertain");
  const pendingReview=reviewMails.some(m=>["en_attente","echec"].includes(m.statut));
  const pendingRights=rightsMails.some(m=>["en_attente","echec"].includes(m.statut));

  function changeField(key,value) {
    setFields(f=>({...f,[key]:value}));
    if(isDraft)setDirty(true);else setRightsDirty(true);
  }
  function changeSelection(next) { setSelection(next);setDirty(true); }
  function confirmDiscard() { return (!dirty&&!rightsDirty)||window.confirm("Abandonner les modifications non enregistrées ?"); }
  function reset() {
    setProgram(null);setFields(newFields());setSelection([]);setSnapshot(null);setApprovals([]);setEmails([]);
    setChosenApprovers([]);setFilmToAdd("");setPreviewContact("");setDirty(false);setRightsDirty(false);
  }
  async function chooseProgram(value) {
    if(busy||!confirmDiscard())return;
    setNotice("");setError("");setChosenApprovers([]);
    if(!value){reset();setSection("selection");return;}
    setBusy("Chargement…");
    try{
      const row=await loadDetail(value);
      setSection(row.statut==="en_validation"?"validation":["validee","annoncee","publiee"].includes(row.statut)?"communication":"selection");
    }catch(e){setError(e.message);}finally{setBusy("");}
  }
  function moveFilm(index,direction) {
    const next=[...selection], target=index+direction;
    if(target<0||target>=next.length)return;
    [next[index],next[target]]=[next[target],next[index]];changeSelection(next);
  }
  async function run(label,fn,refreshId=null,refreshOnError=false) {
    if(busy)return false;
    setBusy(label);setError("");setNotice("");
    try{
      const result=await fn();
      if(refreshId){await loadBase();await loadDetail(refreshId);}
      return result??true;
    }catch(e){
      setError(e.message);
      if(refreshId&&refreshOnError){try{await loadBase();await loadDetail(refreshId);}catch{/* message original */}}
      return false;
    }finally{setBusy("");}
  }
  async function saveDraft() {
    await run("Enregistrement…",async()=>{
      const result=await api("save",{programId:program?.id||null,updatedAt:program?.updated_at||null,fields,films:selection});
      await loadBase();await loadDetail(result.id);setNotice("Brouillon enregistré.");
    });
  }
  function summarize(result) {
    return (result.acceptes||0)+" mail(s) accepté(s), "+(result.echecs||0)+" échec(s), "+(result.incertains||0)+" à vérifier. Les envois sont traités par lots de six.";
  }
  async function submitReview() {
    if(!program||dirty||!selectedApprovers.length)return;
    if(!window.confirm("Soumettre cette version et envoyer les invitations à "+selectedApprovers.length+" approbateur(s) ?\n"+selectedApprovers.map(a=>a.nom+" — "+a.email).join("\n")))return;
    const result=await run("Soumission…",()=>api("submit",{programId:program.id,updatedAt:program.updated_at,approverIds:selectedApprovers.map(a=>a.id)}),program.id,true);
    if(result)setNotice(summarize(result));
  }
  async function action(name,confirmation,label) {
    if(!program||!window.confirm(confirmation))return;
    const result=await run(label,()=>api(name,{programId:program.id}),program.id,true);
    if(result){
      setNotice(name==="resume-review"||name==="send-rights"?summarize(result):"Programmation mise à jour.");
      if(name==="approve")setSection("communication");
    }
  }
  async function saveRights() {
    if(!program||!rightsEditable)return;
    const result=await run("Enregistrement…",()=>api("save-rights",{programId:program.id,subject:fields.sujet_ayants_droit,message:fields.message_ayants_droit}),program.id);
    if(result)setNotice("Mail aux ayants droit enregistré.");
  }
  async function testEmail(type) {
    if(!window.confirm("Envoyer cet aperçu uniquement à "+user.email+" ? Il ne contiendra pas de lien de vote actif."))return;
    const rights=type==="ayants_droit";
    const result=await run("Envoi du test…",()=>api("test-email",{
      type,subject:fields[rights?"sujet_ayants_droit":"sujet_validation"],
      message:fields[rights?"message_ayants_droit":"message_validation"],
      program:{titre:fields.titre,mois:fields.mois,date_diffusion:fields.date_diffusion},
      name:rights?(previewRecipient?.nom||"Prénom"):(selectedApprovers[0]?.nom||currentApprovals[0]?.nom_destinataire||"Prénom"),
      films:(rights&&previewRecipient?selectedFilms.filter(f=>previewRecipient.filmIds.includes(f.id)):selectedFilms)
        .map(({id,slug,titre,annee,genre})=>({id,slug,titre,annee,genre})),
    }));
    if(result)setNotice("Mail de test accepté pour "+result.email+". Vérifiez votre boîte mail.");
  }
  async function saveContact(kind,form) {
    const table=kind==="rights"?"film_ayants_droit":"curation_approbateurs";
    return Boolean(await run("Enregistrement…",async()=>{
      const values={nom:form.nom.trim(),email:form.email.trim().toLowerCase()};
      if(!values.nom||!values.email)throw new Error("Indiquez le nom et l’adresse mail.");
      if(kind==="rights"){values.film_id=form.film_id;values.fonction=form.fonction.trim()||null;}
      if(form.id)unpack(await supabase.from(table).update(values).eq("id",form.id));
      else unpack(await supabase.from(table).insert(values));
      await loadBase();setNotice("Contact enregistré.");
      return true;
    }));
  }
  async function toggleContact(kind,row) {
    const table=kind==="rights"?"film_ayants_droit":"curation_approbateurs";
    await run("Mise à jour…",async()=>{
      unpack(await supabase.from(table).update({actif:!row.actif}).eq("id",row.id));
      if(row.actif&&kind!=="rights")setChosenApprovers(current=>current.filter(id=>id!==row.id));
      await loadBase();
    });
  }
  async function resolveEmail(mail,statut) {
    const descriptor=statut==="accepte"?"que cet email a bien été accepté par Resend":"que le prestataire n’a jamais accepté cet envoi";
    if(!window.confirm("Après vérification dans le journal Resend, confirmez "+descriptor+".\n\n"+mail.email_destinataire))return;
    const result=await run("Mise à jour du journal…",()=>api("resolve-email",{emailId:mail.id,statut}),program.id,true);
    if(result)setNotice("Journal mis à jour.");
  }
  async function refresh() {
    if(!confirmDiscard())return;
    await run("Actualisation…",async()=>{await loadBase();if(program)await loadDetail(program.id);});
  }

  if(loading)return <main className="p-8 text-white/60" role="status">Chargement de la programmation…</main>;
  if(!user)return <main className="min-h-[50vh] p-8 text-white"><Notice error>{error||"Connectez-vous à l’administration."}</Notice><Link to="/login" className="mt-4 inline-block underline">Connexion</Link></main>;

  return <main className="min-h-screen bg-black px-4 pb-20 pt-10 text-white sm:px-8" style={{fontFamily:'"Space Grotesk",sans-serif'}}>
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-6">
        <div><Link to="/admin" className="text-sm text-white/55 hover:text-white">← Administration</Link>
          <h1 className="mt-4 text-[clamp(2rem,4vw,4rem)] font-bold leading-none tracking-[-0.06em]">Programmation</h1></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!!busy} className={buttonClass} onClick={refresh}>Actualiser</button>
          <button type="button" disabled={!!busy} className={primaryClass} onClick={()=>chooseProgram("")}>+ Nouvelle programmation</button>
        </div>
      </header>
      {(error||notice||busy)&&<div className="mb-5 space-y-2" aria-live="polite">
        {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}{busy&&<p role="status" className="text-sm text-white/65">{busy}</p>}
      </div>}
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <h2 className="mb-3 text-sm font-bold">Programmations mensuelles</h2>
          {!programmes.length&&<p className="text-sm text-white/50">Aucune programmation enregistrée.</p>}
          <div className="space-y-1">
            {programmes.map(p=><button type="button" key={p.id} disabled={!!busy} onClick={()=>chooseProgram(p.id)} className={"w-full rounded-lg border p-3 text-left transition "+(program?.id===p.id?"border-[#FFB800] bg-[#FFB800]/10":"border-transparent hover:bg-white/5")}>
              <span className="block text-sm font-bold">{formatDateFR(p.mois,true)}</span>
              <span className="mt-1 block text-xs text-white/55">{STATUS[p.statut]||p.statut}</span>
            </button>)}
          </div>
        </aside>
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-white/50">{program?"Programmation mensuelle":"Nouveau brouillon"}</p>
              <h2 className="mt-1 break-words text-2xl font-bold tracking-tight">{fields.titre||formatDateFR(fields.mois,true)}</h2>
            </div>
            <span className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-white/80">{STATUS[status]}{!isDraft&&currentRevision?" · V"+currentRevision:""}</span>
          </div>
          <nav aria-label="Sections de programmation" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SECTIONS.map(item=>{
              const active=section===item.id;
              const rights=item.id==="communication";
              const curation=item.id==="validation";
              return <button key={item.id} type="button" aria-current={active?"page":undefined} onClick={()=>setSection(item.id)}
                className={"min-h-[65px] rounded-xl border px-3 py-3 text-left transition "+(active?(rights?"border-[#00C49A] bg-[#00C49A]/10":curation?"border-[#FFB800] bg-[#FFB800]/10":"border-white/65 bg-white/10"):"border-white/10 bg-white/[0.025] hover:bg-white/10")}>
                <span className={"block text-sm font-bold "+(active&&rights?"text-[#72E0C3]":active&&curation?"text-[#FFB800]":"text-white")}>{item.label}</span>
                <span className="mt-1 block text-[11px] leading-snug text-white/55">{item.description}</span>
              </button>;
            })}
          </nav>
          <div hidden={section!=="selection"} className={section==="selection"?"space-y-6":"hidden"}>
          <Card title="Calendrier et présentation">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Mois"><input type="month" className={inputClass} disabled={!isDraft||!!busy} value={fields.mois.slice(0,7)} onChange={e=>{
                const mois=e.target.value?e.target.value+"-01":"";
                setFields(f=>({...f,mois,titre:mois?"Programmation de "+formatDateFR(mois,true):f.titre}));setDirty(true);
              }}/></Field>
              <Field label="Date de diffusion"><input type="date" className={inputClass} disabled={!isDraft||!!busy} value={fields.date_diffusion||""} onChange={e=>changeField("date_diffusion",e.target.value)}/></Field>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="Titre"><input className={inputClass} value={fields.titre} maxLength={160} disabled={!isDraft||!!busy} onChange={e=>changeField("titre",e.target.value)}/></Field>
              <Field label="Présentation destinée aux approbateurs"><textarea className={inputClass} rows={3} value={fields.notes} maxLength={6000} disabled={!isDraft||!!busy} onChange={e=>changeField("notes",e.target.value)}/></Field>
            </div>
          </Card>

          <Card title="Sélection des films" action={isDraft&&<Link to="/admin/films/new" className="text-sm text-[#FFB800] underline underline-offset-4">Créer une fiche film ↗</Link>}>
            {isDraft&&<div className="mb-5 flex flex-col gap-2 sm:flex-row">
              <select aria-label="Film à ajouter" className={inputClass} value={filmToAdd} disabled={!!busy} onChange={e=>setFilmToAdd(e.target.value)}>
                <option value="">Choisir un film du catalogue ou un brouillon</option>
                {catalogue.filter(f=>!selectedIds.includes(f.id)).map(f=><option value={f.id} key={f.id}>{f.titre}{f.is_published?"":" (brouillon)"}</option>)}
              </select>
              <button type="button" className={primaryClass+" shrink-0"} disabled={!filmToAdd||!!busy} onClick={()=>{changeSelection([...selection,{film_id:filmToAdd,lien_visionnage:"",note_interne:""}]);setFilmToAdd("");}}>Ajouter</button>
            </div>}
            {!selectedFilms.length&&<p className="text-sm text-white/50">Ajoute les films pressentis. Les fiches peuvent rester non publiées jusqu’au jour du lancement.</p>}
            {isDraft?selection.map((s,i)=>{
              const f=catalogue.find(f=>f.id===s.film_id);
              return <article key={s.film_id} className="border-t border-white/10 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0"><h3 className="font-bold">{f?.titre||"Film indisponible"}</h3><p className="mt-1 text-xs text-white/55">{[f?.annee,f?.genre,f?.is_published?"Publié":"Brouillon"].filter(Boolean).join(" · ")}</p></div>
                  <div className="flex gap-1">
                    <button className={buttonClass+" !min-h-[36px] !px-3"} disabled={!!busy||i===0} aria-label="Remonter le film" onClick={()=>moveFilm(i,-1)}>↑</button>
                    <button className={buttonClass+" !min-h-[36px] !px-3"} disabled={!!busy||i===selection.length-1} aria-label="Descendre le film" onClick={()=>moveFilm(i,1)}>↓</button>
                    <button className={buttonClass+" !min-h-[36px] !px-3"} disabled={!!busy} aria-label={"Retirer "+(f?.titre||"le film")} onClick={()=>changeSelection(selection.filter(x=>x.film_id!==s.film_id))}>×</button>
                  </div>
                </div>
                <div className="mt-3"><Field label={"Lien de visionnage privé"+(f?.is_published?" (facultatif)":" (requis avant validation)")}>
                  <input type="url" maxLength={2000} placeholder="https://vimeo.com/…" className={inputClass} disabled={!!busy} value={s.lien_visionnage||""} onChange={e=>changeSelection(selection.map(x=>x.film_id===s.film_id?{...x,lien_visionnage:e.target.value}:x))}/>
                </Field></div>
              </article>;
            }):selectedFilms.map((f)=><article key={f.id} className="border-t border-white/10 py-3"><h3 className="font-bold">{f.titre}</h3><p className="text-xs text-white/55">{[f.annee,f.genre].filter(Boolean).join(" · ")}</p></article>)}
          </Card>

          {isDraft&&<button type="button" className={primaryClass} onClick={()=>setSection("validation")}>Préparer la validation →</button>}
          </div>
          <div hidden={section!=="validation"} className={section==="validation"?"space-y-6":"hidden"}>
          <SectionHeading type="validation" title="Validation par la curation" description="Prépare la demande d’avis adressée au comité. Chaque approbateur reçoit un lien personnel vers la sélection." detail={status==="en_validation"?currentApprovals.filter(a=>a.decision==="approuvee").length+" / "+currentApprovals.length+" approuvée(s)":isDraft?"Avant diffusion":status==="archivee"?"Archivée":"Version validée"}/>
          <Card title="Comité de programmation">
            <Contacts kind="approvers" rows={approvers} films={catalogue} onSave={saveContact} onToggle={toggleContact} busy={!!busy}/>
            {isDraft&&<div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="mb-3 font-bold">Inviter pour cette sélection</h3>
              {!activeApprovers.length&&<p className="text-sm text-white/50">Enregistre les membres de la curation ci-dessus.</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                {activeApprovers.map(a=><label key={a.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 p-3">
                  <input type="checkbox" className="accent-[#FFB800]" checked={chosenApprovers.includes(a.id)} disabled={!!busy} onChange={e=>setChosenApprovers(current=>e.target.checked?[...current,a.id]:current.filter(id=>id!==a.id))}/>
                  <span className="min-w-0"><span className="block text-sm font-medium">{a.nom}</span><span className="block break-all text-xs text-white/50">{a.email}</span></span>
                </label>)}
              </div>
            </div>}
          </Card>

          <Card title="Mail aux approbateurs">
            <MailEditor type="validation" fields={fields} onChange={changeField} disabled={!isDraft||!!busy} preview={reviewPreview} onTest={busy?null:testEmail}/>
            {isDraft&&<div className="mt-6 space-y-3 border-t border-white/10 pt-5">
              {missingPreviews.length>0&&<p className="text-sm text-[#FFB800]">Il manque un lien de visionnage pour {missingPreviews.length} film(s) non publié(s).</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={buttonClass} disabled={!!busy} onClick={saveDraft}>{dirty||!program?"Enregistrer le brouillon":"Enregistrer"}</button>
                <button type="button" className={primaryClass} disabled={!!busy||!program||dirty||!selectedApprovers.length||!selectedFilms.length||!fields.date_diffusion||missingPreviews.length>0||!fields.sujet_validation.trim()||!fields.message_validation.trim()} onClick={submitReview}>Soumettre aux {selectedApprovers.length||""} approbateurs</button>
              </div>
              {dirty&&<p className="text-xs text-white/55">Enregistre les modifications avant d’envoyer.</p>}
              <p className="text-xs text-white/45">Chaque approbateur reçoit un mail individuel et un lien personnel valable 21 jours.</p>
            </div>}
            {!isDraft&&<div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="mb-3 font-bold">Réponses · version {currentRevision}</h3>
              {currentApprovals.map(a=><div key={a.id} className="border-b border-white/10 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{a.nom_destinataire}</p><p className={"text-xs font-bold "+(a.decision==="approuvee"?"text-[#00C49A]":a.decision==="modifications_demandees"?"text-[#FFB800]":"text-white/55")}>{a.decision==="approuvee"?"Approuvée":a.decision==="modifications_demandees"?"Modifications demandées":a.revoked_at?"Invitation révoquée":"En attente"}</p></div>
                <p className="mt-1 break-all text-xs text-white/45">{a.email_destinataire}{a.responded_at?" · "+formatTime(a.responded_at):""}</p>
                {a.commentaire&&<p className="mt-2 whitespace-pre-wrap break-words rounded border border-white/10 bg-black/30 p-3 text-sm text-white/75">{a.commentaire}</p>}
              </div>)}
              {status==="en_validation"&&<div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {pendingReview&&<button className={buttonClass} disabled={!!busy} onClick={()=>action("resume-review","Envoyer ou reprendre uniquement les invitations en attente ou en échec ?","Envoi des invitations…")}>Reprendre les envois</button>}
                  <button className={primaryClass} disabled={!!busy||!allApproved} onClick={()=>action("approve","Confirmer définitivement cette version approuvée ?","Validation…")}>Valider la programmation</button>
                  <button className={buttonClass} disabled={!!busy||anyUncertain} onClick={()=>action("reopen","Rouvrir le brouillon ? Les liens de cette version seront révoqués.","Réouverture…")}>Rouvrir en brouillon</button>
                </div>
                {!allApproved&&<p className="text-xs text-white/55">Toutes les personnes invitées doivent approuver la version avant sa validation définitive.</p>}
              </div>}
              {status==="validee"&&!rightsMails.length&&<button className={buttonClass+" mt-4"} disabled={!!busy||anyUncertain} onClick={()=>action("reopen","Rouvrir le brouillon ? Une nouvelle validation sera nécessaire.","Réouverture…")}>Rouvrir en brouillon</button>}
            </div>}
          </Card>

          </div>
          <div hidden={section!=="communication"} className={section==="communication"?"space-y-6":"hidden"}>
          <SectionHeading type="communication" title="Communication aux ayants droit" description="Préviens les équipes des films de la date de diffusion et donne-leur les liens à relayer. Chaque destinataire reçoit uniquement les films qui le concernent." detail={status==="validee"?"Programmation validée":status==="annoncee"||status==="publiee"?"Ayants droit informés":status==="archivee"?"Archivée":"Envoi verrouillé avant validation"}/>
          <Card title="Contacts des films">
            <Contacts kind="rights" rows={contacts} films={catalogue} selectedFilmIds={selectedFilmIds} onSave={saveContact} onToggle={toggleContact} busy={!!busy}/>
            {missingContacts.length>0&&<p className="mt-4 rounded-lg border border-[#FFB800]/30 bg-[#FFB800]/5 p-3 text-sm text-[#FFB800]">Contact manquant : {missingContacts.map(f=>f.titre).join(", ")}.</p>}
            <p className="mt-4 text-xs leading-relaxed text-white/50">Les coordonnées restent privées. Un ayant droit associé à plusieurs films reçoit un seul mail réunissant les liens de ses films.</p>
          </Card>

          <Card title="Mail aux ayants droit">
            <MailEditor type="ayants_droit" fields={fields} onChange={changeField} disabled={(!isDraft&&!rightsEditable)||!!busy} preview={rightsPreview} onTest={busy?null:testEmail}
              recipientPicker={rightsRecipients.length>0?<select aria-label="Destinataire de l’aperçu" className="max-w-full rounded border border-white/15 bg-black p-2 text-xs" value={previewRecipient?.email||""} onChange={e=>setPreviewContact(e.target.value)}>
                {rightsRecipients.map(r=><option key={r.email} value={r.email}>{r.nom} — {r.filmIds.length} film(s)</option>)}
              </select>:null}/>
            <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
              {isDraft&&<p className="text-sm text-white/55">Ce message est enregistré avec le brouillon. L’envoi sera disponible après validation.</p>}
              {status==="en_validation"&&<p className="text-sm text-white/55">Disponible après validation définitive.</p>}
              {!!rightsRecipients.length&&<p className="text-sm text-white/65">{rightsRecipients.length} destinataire(s) individuel(s).</p>}
              {status==="validee"&&<div className="flex flex-wrap gap-2">
                {rightsEditable&&<button className={buttonClass} disabled={!!busy||!rightsDirty} onClick={saveRights}>Enregistrer le message</button>}
                <button className={rightsPrimaryClass} disabled={!!busy||rightsDirty||(!rightsMails.length&&(!rightsRecipients.length||missingContacts.length>0||!fields.sujet_ayants_droit.trim()||!fields.message_ayants_droit.trim()))||(rightsMails.length>0&&!pendingRights)}
                  onClick={()=>action("send-rights",rightsMails.length?"Reprendre uniquement les envois en attente ou en échec ?":"Envoyer le mail de communication aux "+rightsRecipients.length+" ayants droit ?\n"+rightsRecipients.map(r=>r.email).join("\n"),"Envoi aux ayants droit…")}>{rightsMails.length?"Reprendre les envois":"Envoyer aux ayants droit"}</button>
              </div>}
              {rightsDirty&&<p className="text-xs text-white/55">Enregistre le message avant de l’envoyer.</p>}
              {status==="annoncee"&&<button className={rightsPrimaryClass} disabled={!!busy} onClick={()=>action("published","Marquer la programmation comme publiée ? Assurez-vous que les films ont été publiés depuis leurs fiches.","Mise à jour…")}>Marquer comme publiée</button>}
              {status==="annoncee"&&<p className="text-xs text-white/55">Ce bouton ne publie pas les films : ils restent gérés par l’administration existante.</p>}
            </div>
          </Card>

          </div>
          <div hidden={section!=="historique"} className={section==="historique"?"space-y-6":"hidden"}>
          {!emails.length&&<Card title="Historique des envois"><p className="text-sm text-white/55">Aucun envoi aux destinataires réels pour cette programmation.</p></Card>}
          {program&&emails.length>0&&<Card title="Historique des envois" action={<a href="https://resend.com/emails" target="_blank" rel="noopener noreferrer" className="text-sm text-white/55 underline">Ouvrir Resend ↗</a>}>
            {anyUncertain&&<p className="mb-4 text-sm text-[#FFB800]">Pour éviter un doublon, un envoi incertain n’est jamais renvoyé automatiquement. Vérifie le journal Resend, puis indique le résultat ici.</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-white/20 text-xs text-white/45"><tr><th className="py-2">Destinataire</th><th>Type</th><th>État</th><th>Version</th></tr></thead>
                <tbody className="divide-y divide-white/10">
                  {emails.map(m=><tr key={m.id}>
                    <td className="py-3 pr-3"><p className="font-medium">{m.nom_destinataire||"Contact"}</p><p className="break-all text-xs text-white/55">{m.email_destinataire}</p></td>
                    <td className="pr-3">{m.type_envoi==="validation"?"Validation":"Ayants droit"}</td>
                    <td className="pr-3"><p className={m.statut==="accepte"?"text-[#00C49A]":m.statut==="incertain"||m.statut==="echec"?"text-[#FFB800]":"text-white/60"}>{MAIL_STATUS[m.statut]}</p>
                      {(m.erreur||m.sent_at)&&<p className="mt-1 text-xs text-white/45">{m.erreur||formatTime(m.sent_at)}</p>}
                      {m.statut==="incertain"&&<div className="mt-2 flex flex-wrap gap-2">
                        <button className={buttonClass+" !min-h-[32px] !px-2 !text-xs"} disabled={!!busy} onClick={()=>resolveEmail(m,"accepte")}>Accepté</button>
                        <button className={buttonClass+" !min-h-[32px] !px-2 !text-xs"} disabled={!!busy} onClick={()=>resolveEmail(m,"echec")}>Échec confirmé</button>
                      </div>}
                    </td><td>V{m.revision}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          </Card>}
          {approvals.some(a=>a.revision!==currentRevision)&&<Card title="Anciennes validations">
            {approvals.filter(a=>a.revision!==currentRevision).map(a=><div className="border-b border-white/10 py-3 text-sm" key={a.id}>
              <p>V{a.revision} · {a.nom_destinataire} · {a.decision==="approuvee"?"Approuvée":a.decision==="modifications_demandees"?"Modifications demandées":"Sans réponse"}</p>
              {a.commentaire&&<p className="mt-1 whitespace-pre-wrap text-xs text-white/55">{a.commentaire}</p>}
            </div>)}
          </Card>}
          </div>
        </div>
      </div>
    </div>
    {isDraft&&<div className="sticky bottom-4 z-20 mx-auto mt-8 flex max-w-7xl justify-end pointer-events-none">
      <button className={primaryClass+" pointer-events-auto shadow-xl"} disabled={!!busy} onClick={saveDraft}>{busy?"En cours…":"Enregistrer le brouillon"}</button>
    </div>}
  </main>;
}
