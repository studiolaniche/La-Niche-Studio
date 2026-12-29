// Rendu HTML et texte commun au test, à la prévisualisation et aux campagnes.
export const CONSENT_VERSION = "lbv-newsletter-2026-12-v1";
export const CONSENT_TEXT = "Je souhaite recevoir par email les nouveautés et les actualités de La Baie Vitrée. Je peux me désinscrire à tout moment.";
export const UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";
export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Ne laisse jamais une donnée éditoriale insérer une variable de contact Resend.
const h = value => escapeHtml(value).replace(/[{}]/g, c=>c==="{"?"&#123;":"&#125;");
const plain = value => String(value ?? "").replace(/\{\{\{|\}\}\}/g, "");
export function safeHttps(value, origin) {
  try { const s=String(value || ""); const u=new URL(s.startsWith("/")&&!s.startsWith("//")?origin+s:s); return u.protocol==="https:"&&!u.username&&!u.password?u.href:""; } catch {return "";}
}
const button=(href,label)=>`<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#FFB800" style="background:#FFB800;padding:12px 19px;"><a href="${h(href)}" style="font-family:Arial,sans-serif;font-size:14px;color:#0a0a0a;font-weight:bold;text-decoration:none;display:inline-block;">${h(label)} &rarr;</a></td></tr></table>`;
const paragraph = s=>String(s||"").split(/\n\s*\n/).filter(Boolean).map(p=>`<p style="margin:0 0 16px;line-height:1.55;font-size:16px;">${h(p).replace(/\r?\n/g,"<br>")}</p>`).join("");
function shell(origin,content,footer){return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>La Baie Vitrée</title><style>@media only screen and (max-width:480px){.lbv-grid-cell{display:block!important;width:100%!important;padding-left:0!important;padding-right:0!important;}}</style></head><body style="margin:0;padding:0;background:#e8e7e2;font-family:Arial,Helvetica,sans-serif;color:#131313;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#e8e7e2"><tr><td align="center" style="padding:18px 10px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background:#fff;" bgcolor="#ffffff"><tr><td bgcolor="#0a0a0a" style="background:#0a0a0a;padding:25px 26px;color:#fff;"><a href="${h(origin)}" style="color:#fff;font-family:Arial,sans-serif;font-weight:900;letter-spacing:-1.8px;font-size:30px;line-height:.91;text-decoration:none;">LA BAIE<br>VITRÉE.</a><div style="font-size:12px;margin-top:12px;color:#ffb800;">Le cinéma indépendant, à portée de fenêtre.</div></td></tr><tr><td style="padding:28px 26px 12px;">${content}</td></tr><tr><td bgcolor="#0a0a0a" style="padding:23px 26px;background:#0a0a0a;color:#ddd;font-size:12px;line-height:1.6;">La Baie Vitrée · La Niche Studio<br>46 rue Raspail, 38000 Grenoble<br><a style="color:#fff;" href="${h(origin)}/confidentialite">Confidentialité</a> · <a style="color:#fff;" href="mailto:studiolaniche@gmail.com">Nous contacter</a>${footer}</td></tr></table></td></tr></table></body></html>`;}
export function renderNewsletter({campaign,films=[],origin,test=false}) {
  if(Array.isArray(campaign.blocks))return renderModular({campaign,films,origin,test});
  const subject=(test?"[TEST] ":"")+plain(campaign.sujet);
  const cards=films.map(f=>{
    const link=f.is_published&&f.slug?`${origin}/film/${encodeURIComponent(f.slug)}`:"";
    const image=safeHttps(f.miniature_url,origin)||(/^\d+$/.test(String(f.vimeo_id||""))?`https://vumbnail.com/${f.vimeo_id}.jpg`:"");
    const meta=[f.annee,f.genre,f.duree].filter(Boolean).join(" · ");
    const director=[f.realisateur_1,f.realisateur_2].filter(Boolean).join(" & ");
    const photo=image?`<img src="${h(image)}" alt="${h(f.titre)}" width="568" style="border:0;width:100%;height:auto;max-width:568px;display:block;margin:0 0 13px;">`:"";
    return `<tr><td style="padding:23px 0;border-top:1px solid #d5d5d5;">${link&&photo?`<a href="${h(link)}">${photo}</a>`:photo}<h2 style="font-size:25px;line-height:1.1;letter-spacing:-.7px;margin:0 0 6px;">${h(f.titre)}</h2>${meta?`<p style="font-size:13px;color:#666;margin:0 0 8px;">${h(meta)}</p>`:""}${director?`<p style="font-size:14px;margin:0 0 9px;">${h(director)}</p>`:""}${paragraph(f.synopsis)}${link?button(link,"Voir le film"):'<p style="font-size:13px;color:#666;">Film non publié — aperçu seulement</p>'}</td></tr>`;
  }).join("");
  const intro=`${test?'<p style="background:#fff1bd;padding:9px;font-size:12px;">Aperçu de test · aucune désinscription réelle</p>':''}<h1 style="font-size:38px;line-height:1.02;letter-spacing:-1.6px;margin:0 0 21px;">${h(campaign.titre)}</h1>${paragraph(campaign.introduction)}${cards?`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${cards}</table>`:""}<div style="padding:22px 0;">${button(origin+"/catalogue","Explorer le catalogue")}</div>`;
  const footer=test?'<br><span style="color:#aaa;">Lien de désinscription désactivé dans ce test.</span>':`<br><a href="${UNSUBSCRIBE}" style="color:#ffb800;">Se désinscrire de la newsletter</a>`;
  const text=[test?"TEST — lien de désinscription désactivé":"",plain(campaign.titre),plain(campaign.introduction),...films.map(f=>[plain(f.titre),plain([f.annee,f.genre,f.duree].filter(Boolean).join(" · ")),plain([f.realisateur_1,f.realisateur_2].filter(Boolean).join(" & ")),plain(f.synopsis),f.is_published&&f.slug?`${origin}/film/${encodeURIComponent(f.slug)}`:"Film non publié — aperçu seulement"].filter(Boolean).join("\n")),"Le catalogue : "+origin+"/catalogue","La Baie Vitrée · La Niche Studio, 46 rue Raspail, 38000 Grenoble", "Confidentialité : "+origin+"/confidentialite",test?"":"Se désinscrire : "+UNSUBSCRIBE].filter(Boolean).join("\n\n");
  return {subject,html:shell(origin,intro,footer),text};
}

