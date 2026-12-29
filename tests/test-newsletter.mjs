import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { newBlock, normalizeBlocks, collectFilmIds, legacyBlocks } from "../src/lib/newsletterBlocks.js";
import { renderNewsletter, confirmationMail, UNSUBSCRIBE, CONSENT_TEXT } from "../src/lib/newsletterTemplates.js";
const origin="https://www.labaievitree.com", uid="11111111-1111-4111-8111-111111111111", fid="22222222-2222-4222-8222-222222222222", cid="33333333-3333-4333-8333-333333333333", seg="44444444-4444-4444-8444-444444444444", bid="55555555-5555-4555-8555-555555555555", sid="66666666-6666-4666-8666-666666666666", contactId="77777777-7777-4777-8777-777777777777";
const film={id:fid,titre:"Un film <script>",slug:"un-film",is_published:true,synopsis:"Un récit.",miniature_url:"javascript:alert(1)"};
const base={titre:"Une nouvelle fenêtre",sujet:"Nouveautés",introduction:"Bonjour <img onerror=alert(1)> {{{contact.email}}}",film_ids:[fid],programmation_id:null};
const real=renderNewsletter({campaign:base,films:[film],origin});
assert(real.html.includes(UNSUBSCRIBE));assert(real.text.includes(UNSUBSCRIBE));assert(real.html.includes(origin+"/film/un-film"));assert(!real.html.includes("javascript:"));assert(!real.html.includes("<script>"));assert(!real.html.includes("{{{contact.email}}}"));assert(!real.text.includes("{{{contact.email}}}"));
const test=renderNewsletter({campaign:base,films:[film],origin,test:true});assert(!test.html.includes(UNSUBSCRIBE));assert(!test.text.includes(UNSUBSCRIBE));assert(test.subject.startsWith("[TEST] "));
const draft=renderNewsletter({campaign:base,films:[{...film,is_published:false}],origin,test:true});assert(!draft.html.includes(origin+"/film/un-film"));assert(!/par mois|chaque mois/i.test(CONSENT_TEXT));
assert(confirmationMail(origin,origin+"/newsletter/confirmer#abc").html.includes("#abc"));
Object.assign(process.env,{SUPABASE_URL:"https://example.test",SUPABASE_SERVICE_ROLE_KEY:"fake",NEWSLETTER_RESEND_API_KEY:"fake",NEWSLETTER_SEGMENT_ID:seg,NEWSLETTER_FROM:"test@example.test",NEWSLETTER_TOKEN_SECRET:"fake-test-secret-with-at-least-32-characters",NEWSLETTER_ENABLE_SIGNUPS:"true",NEWSLETTER_ENABLE_EMAILS:"false",NEWSLETTER_SITE_URL:origin});
const campaign={...base,id:cid,statut:"brouillon",updated_at:"2026-12-28T15:00:00Z"};
let authMode="admin", signupRequest=null, consumed=false, fetchCalls=[], uncertain=false, existingContact=null, otherSegments=false;
const tables={profiles:[{id:uid,role:"admin"}],newsletter_campagnes:[campaign],newsletter_modeles:[],programmations:[],films:[film],newsletter_inscriptions:[{id:sid}]};
class Q {
  constructor(table){this.table=table;this.filters=[];this.patch=null;this.insertRow=null;this.deleting=false;}
  select(){return this;} eq(k,v){this.filters.push(r=>r[k]===v);return this;} in(k,vs){this.filters.push(r=>vs.includes(r[k]));return this;} order(){return this;} limit(){return this;} update(p){this.patch=p;return this;} delete(){this.deleting=true;return this;} insert(p){this.insertRow=p;return this;}
  execute(){let rows=tables[this.table]||[];if(this.insertRow){const row={...this.insertRow,id:cid};rows.push(row);return [row];}rows=rows.filter(x=>this.filters.every(f=>f(x)));if(this.patch)rows.forEach(x=>Object.assign(x,this.patch));if(this.deleting)tables[this.table]=tables[this.table].filter(x=>!rows.includes(x));return rows;}
  maybeSingle(){return Promise.resolve({data:this.execute()[0]||null,error:null});} single(){return this.maybeSingle();} then(y,n){return Promise.resolve({data:this.execute(),error:null}).then(y,n);}
}
globalThis.__newsletterFake=()=>({auth:{getUser:async()=>({data:{user:authMode==="none"?null:{id:uid,email:"admin@example.test",is_anonymous:authMode==="anonymous"}},error:null})},from:t=>new Q(t),rpc:async(name,p)=>{if(name==="lbv_newsletter_request"){signupRequest=p;consumed=false;return {data:sid,error:null};}if(name==="lbv_newsletter_confirm"){if(consumed||!signupRequest||signupRequest.p_token_hash!==p.p_token_hash)return {data:[],error:null};consumed=true;return {data:[{id:sid,email:signupRequest.p_email,email_hash:signupRequest.p_email_hash}],error:null};}throw new Error(name);}});
const ok=data=>new Response(JSON.stringify(data),{status:200});
globalThis.fetch=async (url,opts={})=>{const path=new URL(url).pathname;const body=opts.body?JSON.parse(opts.body):null;fetchCalls.push({path,body,method:opts.method});if(path==="/emails")return ok({id:"email-test"});if(path.startsWith("/segments/"))return ok({data:[{id:contactId,unsubscribed:false}],has_more:false});if(path==="/contacts"&&opts.method==="POST")return ok({id:contactId});if(path.startsWith("/contacts/")&&path.endsWith("/segments"))return ok({data:otherSegments?[{id:seg},{id:bid}]:[{id:seg}],has_more:false});if(path.startsWith("/contacts/")&&opts.method==="GET")return existingContact?ok(existingContact):new Response("{}",{status:404});if(path.startsWith("/contacts/")&&opts.method==="PATCH")return ok({id:contactId});if(path==="/broadcasts")return ok({id:bid});if(path.endsWith("/send")){if(uncertain)throw new Error("timeout");return ok({id:bid});}if(path==="/broadcasts/"+bid)return ok({status:"sent",sent_at:"2026-12-28T17:00:00Z"});throw Error("Unexpected fetch "+path);};
const source=(await readFile(new URL("../api/newsletter.js",import.meta.url),"utf8")).replace('import { createClient } from "@supabase/supabase-js";','const createClient=globalThis.__newsletterFake;').replace('"../src/lib/newsletterTemplates.js"',JSON.stringify(new URL("../src/lib/newsletterTemplates.js",import.meta.url).href)).replace('"../src/lib/newsletterBlocks.js"',JSON.stringify(new URL("../src/lib/newsletterBlocks.js",import.meta.url).href));
const {default:handler}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
async function request(body,token="Bearer test",where=origin){const res={code:0,result:null,setHeader(){},status(code){this.code=code;return this;},json(data){this.result=data;return this;}};await handler({method:"POST",body,headers:{authorization:token,origin:where,"x-vercel-forwarded-for":"192.0.2.1"}},res);return res;}
assert.equal((await request({action:"index"},"")).code,401);authMode="anonymous";assert.equal((await request({action:"subscribers"})).code,401);authMode="admin";tables.profiles[0].role="communication";assert.equal((await request({action:"subscribers"})).code,403);tables.profiles[0].role="admin";
assert.equal((await request({action:"subscribe",email:"a@example.test",consent:true},"","https://evil.test")).code,403);
assert.equal((await request({action:"subscribe",email:"a@example.test",consent:false},"")).code,400);assert.equal(fetchCalls.length,0);
assert.equal((await request({action:"subscribe",email:"a@example.test",consent:true},"")).code,200);assert.equal(fetchCalls.length,1);assert.equal(fetchCalls[0].path,"/emails");assert.equal(signupRequest.p_ip_hash.length,64);assert.notEqual(signupRequest.p_ip_hash,"192.0.2.1");
const token=fetchCalls[0].body.text.match(/#([\w-]{43})/)[1];assert.equal(createHash("sha256").update(token).digest("hex"),signupRequest.p_token_hash);
assert.equal((await request({action:"confirm",token},"")).code,200);assert.equal(fetchCalls.filter(c=>c.path==="/contacts").length,1);assert.deepEqual(fetchCalls.find(c=>c.path==="/contacts").body.segments,[{id:seg}]);assert.equal((await request({action:"confirm",token},"")).code,410);
// Le test individuel n'active ni campagne ni désinscription réelle.
assert.equal((await request({action:"test",...base})).code,200);const last=fetchCalls.at(-1);assert.deepEqual(last.body.to,["admin@example.test"]);assert(!last.body.html.includes(UNSUBSCRIBE));
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"ENVOYER"})).code,503);
process.env.NEWSLETTER_ENABLE_EMAILS="true";film.is_published=false;assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"ENVOYER"})).code,409);assert(!fetchCalls.some(c=>c.path==="/broadcasts"));film.is_published=true;
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"NON"})).code,400);
uncertain=true;const failed=await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"ENVOYER"});assert.equal(failed.code,503);assert.equal(campaign.statut,"incertain");assert.equal(campaign.provider_id,bid);assert.deepEqual(fetchCalls.find(c=>c.path==="/broadcasts").body.segment_id,seg);assert.equal(fetchCalls.find(c=>c.path==="/broadcasts").body.send,false);assert(fetchCalls.find(c=>c.path==="/broadcasts").body.html.includes(UNSUBSCRIBE));
const prior=fetchCalls.length;assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"ENVOYER"})).code,409);assert.equal(fetchCalls.length,prior);
assert.equal((await request({action:"refresh",id:cid})).code,200);assert.equal(campaign.statut,"accepte");
// Une nouvelle demande suivie d'un clic permet de se réabonner, sauf si cela réactive d'autres segments.
existingContact={id:contactId,unsubscribed:true};otherSegments=true;await request({action:"subscribe",email:"a@example.test",consent:true},"");let t=fetchCalls.at(-1).body.text.match(/#([\w-]{43})/)[1];assert.equal((await request({action:"confirm",token:t},"")).code,503);assert(!fetchCalls.some(c=>c.method==="PATCH"));
otherSegments=false;await request({action:"subscribe",email:"a@example.test",consent:true},"");t=fetchCalls.at(-1).body.text.match(/#([\w-]{43})/)[1];assert.equal((await request({action:"confirm",token:t},"")).code,200);assert.deepEqual(fetchCalls.at(-1).body,{unsubscribed:false});
console.log("OK — HTML, test admin, consentement, jeton à usage unique, segment, refus non-admin, brouillon non publié, verrou d’envoi, réabonnement et reprise incertaine.");

// V2 : contenu réordonné, rendu commun, stockage des compositions et planification.
const modular={...base,blocks:normalizeBlocks([
  {...newBlock("films"),title:"En salle <script>",film_ids:[fid],layout:"grid",film_button:"Découvrir"},
  {...newBlock("dons"),button_url:"https://example.test/dons"},
  {...newBlock("citation"),text:"Une citation {{{contact.email}}}"},
  {...newBlock("image"),image:"https://example.test/photo.jpg",alt:"Photo de tournage"}
])};
assert.deepEqual(collectFilmIds(modular.blocks),[fid]);
assert.equal(legacyBlocks(base).length,3);
assert.throws(()=>normalizeBlocks([{...newBlock("image"),image:"javascript:alert(1)",alt:"x"}]));
assert.throws(()=>normalizeBlocks([{...newBlock("dons"),button_url:""}]));
assert.throws(()=>normalizeBlocks([{...newBlock("image"),image:"https://example.test/a.jpg",alt:""}]));
const modularMail=renderNewsletter({campaign:modular,films:[film],origin});
assert(modularMail.html.includes("https://example.test/dons"));
assert(modularMail.text.includes("https://example.test/dons"));
assert(modularMail.html.includes("lbv-grid-cell"));
assert(!modularMail.html.includes("<script>"));
assert(!modularMail.html.includes("{{{contact.email}}}"));
assert(modularMail.html.includes(UNSUBSCRIBE));
assert(!renderNewsletter({campaign:modular,films:[film],origin,test:true}).html.includes(UNSUBSCRIBE));
assert.equal((await request({action:"save_template",...modular,nom:"Janvier"})).code,200);
assert.equal(tables.newsletter_modeles[0].composition.blocks.length,4);
assert.equal((await request({action:"index"})).result.templates.length,1);
assert.equal((await request({action:"delete_template",id:cid})).code,200);
assert.equal(tables.newsletter_modeles.length,0);
Object.assign(campaign,modular,{statut:"brouillon",id:cid,updated_at:"2026-12-28T15:00:00Z",scheduled_at:null,provider_id:null});
const future=new Date(Date.now()+3600000).toISOString();
const invalidBefore=fetchCalls.length;
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"PROGRAMMER",scheduled_at:"2020-01-01T10:00:00.000Z"})).code,400);
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"ENVOYER",scheduled_at:future})).code,400);
assert.equal(fetchCalls.length,invalidBefore);
uncertain=false;
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"PROGRAMMER",scheduled_at:future})).code,200);
assert.equal(campaign.statut,"accepte");
assert.equal(campaign.scheduled_at,future);
assert.equal(campaign.sent_at,null);
assert.equal(campaign.provider_status,"scheduled");
assert.deepEqual(fetchCalls.at(-1).body,{scheduled_at:future});
assert.equal((await request({action:"send",id:cid,updated_at:campaign.updated_at,confirmation:"PROGRAMMER",scheduled_at:future})).code,409);
console.log("OK — blocs, ordre, échappement, dons, modèles, horaires et verrouillage de la campagne planifiée.");
