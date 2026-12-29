import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { optimize, storageRef, objectFor, sha, prepare, loadPlan, compareAndSwap, ensureUploaded, TARGETS, PRESETS } from "../scripts/optimiser-images-supabase.mjs";
const sharp=createRequire(import.meta.url)("sharp");
const origin="https://example.supabase.co", t=TARGETS[0];
const oldUrl=origin+"/storage/v1/object/public/"+t.bucket+"/"+t.object;
assert.deepEqual(storageRef(oldUrl,origin),{bucket:t.bucket,object:t.object});
assert.equal(storageRef("https://example.org/storage/v1/object/public/posters/a.jpg",origin),null);
assert.equal(storageRef(oldUrl+"?foo=bar",origin),null);
const id="11111111-1111-4111-8111-111111111111";
const W=2000,H=1000,raw=Buffer.alloc(W*H*3);
let r=12345;
for(let i=0;i<raw.length;i++){r=(Math.imul(r,1664525)+1013904223)|0;raw[i]=r>>>24;}
const input=await sharp(raw,{raw:{width:W,height:H,channels:3}}).jpeg({quality:95}).toBuffer();
const out=await optimize(input,"miniature",sharp);
assert(out.buffer.length<=PRESETS.miniature.max);
assert(out.meta.width<=1280);
assert(out.buffer.length<input.length);
assert.equal((await sharp(out.buffer).metadata()).format,"webp");
const small=await sharp({create:{width:400,height:200,channels:3,background:"#ffb800"}}).webp().toBuffer();
assert.equal((await optimize(small,"miniature",sharp)).optimal,true);
let row={id,miniature_url:oldUrl,hero_image_url:null};
const map=new Map([[t.bucket+"/"+t.object,input]]);
const db={
  storage:{from(bucket){return {
    download:async object=>map.has(bucket+"/"+object)?{data:new Blob([map.get(bucket+"/"+object)]),error:null}:{error:{message:"absent"}},
    getPublicUrl:object=>({data:{publicUrl:origin+"/storage/v1/object/public/"+bucket+"/"+object}}),
    upload:async(object,b,opts)=>{assert.equal(opts.upsert,false);if(map.has(bucket+"/"+object))return {error:{message:"existe"}};map.set(bucket+"/"+object,b);return {data:{},error:null};}
  };}},
  from(table){return {
    select:()=>Promise.resolve({data:table==="films"?[row]:[],error:null}),
    update(patch){let filters={};return {eq(k,v){filters[k]=v;return this;},select(){return this;},maybeSingle:async()=>{if(Object.entries(filters).some(([k,v])=>row[k]!==v))return {data:null,error:null};Object.assign(row,patch);return {data:{id},error:null};}};}
  };},
};
const dir=await fs.mkdtemp(path.join(process.cwd(),"tmp-lbv-test-"));
try{
  await prepare(db,origin,dir,sharp);
  assert.equal(row.miniature_url,oldUrl);
  assert.equal(map.size,1);
  const plan=await loadPlan(dir,origin);
  assert.equal(plan.entries.length,1);
  const e=plan.entries[0];
  const b=await fs.readFile(path.join(dir,e.outputFile));
  assert.equal(sha(b),e.hash);
  assert.equal(e.newObject,objectFor(t,e.hash));
  await assert.rejects(loadPlan(dir,"https://wrong.supabase.co"));
  await ensureUploaded(db,e,b);
  await ensureUploaded(db,e,b); // reprise : fichier déjà existant, vérification des octets
  await compareAndSwap(db,e,e.oldUrl,e.newUrl);
  assert.equal(row.miniature_url,e.newUrl);
  await assert.rejects(compareAndSwap(db,e,e.oldUrl,e.newUrl));
  await compareAndSwap(db,e,e.newUrl,e.oldUrl);
  assert.equal(row.miniature_url,oldUrl);
  assert.equal(map.size,2); // original conservé
  assert(await fs.readFile(path.join(dir,"preview.html"),"utf8"));
  plan.entries[0].newUrl="https://evil.test/image";
  await fs.writeFile(path.join(dir,"plan.json"),JSON.stringify(plan));
  await assert.rejects(loadPlan(dir,origin));
  console.log("OK — compression réelle, plan sans écriture, contrôle d'origine, fichier vérifié, reprise idempotente et retour arrière conditionnel.");
}finally{await fs.rm(dir,{recursive:true,force:true});}
