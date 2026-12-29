// À lancer depuis la racine du dépôt. Sans --apply, aucun fichier modifié.
// Le script refuse tout formulaire dont les ancres ne correspondent pas.
import fs from "node:fs";
const targets=["src/pages/AdminFilmNew.jsx","src/pages/AdminFilmEdit.jsx"];
const helper="src/lib/imageOptimizer.js";
if(!fs.existsSync(helper))throw Error("Copiez d'abord "+helper);
const plans=[];
function once(s,pattern,replacement,description){
  const flags=pattern.flags.includes("g")?pattern.flags:pattern.flags+"g";
  const n=[...s.matchAll(new RegExp(pattern.source,flags))].length;
  if(n!==1)throw Error(description+" : "+n+" occurrence(s), une seule attendue.");
  return s.replace(pattern,replacement);
}
for(const path of targets){
  const original=fs.readFileSync(path,"utf8");
  if(original.includes("const optimized = await optimizeImage(file,")&&original.includes(".upload(filePath, optimized,")){
    plans.push({path,original,next:original});continue;
  }
  if(original.includes("imageOptimizer")||original.includes("await optimizeImage("))throw Error(path+" : intégration partielle, aucun fichier modifié.");
  const start=original.search(/async\s+function\s+uploadImage\s*\(/);
  const end=original.search(/export\s+default\s+function\s+AdminFilm/);
  if(start<0||end<=start)throw Error(path+" : fonction uploadImage introuvable. Aucun fichier modifié.");
  let chunk=original.slice(start,end);
  if(!/suffix/.test(chunk)||!(/\.from\(\s*["']posters["']\s*\)/.test(chunk)))throw Error(path+" : signature ou bucket inattendu.");
  chunk=once(chunk,/const\s+extension\s*=\s*getFileExtension\(file\)\s*;/,'const optimized = await optimizeImage(file, suffix === "hero" ? "hero" : "miniature");\n  const extension = getFileExtension(optimized);',path+": extension");
  chunk=once(chunk,/\.upload\(\s*filePath\s*,\s*file\s*,/,'.upload(filePath, optimized,',path+": upload");
  chunk=once(chunk,/contentType:\s*file\.type\s*\|\|\s*undefined/, 'contentType: optimized.type',path+": contentType");
  // Cache long seulement si le nom contient un UUID et si les objets ne sont pas écrasés.
  if(/crypto\.randomUUID\(\)/.test(chunk)&&/upsert:\s*false/.test(chunk)){
    chunk=once(chunk,/cacheControl:\s*["']3600["']/, 'cacheControl: "31536000"',path+": cache");
  }else throw Error(path+" : noms non garantis uniques, cache non modifié. Aucun fichier modifié.");
  const next='import { optimizeImage } from "../lib/imageOptimizer.js";\n'+original.slice(0,start)+chunk+original.slice(end);
  plans.push({path,original,next});
}
// Les deux plans doivent être valides avant toute écriture.
for(const p of plans)console.log(p.original===p.next?"Déjà intégré : "+p.path:"Prêt à modifier : "+p.path);
if(process.argv.includes("--apply")){
  for(const p of plans)if(p.original!==p.next)fs.writeFileSync(p.path,p.next);
  console.log("Intégration terminée. Vérifiez git diff puis npm run build.");
}else console.log("Simulation OK. Aucun fichier modifié. Relancer avec --apply.");
