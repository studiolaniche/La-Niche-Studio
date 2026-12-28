// Exécuter depuis la racine du dépôt. Ne remplace jamais les fichiers existants.
// Sans --apply, vérifie les points d'insertion et affiche uniquement les changements.
import fs from "node:fs";
const files={main:"src/main.jsx",admin:"src/pages/Admin.jsx",app:"src/App.jsx",privacy:"src/pages/Confidentialite.jsx"};
const original=Object.fromEntries(Object.entries(files).map(([k,p])=>[k,fs.readFileSync(p,"utf8")]));
const next={...original};
function insert(s,anchor,addition,where="after"){
  const m=anchor.exec(s);if(!m)throw new Error(`Point d’insertion absent : ${anchor}`);const i=where==="before"?m.index:m.index+m[0].length;return s.slice(0,i)+addition+s.slice(i);
}
function once(s,needle,fn){return s.includes(needle)?s:fn(s);}
next.main=once(next.main,'import AdminNewsletter ',s=>insert(s,/import AdminProgrammation[^\n]*\n/,'import AdminNewsletter from "./pages/AdminNewsletter.jsx";\nimport NewsletterConfirm from "./pages/NewsletterConfirm.jsx";\n'));
next.main=once(next.main,'path: "admin/newsletter"',s=>insert(s,/\{\s*path:\s*["']admin\/programmation["'][^\n]*\n/,'      { path: "admin/newsletter", element: <AdminNewsletter /> },\n'));
next.main=once(next.main,'path: "/newsletter/confirmer"',s=>insert(s,/const router\s*=\s*createBrowserRouter\(\[\s*\n/,'  { path: "/newsletter/confirmer", element: <NewsletterConfirm /> },\n'));
next.admin=once(next.admin,'to="/admin/newsletter"',s=>insert(s,/<Link\s+to="\/admin\/programmation"[\s\S]*?<\/Link>/,`\n\n          <Link to="/admin/newsletter" className="rounded-full border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:border-[#FFB800] hover:text-[#FFB800]">Newsletter</Link>`));
next.app=once(next.app,'import NewsletterSignup ',s=>'import NewsletterSignup from "./components/NewsletterSignup.jsx";\n'+s);
next.app=once(next.app,'<NewsletterSignup />',s=>insert(s,/<footer\b[^>]*>/,`\n        <div className="mx-auto max-w-[1600px] px-5 md:px-10">\n          <NewsletterSignup />\n        </div>`));
const article=`  {
    id: "newsletter",
    title: "Newsletter",
    paragraphs: [
      "Vous pouvez choisir de recevoir par email les nouveautés, les programmations et les actualités de La Baie Vitrée. La fréquence des envois varie selon l’actualité. L’inscription est facultative et indépendante de Ma fenêtre, de la curation et des relations avec les ayants droit.",
      "Le traitement repose sur votre consentement. Nous recueillons votre adresse email et une preuve de votre choix (dates de demande et de confirmation, version de la mention d’accord et empreinte pseudonymisée de l’adresse). Une confirmation par email est nécessaire avant l’inscription. Des empreintes techniques à durée limitée servent à prévenir les inscriptions abusives, sur le fondement de notre intérêt légitime à sécuriser le service. Un lien de confirmation expire après 24 heures.",
      "Resend gère la diffusion, la liste des abonnés, les désinscriptions et les informations techniques de livraison. L’adresse est conservée pour l’envoi jusqu’à votre désinscription ; une information de désinscription et des éléments de preuve peuvent rester conservés pour respecter votre choix et démontrer la licéité des envois, pendant la durée nécessaire à ces finalités. Les données de demande non confirmée et de limitation des abus sont nettoyées régulièrement.",
      "Vous pouvez retirer votre consentement à tout moment grâce au lien de désinscription de chaque newsletter, ou par email à studiolaniche@gmail.com. Votre retrait n’affecte pas la licéité des envois antérieurs. Aucun compte n’est nécessaire.",
    ],
    externalLinks: [{ label: "Politique de confidentialité de Resend", href: "https://resend.com/legal/privacy-policy" }],
  },\n`;

next.privacy=once(next.privacy,'["Newsletter",',s=>{
  const paragraphs = [...article.matchAll(/^\s{6}"(.*)",$/gm)]
    .map(m => m[1]);

  if (paragraphs.length !== 4) {
    throw new Error("Article newsletter incomplet");
  }

  return insert(
    s,
    /\n\];/,
    "\n  " + JSON.stringify(["Newsletter", paragraphs.join(" ")]) + ",",
    "before"
  );
});

next.privacy=once(next.privacy,"Resend (emails",s=>
  s.replace(
    "Formspree (formulaire) et HelloAsso (dons)",
    "Formspree (formulaire), Resend (emails de programmation, newsletter et gestion des désinscriptions) et HelloAsso (dons)"
  )
);

next.privacy=once(next.privacy,"https://resend.com/legal/privacy-policy",s=>
  insert(s,/const links = \{\s*\n/,
    '  14: ["Politique de confidentialité de Resend", "https://resend.com/legal/privacy-policy"],\n'
  )
);

const changed=Object.keys(files).filter(k=>original[k]!==next[k]);
for(const k of changed)console.log(`${process.argv.includes("--apply")?"Modification":"À modifier"} : ${files[k]}`);
if(process.argv.includes("--apply")){for(const k of changed)fs.writeFileSync(files[k],next[k]);console.log("Intégration terminée. Vérifiez git diff puis npm run build.");}else console.log("Aucun fichier modifié. Relancer avec --apply après vérification.");
