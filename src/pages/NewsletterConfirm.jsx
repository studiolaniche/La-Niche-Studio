import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { newsletterApi } from "../lib/newsletterApi";
import { CONSENT_TEXT } from "../lib/newsletterTemplates";
export default function NewsletterConfirm(){
  const [token,setToken]=useState(()=>window.location.hash.slice(1));const [state,setState]=useState("ready");const [message,setMessage]=useState("");
  useEffect(()=>{window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);},[]);
  const valid=/^[a-zA-Z0-9_-]{43}$/.test(token);
  async function confirm() {
    if (!valid || state !== "ready") return;
    setState("busy");
    try {
      const r = await newsletterApi("confirm", { token });
      // Ne mémoriser ce choix qu'après une confirmation réellement acceptée.
      // Aucun email ni jeton n'est conservé dans le navigateur.
      try {
        window.localStorage.setItem("lbv.newsletter.confirmed", "true");
      } catch {
        // Une confirmation réussie reste valide si le stockage est bloqué.
      }
      setMessage(r.message);
      setToken("");
      setState("done");
    } catch (e) {
      setMessage(e.message);
      setState("error");
    }
  }
  return <main className="flex min-h-[100dvh] flex-col bg-black px-6 py-10 text-white" style={{fontFamily:'"Space Grotesk", sans-serif'}}><Link to="/" className="w-fit text-xl font-bold leading-none tracking-tight">LA BAIE<br/>VITRÉE.</Link><div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-16"><h1 className="text-[clamp(3rem,8vw,5.5rem)] font-bold leading-[0.93] tracking-[-0.065em]">{state==="done"?"Bienvenue.":"Gardez la fenêtre ouverte."}</h1>{state==="done"?<><p role="status" className="mt-6 text-lg text-white/80">{message}</p><Link to="/catalogue" className="mt-8 w-fit bg-[#FFB800] px-6 py-3 font-bold text-black">Explorer le catalogue →</Link></>:state==="error"||!valid?<><p role="alert" className="mt-6 text-white/80">{message||"Lien absent, expiré ou invalide."}</p><Link to="/" className="mt-8 w-fit border border-white px-5 py-3">Retour à l’accueil ↗</Link></>:<><p className="mt-6 leading-relaxed text-white/70">{CONSENT_TEXT}</p><button disabled={state==="busy"} onClick={confirm} className="mt-8 w-fit bg-[#FFB800] px-6 py-4 font-bold text-black disabled:opacity-50">{state==="busy"?"Confirmation…":"Confirmer mon inscription →"}</button><Link to="/confidentialite" className="mt-5 w-fit text-sm text-white/60 underline">Politique de confidentialité</Link></>}</div></main>;
}
