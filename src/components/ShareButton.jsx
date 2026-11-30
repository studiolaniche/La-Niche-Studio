import { useState } from "react";

export default function ShareButton({ title }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + window.location.pathname;
  const text = `${title} — à découvrir sur La Baie Vitrée`;
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const links = [
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`],
    ["X / Twitter", `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
    ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`],
    ["Par mail", `mailto:?subject=${t}&body=${encodeURIComponent(text + "\n" + url)}`],
  ];
  async function share() {
    if (open) { setOpen(false); return; }
    setCopied(false);
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); return; }
      catch (error) { if (error.name === "AbortError") return; }
    }
    setOpen(true);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setCopied(false); }
  }
  return (
    <div className="relative flex flex-col justify-center" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <button type="button" onClick={share} aria-expanded={open} className="flex h-full min-h-[56px] items-center justify-center gap-3 border border-white/30 px-5 py-3 font-semibold transition-colors hover:bg-white hover:text-black focus-visible:outline focus-visible:outline-2">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>
        Partager
      </button>
      {open && <div className="absolute right-0 top-full z-30 mt-2 w-full min-w-[240px] max-w-[calc(100vw-2rem)] border border-white/30 bg-black p-4 text-white shadow-xl sm:w-72">
        <div className="mb-3 flex items-center justify-between gap-4"><h2 className="font-bold">Partager ce film</h2><button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="p-2 text-xl">×</button></div>
        {links.map(([label, href]) => <a key={label} href={href} target={label === "Par mail" ? undefined : "_blank"} rel="noopener noreferrer" className="flex justify-between border-t border-white/20 py-3 text-sm hover:text-[#FFB800]">{label}<span aria-hidden="true">↗</span></a>)}
        <button type="button" onClick={copy} className="mt-2 w-full bg-white px-3 py-3 text-sm font-bold text-black">{copied ? "Lien copié !" : "Copier le lien"}</button>
        <input aria-label="Lien du film à copier manuellement" readOnly value={url} onFocus={e => e.target.select()} className="mt-2 w-full border border-white/30 bg-black p-2 text-xs" />
        <span role="status" className="sr-only">{copied ? "Lien copié" : ""}</span>
      </div>}
    </div>
  );
}
