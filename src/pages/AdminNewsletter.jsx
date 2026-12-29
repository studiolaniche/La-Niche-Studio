import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { newsletterApi } from "../lib/newsletterApi";
import { BLOCK_TYPES, FILM_LAYOUTS, newBlock, legacyBlocks, collectFilmIds, normalizeBlocks } from "../lib/newsletterBlocks.js";
import { renderNewsletter } from "../lib/newsletterTemplates.js";

const call=(action,body={})=>newsletterApi(action,body,true);
const fresh=()=>({id:null,titre:"",sujet:"",introduction:"",blocks:[],film_ids:[],programmation_id:null,statut:"brouillon",updated_at:null});
const field="w-full min-w-0 rounded-md border border-white/15 bg-[#111] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]";
const btn="rounded-md border border-white/20 px-3 py-2 text-sm font-semibold transition-colors hover:border-white/60 disabled:cursor-not-allowed disabled:opacity-40";
const primary="rounded-md bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-black transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";
const panel="rounded-xl border border-white/15 bg-[#0b0b0b] p-4 md:p-6";
const stamp=s=>s?new Date(s).toLocaleString("fr-FR"):"—";
const status=c=>c.provider_status==="scheduled"?"Planifiée dans Resend":c.provider_status==="canceled"||c.provider_status==="cancelled"?"Annulée dans Resend":({brouillon:"Brouillon",en_cours:"Envoi en cours / à vérifier",accepte:"Accepté par Resend",incertain:"À vérifier dans Resend"}[c.statut]||c.statut);
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"heure locale";
const labelClass="block space-y-1.5 text-xs font-medium text-white/75";
const asDraft=c=>({...fresh(),...c,blocks:legacyBlocks(c),introduction:c.introduction||""});
function TextField({label,value,onChange,placeholder,maxLength=160,multiline=false}) {
  const props={className:field,value:value||"",onChange:e=>onChange(e.target.value),maxLength,placeholder};
  return <label className={labelClass}><span>{label}</span>{multiline?<textarea {...props} rows={4}/>:<input {...props}/>}</label>;
}
function FilmsEditor({block,films,programs,onChange,onImport,busy}) {
  const [query,setQuery]=useState("");
  const [program,setProgram]=useState("");
  const [chosen,setChosen]=useState("");
  const ids=block.film_ids||[];
  const featured=block.type==="featured";
  const list=films.filter(f=>!ids.includes(f.id)&&f.titre?.toLowerCase().includes(query.toLowerCase()));
  function move(i,d){const other=i+d;if(other<0||other>=ids.length)return;const next=[...ids];[next[i],next[other]]=[next[other],next[i]];onChange({film_ids:next});}
  return <div className="space-y-3 border-t border-white/10 pt-4">
    {!featured&&<label className={labelClass}>Disposition<select className={field} value={block.layout} onChange={e=>onChange({layout:e.target.value})}>{Object.entries(FILM_LAYOUTS).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={block.show_synopsis!==false} onChange={e=>onChange({show_synopsis:e.target.checked})} className="accent-[#FFB800]"/>Afficher les synopsis</label>
    <TextField label="Bouton des films" value={block.film_button} onChange={v=>onChange({film_button:v})} maxLength={100}/>
    {ids.map((id,i)=>{const f=films.find(x=>x.id===id);return <div key={id} className="flex items-center gap-2 rounded-md border border-white/10 px-2 py-2 text-sm"><span className="min-w-0 flex-1 break-words">{f?.titre||"Film introuvable"}{(!f?.is_published||!f?.slug)&&<span className="block text-xs text-[#FFB800]">Non publié / lien absent</span>}</span><button type="button" className={btn} aria-label="Monter le film" disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button type="button" className={btn} aria-label="Descendre le film" disabled={i===ids.length-1} onClick={()=>move(i,1)}>↓</button><button type="button" className={btn} aria-label="Retirer le film" onClick={()=>onChange({film_ids:ids.filter(x=>x!==id)})}>×</button></div>;})}
    <TextField label="Rechercher dans le catalogue" value={query} onChange={setQuery} maxLength={200}/>
    <div className="flex gap-2">
      <select aria-label="Film à ajouter" className={field} value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Choisir un film…</option>{list.map(f=><option key={f.id} value={f.id}>{f.titre}{f.is_published?"":" (brouillon)"}</option>)}</select>
      <button type="button" className={btn} disabled={!chosen||!list.some(f=>f.id===chosen)||(!featured&&ids.length>=25)} onClick={()=>{onChange({film_ids:featured?[chosen]:[...ids,chosen]});setChosen("");}}>{featured?"Choisir":"Ajouter"}</button>
    </div>
    {!featured&&<div className="flex gap-2"><select aria-label="Importer une programmation" className={field} value={program} onChange={e=>setProgram(e.target.value)}><option value="">Importer une programmation…</option>{programs.map(p=><option value={p.id} key={p.id}>{p.titre} · {p.statut}</option>)}</select><button type="button" className={btn} disabled={!program||busy} onClick={()=>onImport(program)}>Importer</button></div>}
  </div>;
}
function BlockEditor({block,index,count,films,programs,onChange,onMove,onRemove,onImport,busy}) {
  const [expanded,setExpanded]=useState(true);
  const isFilm=["featured","films"].includes(block.type);
  return <article className="rounded-lg border border-white/15 bg-black">
    <div className="flex items-center gap-2 p-3">
      <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><span className="block text-sm font-bold">{BLOCK_TYPES[block.type]||block.type}</span>{block.title&&<span className="mt-1 block truncate text-xs text-white/55">{block.title}</span>}</button>
      <button type="button" aria-label="Monter le bloc" className={btn} disabled={index===0} onClick={()=>onMove(-1)}>↑</button>
      <button type="button" aria-label="Descendre le bloc" className={btn} disabled={index===count-1} onClick={()=>onMove(1)}>↓</button>
      <button type="button" aria-label={expanded?"Replier":"Déplier"} className={btn} onClick={()=>setExpanded(v=>!v)}>{expanded?"−":"+"}</button>
      <button type="button" aria-label="Supprimer le bloc" className={btn} onClick={onRemove}>×</button>
    </div>
    {expanded&&<div className="space-y-3 border-t border-white/10 p-3 md:p-4">
      <TextField label="Titre du bloc" value={block.title} onChange={v=>onChange({title:v})} placeholder="Facultatif"/>
      <TextField label={block.type==="citation"?"Citation":"Texte"} value={block.text} onChange={v=>onChange({text:v})} maxLength={8000} multiline/>
      <details className="rounded-md border border-white/10 p-3" open={["image","dons","appel_films","bouton","rencontre"].includes(block.type)?true:undefined}>
        <summary className="cursor-pointer text-sm font-medium">Image et bouton {block.image||block.button_url?"· renseignés":""}</summary>
        <div className="mt-3 space-y-3">
          <TextField label="URL de l’image (HTTPS)" value={block.image} onChange={v=>onChange({image:v})} maxLength={1200} placeholder="https://…"/>
          <TextField label="Description de l’image (texte alternatif)" value={block.alt} onChange={v=>onChange({alt:v})}/>
          <TextField label="Texte du bouton" value={block.button_label} onChange={v=>onChange({button_label:v})} maxLength={100}/>
          <TextField label="Lien du bouton (HTTPS ou /page)" value={block.button_url} onChange={v=>onChange({button_url:v})} maxLength={1200}/>
        </div>
      </details>
      {isFilm&&<FilmsEditor block={block} films={films} programs={programs} busy={busy} onChange={onChange} onImport={onImport}/>}
    </div>}
  </article>;
}
export default function AdminNewsletter(){
  const navigate=useNavigate();
  const [state,setState]=useState(null), [draft,setDraft]=useState(fresh), [dirty,setDirty]=useState(false), [tab,setTab]=useState("campagnes");
  const [busy,setBusy]=useState(false), [notice,setNotice]=useState(""), [error,setError]=useState("");
  const [previewMode,setPreviewMode]=useState("desktop"), [confirm,setConfirm]=useState(""), [contacts,setContacts]=useState(null), [more,setMore]=useState(false);
  const [blockType,setBlockType]=useState("edito"), [templateName,setTemplateName]=useState(""), [templateId,setTemplateId]=useState("");
  const [sendMode,setSendMode]=useState("now"), [scheduledLocal,setScheduledLocal]=useState("");
  const loaded=useRef(false), busyRef=useRef(false);
  const films=state?.films||[], programs=state?.programs||[];
  const editable=draft.statut==="brouillon";
  const ids=collectFilmIds(draft.blocks);
  const selected=ids.map(id=>films.find(f=>f.id===id));
  const invalid=selected.some(f=>!f?.is_published||!f?.slug);
  let validation="";
  try{normalizeBlocks(draft.blocks);}catch(e){validation=e.message;}
  const scheduleISO=(()=>{if(sendMode!=="later"||!scheduledLocal)return null;const t=new Date(scheduledLocal);return Number.isFinite(t.getTime())?t.toISOString():null;})();
  const badDate=sendMode==="later"&&(!scheduleISO||Date.parse(scheduleISO)<Date.now()+120000||Date.parse(scheduleISO)>Date.now()+365*86400000);
  const phrase=sendMode==="later"?"PROGRAMMER":"ENVOYER";
  const ready=!!draft.id&&!dirty&&!invalid&&!validation&&ids.length<=25&&!!draft.blocks.length&&state?.enabled&&!badDate;
  const preview=useMemo(()=>{
    try{return renderNewsletter({campaign:{...draft,titre:draft.titre||"Titre de la newsletter",sujet:draft.sujet||"Objet du mail"},films:films.filter(f=>collectFilmIds(draft.blocks).includes(f.id)),origin:window.location.origin,test:true});}catch{return null;}
  },[draft,films]);
  async function load(){const r=await call("index");setState(r);return r;}
  useEffect(()=>{if(loaded.current)return;loaded.current=true;load().catch(e=>{setError(e.message);if(/connectez|session invalide|réservé/i.test(e.message))navigate("/login");});},[navigate]);
  async function task(fn){if(busyRef.current)return;busyRef.current=true;setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e.message);}finally{busyRef.current=false;setBusy(false);}}
  function update(p){setDraft(d=>({...d,...p}));setDirty(true);setConfirm("");}
  function reset(c,unsaved=false){setDraft(asDraft(c||fresh()));setDirty(unsaved);setConfirm("");setNotice("");setError("");setSendMode("now");setScheduledLocal("");setTab("campagnes");}
  function mayLeave(){return !dirty||window.confirm("Abandonner les modifications non enregistrées ?");}
  function select(c){if(!mayLeave())return;if(!c?.id){reset(null);return;}task(async()=>reset(await call("get_campaign",{id:c.id})));}
  function duplicate(c){if(!mayLeave())return;task(async()=>{const source=c===draft?c:await call("get_campaign",{id:c.id});reset({...fresh(),titre:(source.titre+" — copie").slice(0,160),sujet:source.sujet||"",blocks:structuredClone(legacyBlocks(source)),programmation_id:source.programmation_id},true);});}
  function form(){return {id:draft.id,titre:draft.titre,sujet:draft.sujet,introduction:"",blocks:normalizeBlocks(draft.blocks),film_ids:ids,programmation_id:draft.programmation_id,updated_at:draft.updated_at};}
  function setBlock(i,patch){update({blocks:draft.blocks.map((b,j)=>j===i?{...b,...patch}:b)});}
  function moveBlock(i,d){const j=i+d;if(j<0||j>=draft.blocks.length)return;const blocks=[...draft.blocks];[blocks[i],blocks[j]]=[blocks[j],blocks[i]];update({blocks});}
  async function importProgram(i,id){if(draft.blocks[i].film_ids?.length&&!window.confirm("Remplacer les films de ce bloc ?"))return;const r=await call("import_programme",{id});if(r.film_ids.length>25)throw Error("La programmation contient plus de 25 films.");update({blocks:draft.blocks.map((b,j)=>j===i?{...b,film_ids:r.film_ids}:b),programmation_id:id});}
  async function save(){const r=await call("save",form());setDraft(asDraft(r));setDirty(false);setConfirm("");await load();setNotice("Brouillon enregistré.");}
  async function saveTemplate(){if(!templateName.trim())throw Error("Donnez un nom à la composition.");await call("save_template",{...form(),nom:templateName});setTemplateName("");await load();setNotice("Composition enregistrée.");}
  function useTemplate(id){if(!id||!mayLeave())return;task(async()=>{const t=await call("get_template",{id});reset({...fresh(),...t.composition,id:null,statut:"brouillon",updated_at:null},true);});}
  function loadTemplate(){useTemplate(templateId);}
  async function audience(after){const r=await call("subscribers",{after:after||null});setContacts(c=>after?[...(c||[]),...r.contacts]:r.contacts);setMore(r.has_more);}
  async function send(){if(!ready||confirm!==phrase||!editable)return;const when=scheduleISO?stamp(scheduleISO)+" ("+zone()+")":"maintenant";
    if(!window.confirm("Confirmer l’envoi à tous les abonnés actifs : "+when+" ?"))return;
    try{const r=await call("send",{id:draft.id,updated_at:draft.updated_at,confirmation:phrase,scheduled_at:scheduleISO});setNotice(r.message);}
    finally{setConfirm("");await load();const c=await call("get_campaign",{id:draft.id});setDraft(asDraft(c));setDirty(false);}
  }
  async function refresh(c){await call("refresh",{id:c.id});await load();if(draft.id===c.id&&!dirty){const n=await call("get_campaign",{id:c.id});setDraft(asDraft(n));}}
  return <main className="min-h-screen bg-black px-4 pb-20 pt-10 text-white md:px-8" style={{fontFamily:'"Space Grotesk",sans-serif'}}>
    <div className="mx-auto max-w-[1640px]">
      <Link to="/admin" className="text-sm text-white/60 hover:text-white">← Administration</Link>
      <div className="mb-6 mt-5 flex flex-wrap items-end justify-between gap-4"><h1 className="text-[clamp(2.5rem,5vw,4.7rem)] font-bold leading-none tracking-[-0.06em]">Newsletter.</h1><button className={primary} onClick={()=>select(null)} disabled={busy||!state}>Nouvelle campagne +</button></div>
      <nav className="mb-6 flex flex-wrap gap-5 border-b border-white/15 text-sm font-bold" aria-label="Newsletter">{[["campagnes","Campagnes"],["modeles","Compositions"],["abonnes","Abonnés"],["historique","Historique"]].map(([key,title])=><button key={key} disabled={busy} onClick={()=>{setTab(key);if(key==="abonnes"&&contacts===null)task(()=>audience());}} className={`border-b-2 pb-3 ${tab===key?"border-[#FFB800] text-[#FFB800]":"border-transparent text-white/60 hover:text-white"}`}>{title}</button>)}</nav>
      {error&&<p role="alert" className="mb-5 rounded-lg border border-red-300/30 bg-red-950/30 p-4 text-sm text-red-200">{error}</p>}
      {notice&&<p role="status" className="mb-5 rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm text-emerald-200">{notice}</p>}
      {!state?<p className="text-white/60">{error?"Impossible de charger le module.":"Chargement…"}</p>:tab==="abonnes"?<section className={panel}>
        <div className="flex flex-wrap justify-between gap-3"><h2 className="text-2xl font-bold">Abonnés à la lettre</h2><button className={btn} disabled={busy} onClick={()=>task(()=>audience())}>Actualiser</button></div>
        <p className="mt-2 text-sm text-white/60">Contacts du segment Resend dédié.</p>
        {contacts?<><p className="my-4 text-sm text-white/70">{contacts.filter(c=>!c.unsubscribed).length} actifs · {contacts.filter(c=>c.unsubscribed).length} désinscrits{more?" (liste partielle)":""}</p><div className="divide-y divide-white/10">{contacts.map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span className="break-all">{c.email}</span><span className={c.unsubscribed?"text-white/50":"text-emerald-300"}>{c.unsubscribed?"Désinscrit":"Actif"}</span></div>)}</div>{!contacts.length&&<p className="py-6 text-white/50">Aucun abonné.</p>}{more&&<button className={btn} disabled={!contacts.length||busy} onClick={()=>task(()=>audience(contacts.at(-1)?.id))}>Charger la suite</button>}</>:<p className="py-6 text-white/50">{busy?"Chargement…":"Liste non chargée."}</p>}
        <a href="https://resend.com/contacts" target="_blank" rel="noreferrer" className="mt-5 inline-block text-sm underline text-white/60">Gérer les contacts dans Resend ↗</a>
      </section>:tab==="historique"?<section className={panel}>
        <h2 className="text-2xl font-bold">Historique et envois planifiés</h2><div className="mt-4 divide-y divide-white/10">{state.campaigns.filter(c=>c.statut!=="brouillon").map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><button className="text-left font-bold hover:text-[#FFB800]" disabled={busy} onClick={()=>select(c)}>{c.titre}</button><p className="mt-1 text-xs text-white/60">{status(c)} · {c.provider_status||"État à vérifier"} · {stamp(c.scheduled_at||c.sent_at||c.updated_at)}</p>{c.erreur&&<p className="text-xs text-red-300">{c.erreur}</p>}</div><div className="flex flex-wrap gap-2"><button className={btn} disabled={busy} onClick={()=>duplicate(c)}>Dupliquer</button>{c.provider_id&&<button className={btn} disabled={busy} onClick={()=>task(()=>refresh(c))}>Actualiser le statut</button>}<a className={btn} href="https://resend.com/broadcasts" target="_blank" rel="noreferrer">Gérer dans Resend ↗</a></div></div>)}</div>
        {!state.campaigns.some(c=>c.statut!=="brouillon")&&<p className="py-6 text-white/50">Aucune campagne envoyée ni planifiée.</p>}
        <p className="mt-5 text-xs text-white/55">Une campagne planifiée est verrouillée. Pour annuler, utilisez Resend puis actualisez son statut ici. Ne dupliquez pas un envoi incertain avant vérification.</p>
      </section>:tab==="modeles"?<section className={panel}>
        <h2 className="text-2xl font-bold">Compositions réutilisables</h2><p className="mt-2 text-sm text-white/60">Chaque modèle conserve les blocs, textes, images, liens et films. L’appliquer crée un nouveau brouillon, sans aucun envoi.</p>
        <div className="mt-5 divide-y divide-white/10">{(state.templates||[]).map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-bold">{t.nom}</p><p className="text-xs text-white/50">{stamp(t.created_at)}</p></div><div className="flex gap-2"><button className={btn} disabled={busy} onClick={()=>useTemplate(t.id)}>Utiliser</button><button className={btn} disabled={busy} onClick={()=>{if(window.confirm("Supprimer cette composition ?"))task(async()=>{await call("delete_template",{id:t.id});await load();setNotice("Composition supprimée.");});}}>Supprimer</button></div></div>)}</div>
        {!state.templates?.length&&<p className="py-6 text-white/50">Enregistrez une composition depuis l’éditeur de campagne.</p>}
      </section>:<>
        <div className={`${panel} mb-5 flex flex-wrap items-end gap-3`}><label className={`${labelClass} min-w-[220px] flex-1`}>Campagnes enregistrées<select className={field} value={draft.id||""} disabled={busy} onChange={e=>select(state.campaigns.find(c=>c.id===e.target.value)||null)}><option value="">Nouvelle campagne</option>{state.campaigns.map(c=><option key={c.id} value={c.id}>{c.titre} · {status(c)}</option>)}</select></label>
        <button className={btn} disabled={busy||!draft.id} onClick={()=>duplicate(draft)}>Dupliquer</button><span className="py-2 text-xs text-white/60">{status(draft)}{dirty?" · non enregistré":""}</span></div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            <section className={panel}><h2 className="mb-5 text-xl font-bold">Titre et objet</h2><fieldset disabled={!editable||busy} className="space-y-4 disabled:opacity-60"><TextField label="Titre dans le mail" value={draft.titre} onChange={v=>update({titre:v})}/><TextField label="Objet du mail" value={draft.sujet} onChange={v=>update({sujet:v})} maxLength={200}/></fieldset></section>
            <section className={panel}>
              <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Composition</h2><span className="text-xs text-white/50">{draft.blocks.length}/20 blocs</span></div>
              <fieldset disabled={!editable||busy} className="space-y-3 disabled:opacity-60">
                {draft.blocks.map((block,i)=><BlockEditor key={i+"-"+block.type} block={block} index={i} count={draft.blocks.length} films={films} programs={programs} busy={busy} onChange={patch=>setBlock(i,patch)} onMove={d=>moveBlock(i,d)} onRemove={()=>update({blocks:draft.blocks.filter((_,j)=>j!==i)})} onImport={id=>task(()=>importProgram(i,id))}/>)}
                {!draft.blocks.length&&<p className="text-sm text-white/55">Ajoutez un premier bloc à votre newsletter.</p>}
                <div className="flex gap-2"><select className={field} aria-label="Type du nouveau bloc" value={blockType} onChange={e=>setBlockType(e.target.value)}>{Object.entries(BLOCK_TYPES).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select><button type="button" className={primary} disabled={draft.blocks.length>=20} onClick={()=>update({blocks:[...draft.blocks,newBlock(blockType)]})}>Ajouter +</button></div>
              </fieldset>
              {validation&&<p role="alert" className="mt-3 text-sm text-[#FFB800]">{validation}</p>}
            </section>
            {editable&&<section className={panel}><h2 className="mb-4 text-xl font-bold">Compositions réutilisables</h2><fieldset disabled={busy} className="space-y-3"><div className="flex gap-2"><select className={field} aria-label="Composition enregistrée" value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value="">Choisir une composition…</option>{(state.templates||[]).map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select><button className={btn} disabled={!templateId} onClick={loadTemplate}>Utiliser</button></div><TextField label="Nom du modèle à enregistrer" value={templateName} onChange={setTemplateName} maxLength={120}/><button className={btn} disabled={!templateName.trim()||!!validation||!draft.titre.trim()||!draft.sujet.trim()} onClick={()=>task(saveTemplate)}>Enregistrer comme modèle</button></fieldset></section>}
            {editable&&<section className={panel}><h2 className="mb-4 text-xl font-bold">Enregistrer et envoyer</h2><div className="flex flex-wrap gap-2"><button className={primary} disabled={busy||!!validation||!draft.titre.trim()||!draft.sujet.trim()} onClick={()=>task(save)}>Enregistrer le brouillon</button><button className={btn} disabled={busy||!!validation||!draft.titre.trim()||!draft.sujet.trim()} onClick={()=>task(async()=>setNotice((await call("test",form())).message))}>M’envoyer un test</button></div>
              <div className="mt-5 space-y-4 border-t border-white/15 pt-5">
                <label className={labelClass}>Moment de l’envoi<select className={field} disabled={busy} value={sendMode} onChange={e=>{setSendMode(e.target.value);setConfirm("");}}><option value="now">Envoyer maintenant</option><option value="later">Programmer à une date</option></select></label>
                {sendMode==="later"&&<label className={labelClass}>Date et heure ({zone()})<input type="datetime-local" className={field} disabled={busy} value={scheduledLocal} onChange={e=>{setScheduledLocal(e.target.value);setConfirm("");}}/>{scheduleISO&&<span className="block text-xs text-white/60">Envoi prévu : {stamp(scheduleISO)} ({zone()})</span>}</label>}
                <p className="text-sm text-white/60">Envoi unique à tout le segment actif. La date est transmise à Resend, sans tâche récurrente. Vérifiez le contenu et envoyez-vous un test auparavant.</p>
                {!state.enabled&&<p className="text-sm text-[#FFB800]">Envois réels désactivés dans Vercel.</p>}{invalid&&<p className="text-sm text-[#FFB800]">Publiez tous les films et vérifiez leurs liens avant l’envoi.</p>}{dirty&&<p className="text-sm text-white/60">Enregistrez les modifications avant d’envoyer.</p>}{badDate&&<p className="text-sm text-[#FFB800]">Choisissez une date entre 2 minutes et 365 jours dans le futur.</p>}
                <div className="flex flex-wrap gap-2"><input className={`${field} max-w-[260px]`} aria-label={"Saisissez "+phrase} placeholder={"Saisissez "+phrase} disabled={busy||!ready} value={confirm} onChange={e=>setConfirm(e.target.value)}/><button className={primary} disabled={busy||!ready||confirm!==phrase} onClick={()=>task(send)}>{sendMode==="later"?"Programmer l’envoi":"Envoyer la newsletter"}</button></div>
              </div></section>}
            {!editable&&<section className={panel}><p className="text-sm text-white/60">Campagne verrouillée. Consultez son statut ou annulez un envoi planifié dans Resend. Dupliquez-la pour réutiliser sa composition.</p><div className="mt-4 flex flex-wrap gap-2"><button className={btn} disabled={busy} onClick={()=>duplicate(draft)}>Dupliquer</button>{draft.provider_id&&<button className={btn} disabled={busy} onClick={()=>task(()=>refresh(draft))}>Actualiser</button>}<a className={btn} href="https://resend.com/broadcasts" target="_blank" rel="noreferrer">Resend ↗</a></div></section>}
          </div>
          <aside className={`${panel} min-w-0 xl:sticky xl:top-4`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Aperçu en direct</h2><div className="flex gap-1">{[["desktop","PC"],["mobile","Mobile"],["texte","Texte"]].map(([m,t])=><button key={m} className={`${btn} ${previewMode===m?"border-[#FFB800] text-[#FFB800]":""}`} aria-pressed={previewMode===m} onClick={()=>setPreviewMode(m)}>{t}</button>)}</div></div>
            <p className="mb-4 break-words text-xs text-white/60">{preview?.subject||"Objet du mail"}</p>
            {!editable&&<p className="mb-3 text-xs text-white/50">Reconstitution à partir de la composition et du catalogue actuel. Le contenu exact envoyé se trouve dans Resend.</p>}
            {preview?(previewMode==="texte"?<pre className="max-h-[720px] overflow-auto whitespace-pre-wrap break-words rounded bg-[#111] p-4 text-sm">{preview.text}</pre>:<div className="overflow-x-auto rounded-md bg-[#e8e7e2]"><iframe title="Aperçu de la newsletter" sandbox="" srcDoc={preview.html} className="mx-auto block h-[650px] border-0 bg-white" style={{width:previewMode==="mobile"?390:640,maxWidth:"none"}}/></div>):<p className="text-sm text-white/60">Aperçu indisponible.</p>}
            <p className="mt-3 text-xs text-white/50">Le rendu peut varier selon le logiciel de messagerie. Un mail de test reste recommandé.</p>
          </aside>
        </div>
      </>}
    </div>
  </main>;
}
