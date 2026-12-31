import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { newsletterApi } from "../lib/newsletterApi";
import { CONSENT_TEXT } from "../lib/newsletterTemplates";

const POPUP_DELAY = 5000;
const MOBILE_POPUP_DELAY = 3000;
const DAY = 24 * 60 * 60 * 1000;
const DISMISS_FOR = 5 * DAY;
const STORAGE_KEY = "lbv.newsletter.dismissedUntil.v3";
const PREVIOUS_STORAGE_KEY = "lbv.newsletter.dismissedUntil.v2";
const LEGACY_STORAGE_KEY = "lbv.newsletter.dismissedUntil";
const CONFIRMED_KEY = "lbv.newsletter.confirmed";

function hasConfirmed() {
  try {
    return window.localStorage.getItem(CONFIRMED_KEY) === "true";
  } catch {
    return false;
  }
}

function isDismissed() {
  try {
    if (hasConfirmed()) return true;
    const current = window.localStorage.getItem(STORAGE_KEY);
    const previous = window.localStorage.getItem(PREVIOUS_STORAGE_KEY);
    // Garder le jour du dernier refus : 7 ou 30 jours deviennent 5 jours.
    const until = current !== null
      ? Number(current)
      : previous !== null
        ? Number(previous) - 2 * DAY
        : Number(window.localStorage.getItem(LEGACY_STORAGE_KEY)) - 25 * DAY;
    return until > Date.now();
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now() + DISMISS_FOR));
  } catch {
    // Le lien du footer fonctionne aussi lorsque le stockage est indisponible.
  }
}

