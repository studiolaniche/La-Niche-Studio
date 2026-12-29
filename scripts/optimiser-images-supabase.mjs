/*
 * La Baie Vitrée — optimisation ponctuelle des images référencées.
 * --prepare : lecture seule de Supabase, plan et aperçu locaux
 * --apply : confirmation interactive, nouveaux objets, puis mise à jour CAS
 * --rollback : confirmation interactive, remise des anciennes URL (CAS)
 * Aucun DELETE d’objet ou de ligne. Aucune clé sauvegardée.
 */
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
const require=createRequire(import.meta.url);

const PRESETS={miniature:{edge:1280,target:240000,max:350000},hero:{edge:1920,target:450000,max:650000},edito:{edge:1600,target:300000,max:450000}};
// Périmètre exact de l'audit du 29 décembre. Les images déjà conformes et
// les anciens objets non référencés ne sont pas téléchargés.
const TARGETS=[
 ["films","miniature_url","posters","films/resurgence-miniature-1796855420191-9fc5fc8d-b5d7-4b58-8d12-a7fb7df56865.jpg","RÉSURGENCE","miniature"],
 ["films","miniature_url","posters","faistoibelle.png","FAIS TOI BELLE","miniature"],
 ["films","hero_image_url","posters","films/03-58-hero-1796799309265-d2c06d8c-a8b9-4142-a8c7-2cda0b2eaf69.jpg","03:58","hero"],
 ["films","miniature_url","posters","films/une-journee-avec-george-miniature-1797119999435-97f2f558-b879-44ae-8a22-4272fe9c992a.jpg","Une Journée avec Georges","miniature"],
 ["films","miniature_url","posters","films/gum-miniature-1796856001334-5078c6b3-95f7-4ae1-9fec-a7250e486b5d.jpg","GUM","miniature"],
 ["films","hero_image_url","posters","films/gum-hero-1784808515826-14dda3ca-052d-41ef-a345-47b9b3748b09.jpg","GUM","hero"],
 ["films","miniature_url","posters","films/n-vus-miniature-1797914222309-d273bb4c-2e69-40eb-b932-7531ae1dfcc9.jpg","NÆVUS","miniature"],
 ["editos","image_url","editos","images/1797395837517-viens-visiter-la-constellation.png","Viens visiter la Constellation !","edito"],
 ["films","miniature_url","posters","films/03-58-miniature-1796858259465-55bcc011-c2ee-4b63-8a63-b8e93b0f56c4.jpg","03:58","miniature"],
 ["films","hero_image_url","posters","films/prismatique-hero-1784809702975-9978ac26-84f2-4cf5-ad03-b05971f76c93.jpg","PRISMATIQUE","hero"],
 ["films","miniature_url","posters","films/patient-zero-miniature-1796874993841-218ceb05-dbdf-482d-a442-5bbe9851fe5f.jpg","Patient Zéro","miniature"],
 ["films","miniature_url","posters","unmenage.miniature.jpg","UN MÉNAGE","miniature"],
 ["films","miniature_url","posters","films/1781803405382-mai-pen-rai.jpg","MAI PEN RAI","miniature"],
 ["films","miniature_url","posters","films/killder-miniature-1797119442221-3bc11658-0993-40aa-9fa8-6049f143cbe5.jpg","KILLDER","miniature"],
].map(([table,field,bucket,object,title,kind])=>({table,field,bucket,object,title,kind}));

const sha=b=>createHash("sha256").update(b).digest("hex");
const size=n=>Math.round(n/1000)+" Ko";
const slug=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,55)||"image";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const allowedRowId=v=>(typeof v==="string"&&(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v)||/^\d+$/.test(v)))||(Number.isSafeInteger(v)&&v>0);
const objectFor=(t,hash)=>"optimised/"+slug(t.title)+"-"+t.kind+"-"+hash.slice(0,24)+".webp";

