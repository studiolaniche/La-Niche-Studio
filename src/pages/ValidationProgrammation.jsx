import { useEffect, useState } from "react";
import { formatDateFR } from "../lib/programmationTemplates";

async function request(action, token, body = {}, signal) {
  const response = await fetch("/api/programmation", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    signal,
    body: JSON.stringify({ action, token, ...body }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "La validation n’est pas disponible pour le moment.");
  return result;
}

export default function ValidationProgrammation() {
  // Les fragments URL ne transitent pas dans les requêtes HTTP.
  const [token] = useState(() => window.location.hash.slice(1));
  const [selection, setSelection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = "Validation de la programmation — La Baie Vitrée";
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setError("Lien de validation invalide. Contactez La Niche Studio.");
      setLoading(false);
    } else {
      request("review-read", token, {}, controller.signal)
        .then(result => { if (!controller.signal.aborted) setSelection(result); })
        .catch(e => { if (!controller.signal.aborted) setError(e.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => { controller.abort(); meta.remove(); document.title = previousTitle; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    if (busy || !decision || !selection?.ouvert || (decision === "modifications_demandees" && !commentaire.trim())) return;
    if (!window.confirm(decision === "approuvee" ? "Confirmer l’approbation de cette sélection ?" : "Envoyer votre demande de modifications ?")) return;
    setBusy(true);
    setError("");
    try {
      setSelection(await request("review-respond", token, { decision, commentaire }));
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-black text-white" style={{fontFamily:'"Space Grotesk",sans-serif'}}>
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-9 sm:px-8 sm:pt-14">
        <a href="/" className="inline-block text-2xl font-bold uppercase leading-[0.88] tracking-[-0.06em]" aria-label="La Baie Vitrée — accueil">LA BAIE<br/>VITRÉE</a>
        <div className="mt-12 border-b border-white/20 pb-8">
          <h1 className="text-[clamp(2rem,7vw,4.5rem)] font-bold leading-[0.95] tracking-[-0.05em]">
            {selection?.titre || "Validation de la programmation"}
          </h1>
          {selection && <p className="mt-4 text-white/65">Diffusion prévue le {formatDateFR(selection.date_diffusion)}</p>}
        </div>
        {loading && <p role="status" className="mt-8 text-white/60">Chargement de la sélection…</p>}
        {error && <p role="alert" className="mt-6 border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</p>}
        {selection && (
          <>
            {selection.nom && <p className="mt-8 text-lg">Bonjour {selection.nom},</p>}
            {selection.notes && <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed text-white/75">{selection.notes}</p>}
            <section className="mt-10">
              <h2 className="text-xl font-bold">Les films</h2>
              {selection.films.map(film => (
                <article key={film.id} className="border-b border-white/15 py-6">
                  <h3 className="text-2xl font-semibold leading-tight">{film.titre}</h3>
                  <p className="mt-1 text-sm text-white/55">{[film.realisateurs,film.annee,film.genre,film.duree].filter(Boolean).join(" · ")}</p>
                  {film.synopsis && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/75 sm:text-base">{film.synopsis}</p>}
                  {film.lien && <a href={film.lien} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-[44px] items-center border border-[#FFB800] px-4 font-bold text-[#FFB800] hover:bg-[#FFB800] hover:text-black">Visionner le film ↗</a>}
                  {!film.lien && <p className="mt-3 text-sm text-white/45">Lien de visionnage indisponible.</p>}
                </article>
              ))}
            </section>
            {selection.decision ? (
              <div role="status" className="mt-10 border border-[#00C49A]/50 bg-[#00C49A]/10 p-6">
                <h2 className="text-2xl font-bold">Merci pour votre retour !</h2>
                <p className="mt-2 text-sm text-white/70">{selection.decision === "approuvee" ? "Votre approbation a bien été enregistrée." : "Votre demande de modifications a été transmise."}</p>
                {selection.commentaire && <p className="mt-4 whitespace-pre-wrap break-words text-sm">{selection.commentaire}</p>}
              </div>
            ) : selection.ouvert ? (
              <form onSubmit={submit} className="mt-10 space-y-5">
                <fieldset disabled={busy}>
                  <legend className="mb-4 text-2xl font-bold">Votre avis</legend>
                  {[
                    ["approuvee","J’approuve cette programmation"],
                    ["modifications_demandees","Je souhaite des modifications"],
                  ].map(([value,label])=>(
                    <label key={value} className={"mb-2 flex min-h-[52px] cursor-pointer items-center gap-3 border p-4 "+(decision===value?"border-[#FFB800] bg-[#FFB800]/10":"border-white/20")}>
                      <input type="radio" name="decision" value={value} checked={decision===value} onChange={()=>setDecision(value)} className="accent-[#FFB800]" />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
                <label className="block text-sm font-medium">
                  Commentaire {decision === "modifications_demandees" ? "(requis)" : "(facultatif)"}
                  <textarea rows={5} maxLength={4000} value={commentaire} onChange={e=>setCommentaire(e.target.value)}
                    required={decision==="modifications_demandees"} disabled={busy} className="mt-2 w-full border border-white/20 bg-white/5 px-4 py-3 outline-none focus:border-[#FFB800]" />
                </label>
                <button disabled={busy||!decision||(decision==="modifications_demandees"&&!commentaire.trim())} className="w-full bg-[#FFB800] px-4 py-4 font-bold text-black disabled:opacity-40">{busy?"Envoi…":"Envoyer ma réponse"}</button>
              </form>
            ) : <p className="mt-10 border border-white/20 p-5 text-white/75">La validation de cette version est terminée.</p>}
          </>
        )}
        <p className="mt-10 text-sm text-white/50">Une question ? <a href="mailto:studiolaniche@gmail.com" className="underline underline-offset-4">Contactez La Niche Studio</a>.</p>
      </div>
    </main>
  );
}
