import { useId, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { newsletterApi } from "../lib/newsletterApi";
import { CONSENT_TEXT } from "../lib/newsletterTemplates";

export default function NewsletterSignup(){
  const { pathname }=useLocation();
  const uid=useId();const [email,setEmail]=useState("");const [consent,setConsent]=useState(false);const [website,setWebsite]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState(false);
  async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setError(false);setMessage("");try{const result=await newsletterApi("subscribe",{email,consent,website});setMessage(result.message);setEmail("");setConsent(false);}catch(err){setError(true);setMessage(err.message);}finally{setBusy(false);}}
  if(import.meta.env.VITE_NEWSLETTER_SHOW_FORM!=="true"||/^\/(admin|login|mon-espace)(\/|$)/.test(pathname))return null;
  return <section aria-labelledby={`${uid}-title`} className="border-b border-white/20 py-10 md:py-14" style={{fontFamily:'"Space Grotesk", sans-serif'}}>
    <div className="grid items-start gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16">
      <div><h2 id={`${uid}-title`} className="text-[clamp(2rem,4vw,3.8rem)] font-bold leading-[0.94] tracking-[-0.06em] text-white">Gardez la fenêtre<br className="hidden sm:block" /> ouverte.</h2><p className="mt-4 max-w-md text-sm leading-relaxed text-white/65 md:text-base">Recevez les nouvelles programmations, les courts métrages et les actualités de La Baie Vitrée.</p></div>
      <form onSubmit={submit} className="space-y-4">
        <label htmlFor={`${uid}-email`} className="block text-sm font-medium text-white">Votre adresse email</label>
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-0"><input id={`${uid}-email`} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.fr" className="min-w-0 flex-1 border border-white/30 bg-transparent px-4 py-3.5 text-white outline-none focus:border-[#FFB800]"/><button type="submit" disabled={busy||!consent} className="bg-[#FFB800] px-5 py-3.5 font-bold text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">{busy?"Envoi…":"S’inscrire →"}</button></div>
        <div className="hidden" aria-hidden="true"><label htmlFor={`${uid}-website`}>Site web</label><input id={`${uid}-website`} tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></div>
        <label className="flex items-start gap-3 text-xs leading-relaxed text-white/75"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#FFB800]"/><span>{CONSENT_TEXT} <Link to="/confidentialite#newsletter" className="underline underline-offset-2 hover:text-white">Confidentialité</Link>.</span></label>
        {message&&<p role={error?"alert":"status"} className={`text-sm leading-relaxed ${error?"text-red-300":"text-[#FFB800]"}`}>{message}</p>}
      </form>
    </div>
  </section>;
}