function storageRef(value,origin){
  try{
    const u=new URL(value);
    if(u.origin!==origin||u.username||u.password||u.search||u.hash)return null;
    const prefix="/storage/v1/object/public/";
    if(!u.pathname.startsWith(prefix))return null;
    const rest=u.pathname.slice(prefix.length).split("/").map(decodeURIComponent);
    if(rest.some(s=>!s||s==="."||s===".."||s.includes("/")||s.includes("\\")))return null;
    if(rest.length<2)return null;
    return {bucket:rest[0],object:rest.slice(1).join("/")};
  }catch{return null;}
}
function matchTarget(t,row,origin){
  const r=storageRef(row[t.field],origin);
  return !!r&&r.bucket===t.bucket&&r.object===t.object;
}
function checked(result,description){
  if(result.error)throw Error(description+" : "+(result.error.message||"échec Supabase"));
  return result.data;
}
async function download(db,bucket,object){
  const blob=checked(await db.storage.from(bucket).download(object),"Téléchargement de "+object);
  if(!blob)throw Error("Fichier absent.");
  return Buffer.from(await blob.arrayBuffer());
}
async function optimize(input,kind,sharp){
  const preset=PRESETS[kind];
  if(!preset)throw Error("Type inconnu.");
  if(input.length>20*1024*1024)throw Error("Source de plus de 20 Mo : traiter manuellement.");
  const meta=await sharp(input,{limitInputPixels:40_000_000,failOn:"error"}).metadata();
  if(!["jpeg","png","webp"].includes(meta.format))throw Error("Format source non pris en charge.");
  if((meta.pages||1)>1)throw Error("Image animée : traiter manuellement.");
  if(!meta.width||!meta.height||meta.width*meta.height>40_000_000)throw Error("Dimensions source excessives.");
  if(meta.format==="webp"&&input.length<=preset.target&&Math.max(meta.width,meta.height)<=preset.edge)return {buffer:input,meta,optimal:true};
  let edge=preset.edge;
  for(let round=0;round<6;round++){
    let fallback=null;
    for(const quality of [86,80,74,67,60]){
      const {data,info}=await sharp(input,{limitInputPixels:40_000_000,failOn:"error"})
        .rotate().resize({width:edge,height:edge,fit:"inside",withoutEnlargement:true})
        .webp({quality,effort:5}).toBuffer({resolveWithObject:true});
      const candidate={buffer:data,meta:info};
      if(data.length<=preset.target)return candidate;
      if(!fallback&&data.length<=preset.max)fallback=candidate;
    }
    if(fallback)return fallback;
    if(edge<=480)break;
    edge=Math.round(edge*0.83);
  }
  throw Error("Impossible d'atteindre le plafond ; conserver l'original.");
}
async function readRows(db){
  const films=checked(await db.from("films").select("id,miniature_url,hero_image_url"),"Lecture films");
  const editos=checked(await db.from("editos").select("id,image_url"),"Lecture éditos");
  return {films,editos};
}
async function writePreview(dir,plan){
  const html=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Comparaison des visuels · La Baie Vitrée</title><style>
  *{box-sizing:border-box}body{margin:0 auto;max-width:1450px;background:#111;color:#fff;font:15px Arial,sans-serif;padding:24px}h1{font-size:30px;letter-spacing:-.8px}article{border-top:1px solid #444;margin:24px 0;padding-top:22px}h2{font-size:20px;margin:0 0 12px}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0}img{width:100%;height:auto;display:block;background:#222}figcaption{padding:10px 0;color:#ddd}.accent{color:#ffb800}@media(max-width:600px){.pair{grid-template-columns:1fr}}</style>
  <h1>Optimisation des visuels.</h1><p class="accent">${plan.entries.length} références préparées · ${size(plan.entries.reduce((n,e)=>n+e.originalBytes,0))} → ${size(plan.entries.reduce((n,e)=>n+e.optimizedBytes,0))}</p><p>Vérifiez les images. Pour ignorer une référence, passez son champ approved à false dans plan.json. Aucune URL n'a encore été modifiée.</p>
  ${plan.entries.map(e=>`<article><h2>${esc(e.title)} · ${esc(e.kind)}</h2><div class="pair"><figure><img src="${esc(e.sourceFile)}" alt="Original"><figcaption>Avant · ${size(e.originalBytes)}</figcaption></figure><figure><img src="${esc(e.outputFile)}" alt="Optimisé"><figcaption>Après · ${size(e.optimizedBytes)} · ${e.width} × ${e.height}</figcaption></figure></div></article>`).join("")}</html>`;
  await fs.writeFile(path.join(dir,"preview.html"),html);
}
async function prepare(db,origin,dir,sharp){
  await fs.mkdir(dir,{recursive:true});
  // Refus de remplacer silencieusement le précédent plan.
  try{await fs.access(path.join(dir,"plan.json"));throw Error("Un plan existe déjà. Utilisez --apply, --rollback ou un autre --dir.");}catch(e){if(e.code!=="ENOENT")throw e;}
  await fs.mkdir(path.join(dir,"images"),{recursive:true});
  const rows=await readRows(db);
  const plan={version:1,origin,createdAt:new Date().toISOString(),entries:[],skipped:[]};
  const seen=new Set();
  for(const t of TARGETS){
    const matches=rows[t.table].filter(row=>matchTarget(t,row,origin));
    if(!matches.length){plan.skipped.push({title:t.title,field:t.field,reason:"Ancienne URL non référencée actuellement"});continue;}
    try{
      const input=await download(db,t.bucket,t.object);
      const optimized=await optimize(input,t.kind,sharp);
      if(optimized.optimal||optimized.buffer.length>=input.length){
        plan.skipped.push({title:t.title,field:t.field,reason:"Déjà optimisé ou gain nul"});continue;
      }
      const hash=sha(optimized.buffer);
      const name=slug(t.title)+"-"+t.kind+"-"+sha(Buffer.from(t.object)).slice(0,10);
      const sourceFile="images/"+name+"-original."+path.extname(t.object).slice(1).toLowerCase();
      const outputFile="images/"+name+".webp";
      await fs.writeFile(path.join(dir,sourceFile),input);
      await fs.writeFile(path.join(dir,outputFile),optimized.buffer);
      const newObject=objectFor(t,hash);
      const newUrl=db.storage.from(t.bucket).getPublicUrl(newObject).data.publicUrl;
      for(const row of matches){
        if(!allowedRowId(row.id))throw Error("ID de ligne inattendu : modification manuelle nécessaire.");
        const key=t.table+"|"+row.id+"|"+t.field;
        if(seen.has(key))throw Error("Référence dupliquée.");
        seen.add(key);
        plan.entries.push({...t,id:row.id,oldUrl:row[t.field],newObject,newUrl,sourceFile,outputFile,hash,originalHash:sha(input),originalBytes:input.length,optimizedBytes:optimized.buffer.length,width:optimized.meta.width,height:optimized.meta.height,approved:true});
      }
      console.log(t.title+" ("+t.kind+") : "+size(input.length)+" → "+size(optimized.buffer.length));
    }catch(error){plan.skipped.push({title:t.title,field:t.field,reason:error.message});console.warn("Ignoré : "+t.title+" — "+error.message);}
  }
  await fs.writeFile(path.join(dir,"plan.json"),JSON.stringify(plan,null,2));
  await writePreview(dir,plan);
  console.log("\nPlan : "+path.join(dir,"plan.json")+"\nAperçu : "+path.join(dir,"preview.html"));
  console.log(plan.entries.length+" référence(s) prête(s), "+plan.skipped.length+" ignorée(s). Aucune écriture Supabase.");
}
async function loadPlan(dir,origin){
  const plan=JSON.parse(await fs.readFile(path.join(dir,"plan.json"),"utf8"));
  if(plan.version!==1||plan.origin!==origin||!Array.isArray(plan.entries))throw Error("Plan absent, invalide ou appartenant à un autre projet.");
  for(const e of plan.entries){
    const t=TARGETS.find(t=>t.table===e.table&&t.field===e.field&&t.bucket===e.bucket&&t.object===e.object&&t.kind===e.kind&&t.title===e.title);
    if(!t||!allowedRowId(e.id)||!matchTarget(t,{[t.field]:e.oldUrl},origin)||!(/^[a-f0-9]{64}$/.test(e.hash))||!(/^[a-f0-9]{64}$/.test(e.originalHash))||e.newObject!==objectFor(t,e.hash))throw Error("Plan modifié ou cible hors périmètre. Rien n'est écrit.");
    const r=storageRef(e.newUrl,origin);
    if(!r||r.bucket!==e.bucket||r.object!==e.newObject)throw Error("URL de destination invalide.");
    if(!/^images\/[a-z0-9-]+\.webp$/.test(e.outputFile))throw Error("Chemin de sortie invalide.");
  }
  return plan;
}
async function currentUrl(db,e){
  const row=checked(await db.from(e.table).select("id,"+e.field).eq("id",e.id).maybeSingle(),"Vérification de la ligne");
  return row?.[e.field]??null;
}
async function compareAndSwap(db,e,expected,newUrl) {
  const r=checked(await db.from(e.table).update({[e.field]:newUrl}).eq("id",e.id).eq(e.field,expected).select("id").maybeSingle(),"Mise à jour de la référence");
  if(!r)throw Error("Référence modifiée entre-temps. Aucune mise à jour forcée.");
}
async function ensureUploaded(db,e,buffer){
  const result=await db.storage.from(e.bucket).upload(e.newObject,buffer,{contentType:"image/webp",cacheControl:"31536000",upsert:false});
  // Même si un essai précédent a déjà créé l'objet, vérifier ses octets avant de l'utiliser.
  let uploaded;
  try{uploaded=await download(db,e.bucket,e.newObject);}catch(error){
    throw Error("Objet optimisé non vérifiable"+(result.error?" ("+result.error.message+")":"")+" ; URL d'origine conservée.");
  }
  if(sha(uploaded)!==e.hash)throw Error("Vérification du nouveau fichier échouée. URL d'origine conservée.");
}
async function applyOrRollback(db,origin,dir,rollback=false){
  const plan=await loadPlan(dir,origin);
  const operations=plan.entries.filter(e=>rollback||e.approved===true);
  if(!operations.length){console.log("Aucune référence sélectionnée.");return;}
  // Vérifier tous les fichiers locaux avant de commencer toute écriture.
  if(!rollback)for(const e of operations){
    const b=await fs.readFile(path.join(dir,e.outputFile));
    if(sha(b)!==e.hash||b.length>PRESETS[e.kind].max)throw Error("Fichier local modifié ou hors limite : "+e.outputFile);
  }
  console.table(operations.map(e=>({titre:e.title,champ:e.field,avant:size(e.originalBytes),apres:size(e.optimizedBytes)})));
  if(!process.stdin.isTTY)throw Error("Confirmation requise dans un terminal interactif.");
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const word=rollback?"ANNULER":"APPLIQUER";
  const answer=await rl.question("Saisissez "+word+" pour "+(rollback?"rétablir les anciennes URL":"mettre à jour ces références dans Supabase")+" : ");
  rl.close();
  if(answer!==word){console.log("Annulé, aucune écriture.");return;}
  const results=[];
  for(const e of operations){
    try{
      const expected=rollback?e.newUrl:e.oldUrl,dest=rollback?e.oldUrl:e.newUrl;
      const current=await currentUrl(db,e);
      if(current===dest){results.push({title:e.title,field:e.field,status:"déjà effectué"});continue;}
      if(current!==expected){results.push({title:e.title,field:e.field,status:"ignoré : URL modifiée depuis le plan"});continue;}
      if(rollback){
        const original=await download(db,e.bucket,e.object);
        if(sha(original)!==e.originalHash)throw Error("L'original a changé ou n'est plus disponible.");
      }else{
        const buffer=await fs.readFile(path.join(dir,e.outputFile));
        if(sha(buffer)!==e.hash)throw Error("Fichier local modifié.");
        // L'original doit rester disponible pour le retour arrière.
        const original=await download(db,e.bucket,e.object);
        if(sha(original)!==e.originalHash)throw Error("L'image d'origine a changé depuis le plan.");
        await ensureUploaded(db,e,buffer);
      }
      await compareAndSwap(db,e,expected,dest);
      results.push({title:e.title,field:e.field,status:rollback?"restauré":"optimisé"});
    }catch(error){results.push({title:e.title,field:e.field,status:"à vérifier : "+error.message});}
  }
  await fs.writeFile(path.join(dir,rollback?"rollback-result.json":"apply-result.json"),JSON.stringify(results,null,2));
  console.table(results);
  console.log("Originaux conservés. Aucun fichier supprimé.");
  if(results.some(r=>r.status.startsWith("à vérifier")))process.exitCode=1;
}
async function main(){
  const argv=process.argv.slice(2);
  if(argv.includes("--help")){console.log("--prepare (lecture seule), --apply, --rollback ; --dir <dossier>");return;}
  const modes=["--prepare","--apply","--rollback"].filter(m=>argv.includes(m));
  if(modes.length>1)throw Error("Choisir une seule action.");
  const mode=modes[0]||"--prepare";
  const i=argv.indexOf("--dir");
  if(i>=0&&(!argv[i+1]||argv[i+1].startsWith("--")))throw Error("--dir exige un dossier.");
  const dir=i<0?path.join(os.homedir(),"lbv-image-optimisation"):path.resolve(argv[i+1]);
  const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw Error("Définir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans le terminal, jamais dans le code.");
  const parsed=new URL(url);
  if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=="/")throw Error("URL Supabase invalide.");
  const {createClient}=require("@supabase/supabase-js");
  const db=createClient(parsed.origin,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  if(mode==="--prepare")await prepare(db,parsed.origin,dir,require("sharp"));
  else await applyOrRollback(db,parsed.origin,dir,mode==="--rollback");
}
export { optimize, storageRef, matchTarget, objectFor, sha, prepare, loadPlan, compareAndSwap, ensureUploaded, TARGETS, PRESETS };
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  main().catch(error=>{console.error("Arrêt : "+error.message);process.exitCode=1;});
}