export default function NewsletterSignup({ menuOpen = false, menuRequest = 0, menuButtonRef } = {}) {
  const { pathname } = useLocation();
  const uid = useId();
  const enabled = import.meta.env.VITE_NEWSLETTER_SHOW_FORM === "true";
  const excluded = /^\/(admin|login|mon-espace|constellation|newsletter)(\/|$)/.test(pathname);
  const [openAt, setOpenAt] = useState(null);
  const [confirmed, setConfirmed] = useState(hasConfirmed);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [entryId, setEntryId] = useState(0);
  const autoShown = useRef(false);
  const manualFocus = useRef(false);
  const triggerRef = useRef(null);
  const openerRef = useRef(null);
  const handledMenuRequest = useRef(menuRequest);
  const closeRef = useRef(null);
  const panelRef = useRef(null);
  const requestInFlight = useRef(false);

  const isOpen = enabled && !excluded && openAt === pathname;
  const showHomeCta = pathname === "/" && !confirmed;
  useEffect(() => {
    const update = () => setConfirmed(hasConfirmed());
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  const dismiss = useCallback(() => {
    rememberDismissal();
    setOpenAt(null);
    autoShown.current = true;
    if (manualFocus.current && openerRef.current?.isConnected) {
      openerRef.current.focus({ preventScroll: true });
    }
    manualFocus.current = false;
  }, []);

  useEffect(() => {
    // Une navigation ferme l’invitation, sans enregistrer un refus.
    setOpenAt(null);
    manualFocus.current = false;
  }, [pathname]);

  useEffect(() => {
    if (!enabled || excluded || pathname !== "/" || menuOpen || autoShown.current || isDismissed()) return;
    let timer;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden || autoShown.current || isDismissed()) return;
      const delay = window.matchMedia("(max-width: 767px)").matches ? MOBILE_POPUP_DELAY : POPUP_DELAY;
      timer = window.setTimeout(() => {
        if (document.hidden || autoShown.current || isDismissed()) return;
        autoShown.current = true;
        setOpenAt("/");
      }, delay);
    }
    schedule();
    // Un onglet ouvert en arrière-plan relance son délai au retour.
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [enabled, excluded, pathname, menuOpen]);

  const openManually = useCallback((opener) => {
    autoShown.current = true;
    manualFocus.current = true;
    openerRef.current = opener;
    setOpenAt(pathname);
    setEntryId(value => value + 1);
  }, [pathname]);

  useEffect(() => {
    if (handledMenuRequest.current === menuRequest) return;
    handledMenuRequest.current = menuRequest;
    if (enabled && !excluded) openManually(menuButtonRef?.current);
  }, [menuRequest, enabled, excluded, openManually, menuButtonRef]);

  useEffect(() => {
    if (!isOpen) return;

    // Une ouverture automatique ne vole pas le focus à la navigation.
    if (manualFocus.current) {
      closeRef.current?.focus({ preventScroll: true });
    }

    function onKeyDown(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (panelRef.current?.contains(document.activeElement)) {
        event.preventDefault();
      }
      dismiss();
    }

    // Si le mail est confirmé dans un autre onglet, masquer l'invitation
    // automatique, sans empêcher une ouverture volontaire par le footer.
    function onStorage(event) {
      if (event.key === CONFIRMED_KEY && event.newValue === "true" && !manualFocus.current) {
        setOpenAt(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("storage", onStorage);
    };
  }, [isOpen, dismiss, entryId]);

  async function submit(event) {
    event.preventDefault();
    if (requestInFlight.current || !consent) return;
    requestInFlight.current = true;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const result = await newsletterApi("subscribe", { email, consent, website });
      setMessage(result.message);
      setEmail("");
      setConsent(false);
      setWebsite("");
      setSubmitted(true);
      rememberDismissal();
    } catch (err) {
      setError(true);
      setMessage(err.message || "Une erreur est survenue. Réessayez plus tard.");
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  if (!enabled || excluded) return null;

  return (
    <>
      <div className={`lbv-newsletter-footer flex items-center justify-between gap-4 border-b border-white/20 py-5 ${showHomeCta ? "lbv-newsletter-cta" : ""}`}>
        <p className="hidden text-sm text-white/65 md:block">Les films et les nouvelles de La Baie Vitrée.</p>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${uid}-panel` : undefined}
          onClick={() => openManually(triggerRef.current)}
          className="shrink-0 text-sm font-bold text-[#FFB800] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFB800]"
        >
          {showHomeCta ? <>
            <span className="lbv-newsletter-cta-label md:hidden">S’inscrire à la newsletter <span aria-hidden="true">→</span></span>
            <span className="hidden md:inline">Newsletter <span aria-hidden="true">↗</span></span>
          </> : <>Newsletter <span aria-hidden="true">↗</span></>}
        </button>
      </div>

      {isOpen && createPortal(
        <section
          ref={panelRef}
          id={`${uid}-panel`}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${uid}-title`}
          className="lbv-newsletter-panel fixed inset-x-3 z-[100] max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain border border-white/20 bg-[#121212] p-5 text-white shadow-[0_12px_42px_rgba(0,0,0,0.65)] sm:left-auto sm:right-6 sm:w-[420px] sm:p-7"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            bottom: "max(0.75rem, env(safe-area-inset-bottom))",
          }}
        >
          <div className="lbv-newsletter-top mb-5 flex items-center justify-between">
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="#FFB800" strokeWidth="1.5" className="h-8 w-8">
              <rect x="3" y="3" width="26" height="26" />
              <path d="M16 3V29M3 16H29" />
            </svg>
            <button
              ref={closeRef}
              type="button"
              aria-label="Fermer la newsletter"
              onClick={dismiss}
              className="grid h-11 w-11 place-items-center text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <h2 id={`${uid}-title`} className="lbv-newsletter-title text-[clamp(2rem,4vw,2.7rem)] font-bold leading-[0.98] tracking-[-0.06em]">
            Gardez la fenêtre ouverte.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            <span className="md:hidden">Les nouveaux films et les actualités de La Baie Vitrée, par email.</span>
            <span className="hidden md:inline">Du cinéma indépendant dans votre boîte mail. Les nouveaux films,
            nos programmations et quelques nouvelles, quand nous avons quelque
            chose à vous raconter.</span>
          </p>

          {submitted ? (
            <div className="mt-6 border-t border-white/20 pt-5">
              <p role="status" className="text-sm leading-relaxed text-[#FFB800]">{message}</p>
              <button type="button" onClick={dismiss} className="mt-5 w-full bg-[#FFB800] px-4 py-3 font-bold text-black hover:bg-white">
                Fermer
              </button>
              <button type="button" onClick={() => { setSubmitted(false); setMessage(""); }} className="mt-4 w-full text-center text-xs text-white/60 underline underline-offset-4 hover:text-white">
                Utiliser une autre adresse
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="lbv-newsletter-form mt-6 space-y-4">
              <div>
                <label htmlFor={`${uid}-email`} className="mb-2 block text-sm font-medium">
                  Votre adresse email
                </label>
                <input
                  id={`${uid}-email`}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="vous@exemple.fr"
                  className="w-full border border-white/30 bg-transparent px-4 py-3 text-base text-white outline-none focus:border-[#FFB800]"
                />
              </div>

              <div className="hidden" aria-hidden="true">
                <label htmlFor={`${uid}-website`}>Site web</label>
                <input id={`${uid}-website`} tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
              </div>

              <div className="flex items-start gap-3 text-xs leading-relaxed text-white/75">
                <input
                  id={`${uid}-consent`}
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#FFB800]"
                />
                <div>
                  <label htmlFor={`${uid}-consent`}>{CONSENT_TEXT}</label>{" "}
                  <Link to="/confidentialite#newsletter" onClick={dismiss} className="underline underline-offset-4 hover:text-white">
                    Confidentialité
                  </Link>.
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !consent}
                className="w-full bg-[#FFB800] px-5 py-3.5 text-sm font-bold text-black transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Envoi…" : "S’inscrire →"}
              </button>

              {message && (
                <p role={error ? "alert" : "status"} className="text-sm leading-relaxed text-red-300">
                  {message}
                </p>
              )}

              <button type="button" onClick={dismiss} className="lbv-newsletter-dismiss block w-full text-center text-xs text-white/65 hover:text-white">
                Une autre fois.
              </button>
            </form>
          )}
        </section>,
        document.body
      )}
    </>
  );
}