// Composition modulaire : tables et styles inline compatibles email.
function filmCard(f,origin,b,compact=false) {
  const link=f.is_published&&f.slug?origin+"/film/"+encodeURIComponent(f.slug):"";
  const image=safeHttps(f.miniature_url,origin)||(/^\d+$/.test(String(f.vimeo_id||""))?"https://vumbnail.com/"+f.vimeo_id+".jpg":"");
  const meta=[f.annee,f.genre,f.duree].filter(Boolean).join(" · ");
  const director=[f.realisateur_1,f.realisateur_2].filter(Boolean).join(" & ");
  const photo=!compact&&image?`<img src="${h(image)}" alt="${h(f.titre)}" style="border:0;width:100%;height:auto;display:block;margin:0 0 12px;">`:"";
  const label=b.film_button||"Voir le film";
  return `${photo&&link?`<a href="${h(link)}">${photo}</a>`:photo}<h3 style="font-size:${compact?19:24}px;line-height:1.15;margin:0 0 8px;">${h(f.titre)}</h3>${meta?`<p style="font-size:13px;color:#666;margin:0 0 6px;">${h(meta)}</p>`:""}${director?`<p style="font-size:14px;margin:0 0 9px;">${h(director)}</p>`:""}${b.show_synopsis?paragraph(f.synopsis):""}${link?button(link,label):'<p style="color:#666;font-size:13px;">Film non publié — aperçu seulement</p>'}`;
}
function renderModular({campaign,films,origin,test}){
  const filmMap=new Map(films.map(f=>[f.id,f]));
  const segments=campaign.blocks.map(b=>{
    const members=(b.film_ids||[]).map(id=>filmMap.get(id)).filter(Boolean);
    const image=safeHttps(b.image,origin);
    const href=safeHttps(b.button_url,origin);
    const pic=image?`<img src="${h(image)}" alt="${h(b.alt)}" width="568" style="display:block;width:100%;height:auto;border:0;margin:0 0 16px;">`:"";
    let cards="";
    if(members.length){
      if(b.layout==="grid"&&b.type!=="featured"){
        let rows="";
        for(let i=0;i<members.length;i+=2){
          rows+=`<tr><td class="lbv-grid-cell" width="50%" valign="top" style="padding:0 8px 20px 0;">${filmCard(members[i],origin,b)}</td>${members[i+1]?`<td class="lbv-grid-cell" width="50%" valign="top" style="padding:0 0 20px 8px;">${filmCard(members[i+1],origin,b)}</td>`:'<td class="lbv-grid-cell" width="50%"></td>'}</tr>`;
        }
        cards=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows}</table>`;
      }else cards=members.map(f=>`<div style="padding:0 0 22px;">${filmCard(f,origin,b,b.layout==="compact")}</div>`).join("");
    }
    const title=b.title?`<h2 style="margin:0 0 12px;font-size:26px;line-height:1.1;letter-spacing:-.6px;">${h(b.title)}</h2>`:"";
    const copy=b.type==="citation"?`<blockquote style="border-left:3px solid #ffb800;margin:0 0 16px;padding:0 0 0 15px;font-size:20px;font-style:italic;line-height:1.5;">${h(b.text).replace(/\r?\n/g,"<br>")}</blockquote>`:paragraph(b.text);
    const content=title+pic+copy+cards+(href&&b.button_label?button(href,b.button_label):"");
    const color=b.type==="dons"?"#f2eee4":"#ffffff";
    return {html:content?`<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td bgcolor="${color}" style="background:${color};padding:${b.type==="dons"?"23px 18px":"22px 0"};border-top:1px solid #d5d5d5;">${content}</td></tr></table>`:"",text:[plain(b.title),plain(b.text),image?plain(b.alt)+" — "+image:"",...members.map(f=>[plain(f.titre),plain([f.annee,f.genre,f.duree].filter(Boolean).join(" · ")),plain([f.realisateur_1,f.realisateur_2].filter(Boolean).join(" & ")),b.show_synopsis?plain(f.synopsis):"",f.is_published&&f.slug?origin+"/film/"+encodeURIComponent(f.slug):"Film non publié — aperçu seulement"].filter(Boolean).join("\n")),href&&b.button_label?plain(b.button_label)+" : "+href:""].filter(Boolean).join("\n\n")};
  });
  const title=`<h1 style="font-size:38px;line-height:1.02;letter-spacing:-1.6px;margin:0 0 21px;">${h(campaign.titre)}</h1>`;
  const content=(test?'<p style="background:#fff1bd;padding:9px;font-size:12px;">Aperçu de test · aucune désinscription réelle</p>':"")+title+segments.map(s=>s.html).join("");
  const footer=test?'<br><span style="color:#aaa;">Lien de désinscription désactivé dans ce test.</span>':`<br><a href="${UNSUBSCRIBE}" style="color:#ffb800;">Se désinscrire de la newsletter</a>`;
  return {subject:(test?"[TEST] ":"")+plain(campaign.sujet),html:shell(origin,content,footer),text:[test?"TEST — lien de désinscription désactivé":"",plain(campaign.titre),...segments.map(s=>s.text),"La Baie Vitrée · La Niche Studio, 46 rue Raspail, 38000 Grenoble","Confidentialité : "+origin+"/confidentialite",test?"":"Se désinscrire : "+UNSUBSCRIBE].filter(Boolean).join("\n\n")};
}
export function confirmationMail(origin,link){
  return {subject:"Confirmez votre inscription à La Baie Vitrée",html:shell(origin,`<h1 style="font-size:32px;line-height:1.05;margin:0 0 18px;">Gardez la fenêtre ouverte.</h1>${paragraph("Une demande d’inscription à la newsletter de La Baie Vitrée a été faite avec cette adresse. Pour recevoir les prochaines nouveautés et actualités, confirmez votre choix. Le lien expire après 24 heures.")}${button(link,"Confirmer mon inscription")}<p style="font-size:13px;color:#555;line-height:1.5;margin:20px 0;">Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : aucune inscription ne sera effectuée.</p>`,""),text:`${CONSENT_TEXT}\n\nConfirmez en ouvrant ${link} (valable 24 heures).\n\nSi vous n'êtes pas à l'origine de la demande, ignorez ce message.`};
}
