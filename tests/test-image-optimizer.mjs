import assert from "node:assert/strict";
import { optimizeImage, IMAGE_PRESETS } from "../src/lib/imageOptimizer.js";

let width=1920,height=1080, closed=0, draws=[], encodes=0, mode="normal";
globalThis.createImageBitmap=async()=>({width,height,close(){closed++;}});
globalThis.document={createElement(type){
  assert.equal(type,"canvas");
  return {width:0,height:0,getContext(){return {drawImage:(_img,x,y,w,h)=>draws.push([w,h])};},
    toBlob(cb,format,q){
      encodes++;
      const size=mode==="huge"?2_000_000:Math.round(this.width*this.height*q*0.35);
      cb(new Blob([new Uint8Array(size)],{type:mode==="unsupported"?"image/png":format}));
    }};
}};
const fake=(name,n,type)=>new File([new Uint8Array(n)],name,{type});
const jpeg=fake("film.jpg",600_000,"image/jpeg");
const output=await optimizeImage(jpeg,"miniature");
assert.equal(output.type,"image/webp");
assert.equal(output.name,"film.webp");
assert(output.size<=IMAGE_PRESETS.miniature.maxBytes);
assert.deepEqual(draws[0],[1280,720]);
assert.equal(closed,1);

width=640;height=360;encodes=0;draws=[];
const small=fake("bon.webp",40_000,"image/webp");
assert.equal(await optimizeImage(small),small);
assert.equal(encodes,0);
const png=await optimizeImage(fake("petit.png",80_000,"image/png"),"hero");
assert.deepEqual(draws[0],[640,360]); // pas d'agrandissement
assert.equal(png.type,"image/webp");
await assert.rejects(optimizeImage(fake("x.pdf",100,"application/pdf")),/JPEG/);

width=1920;height=1080;mode="unsupported";
await assert.rejects(optimizeImage(jpeg),/WebP/);
mode="huge";
await assert.rejects(optimizeImage(jpeg),/limite/);
width=9000;height=9000;
await assert.rejects(optimizeImage(jpeg),/mégapixels/);
console.log("OK — redimensionnement, taille plafond, WebP déjà conforme, aucune mise à l'échelle, formats et rejets.");
