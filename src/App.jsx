import NewsletterSignup from "./components/NewsletterSignup.jsx";
import { useEffect, useRef, useState } from "react";
import { Outlet, Link, NavLink, useLocation, useNavigationType } from "react-router-dom";

const navigation = [
  { to: "/nouveautes", label: "Nouveautés" },
  { to: "/catalogue", label: "Catalogue" },
  { to: "/constellation", label: "La Constellation" },
  { to: "/a-propos", label: "À propos" },
];

function WindowIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="h-5 w-5 shrink-0"
    >
      <rect x="3" y="3" width="18" height="18" />
      <path d="M12 3V21M3 12H21" />
    </svg>
  );
}

const mobileMenu = [
  { to: "/actualites", label: "Actualités" },
  { to: "/participer", label: "Participer" },
  { to: "/participer#soutenir", label: "Soutenir la plateforme" },
  { to: "/a-propos", label: "À propos" },
];

function MobileBottomNav({ onNavigate }) {
  const items = [
    { to: "/", label: "Accueil", icon: <><path d="m3 10 9-7 9 7v11H3z"/><path d="M9 21v-7h6v7"/></> },
    { to: "/catalogue", label: "Films", icon: <><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/></> },
    { to: "/constellation", label: "Constellation", icon: <><path d="m5 17 6-12 8 8-14 4M11 5l2 15"/><circle cx="5" cy="17" r="2" fill="currentColor"/><circle cx="11" cy="5" r="2" fill="currentColor"/><circle cx="19" cy="13" r="2" fill="currentColor"/><circle cx="13" cy="20" r="1.5" fill="currentColor"/></> },
    { to: "/fenetre", label: "Ma fenêtre", icon: <><rect x="3" y="3" width="18" height="18"/><path d="M12 3v18M3 12h18"/></> },
  ];
  const { pathname } = useLocation();
  return <nav className="lbv-mobile-bottom-nav md:hidden" aria-label="Navigation principale mobile">
    {items.map(item => {
      const active = pathname === item.to || (item.to === "/catalogue" && pathname === "/nouveautes");
      return <Link key={item.to} to={item.to} onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`lbv-mobile-tab ${active ? "lbv-mobile-tab-active" : ""}`}>
        <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{item.icon}</svg>
        <span>{item.label}</span>
      </Link>;
    })}
  </nav>;
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [newsletterRequest, setNewsletterRequest] = useState(0);
  const menuButtonRef = useRef(null);
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const showBottomNav = !/^\/(film|admin|login|mon-espace|newsletter)(\/|$)/.test(pathname);
  const showNewsletterMenu = import.meta.env.VITE_NEWSLETTER_SHOW_FORM === "true" &&
    !/^\/(admin|login|mon-espace|constellation|newsletter)(\/|$)/.test(pathname);

  useEffect(() => { setMenuOpen(false); }, [pathname, hash]);
  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches || navigationType === "POP") return;
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) { target.scrollIntoView({ block: "start" }); return; }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash, navigationType]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = event => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const navClass = ({ isActive }) =>
    `transition-colors ${
      isActive
        ? "text-[#FFB800]"
        : "text-white/80 hover:text-white"
    }`;

  return (
    <div
      className={`flex min-h-screen flex-col overflow-x-hidden bg-black text-white ${showBottomNav ? "lbv-mobile-shell" : ""}`}
      style={{ fontFamily: '"Space Grotesk", sans-serif' }}
    >
      {/* Header */}

      <header className="lbv-site-header sticky top-0 z-50 border-b border-white/20 bg-black">
        <div className="lbv-site-header-inner mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-5 py-4 md:px-10">

          {/* Identité */}

          <Link
            to="/"
            onClick={closeMenu}
            aria-label="La Baie Vitrée — Accueil"
            className="shrink-0 text-[19px] font-bold uppercase leading-[0.88] tracking-[-0.06em] md:text-[23px]"
          >
            LA BAIE
            <br />
            VITRÉE
          </Link>

          {/* Navigation desktop */}

          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-7 text-sm font-medium lg:flex"
          >
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={navClass}
              >
                {item.label}
              </NavLink>
            ))}

            <NavLink
              to="/participer"
              className={navClass}
            >
              Participer
            </NavLink>
          </nav>

          {/* Ma fenêtre et menu mobile */}

          <div className="flex items-center gap-4">
            <NavLink
              to="/fenetre"
              onClick={closeMenu}
              className={({ isActive }) =>
                `hidden md:flex items-center gap-2 border px-3 py-2 text-xs font-bold transition-colors md:px-4 md:text-sm ${
                  isActive
                    ? "border-[#FFB800] bg-[#FFB800] text-black"
                    : "border-[#FFB800] text-[#FFB800] hover:bg-[#FFB800] hover:text-black"
                }`
              }
            >
              <WindowIcon />
              Ma fenêtre
            </NavLink>

            <button
              type="button"
              ref={menuButtonRef}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={
                menuOpen ? "Fermer le menu" : "Ouvrir le menu"
              }
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="lbv-menu-button flex items-center gap-2 text-xs font-bold uppercase lg:hidden"
            >
              <span className="hidden sm:inline">
                {menuOpen ? "Fermer" : "Menu"}
              </span>

              <span
                aria-hidden="true"
                className="relative block h-5 w-6"
              >
                <span
                  className={`absolute left-0 top-[5px] h-px w-6 bg-white transition-transform ${
                    menuOpen
                      ? "translate-y-[5px] rotate-45"
                      : ""
                  }`}
                />

                <span
                  className={`absolute left-0 top-[15px] h-px w-6 bg-white transition-transform ${
                    menuOpen
                      ? "-translate-y-[5px] -rotate-45"
                      : ""
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Navigation mobile */}

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Navigation mobile"
            className="border-t border-white/20 bg-black px-5 pb-8 pt-4 lg:hidden"
          >
            <div className="md:hidden">
              {mobileMenu.map(item => <Link key={item.to} to={item.to} onClick={closeMenu} className="lbv-mobile-menu-link">{item.label}<span aria-hidden="true">↗</span></Link>)}
              {showNewsletterMenu && <button type="button" aria-haspopup="dialog" className="lbv-mobile-menu-link w-full text-left" onClick={() => { closeMenu(); setNewsletterRequest(n => n + 1); }}>Newsletter<span aria-hidden="true">↗</span></button>}
              <a href="mailto:studiolaniche@gmail.com" className="lbv-mobile-menu-link">Contact<span aria-hidden="true">↗</span></a>
              {!showBottomNav && [
                { to: "/catalogue", label: "Films" },
                { to: "/constellation", label: "Constellation" },
                { to: "/fenetre", label: "Ma fenêtre" }
              ].map(item => <Link key={item.to} to={item.to} onClick={closeMenu} className="lbv-mobile-menu-link">{item.label}<span aria-hidden="true">↗</span></Link>)}
            </div>
            <div className="hidden md:block">
            {[
              { to: "/", label: "Accueil" },
              ...navigation,
              { to: "/participer", label: "Participer" },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `flex items-center justify-between border-b border-white/20 py-5 text-3xl font-bold tracking-tight ${
                    isActive
                      ? "text-[#FFB800]"
                      : "text-white"
                  }`
                }
              >
                {item.label}

                <span
                  aria-hidden="true"
                  className="text-xl font-normal"
                >
                  ↗
                </span>
              </NavLink>
            ))}
            </div>
          </nav>
        )}
      </header>

      {/* Contenu principal */}

      <main className="flex-1">
        <Outlet />
      </main>

      {showBottomNav && <MobileBottomNav onNavigate={closeMenu} />}

      {/* Footer */}

      <footer className="border-t border-white/20 bg-black">
        <div className="mx-auto max-w-[1600px] px-5 md:px-10">
          <NewsletterSignup menuOpen={menuOpen} menuRequest={newsletterRequest} menuButtonRef={menuButtonRef} />
        </div>
        <div className="mx-auto max-w-[1600px] px-5 md:px-10">

          {/* Partie principale */}

          <div className="hidden gap-12 py-12 md:grid md:grid-cols-[2fr_1fr_1fr] md:py-16">

            {/* Identité de la plateforme */}

            <div>
              <Link
                to="/"
                onClick={closeMenu}
                className="inline-block text-[clamp(2.5rem,5vw,5rem)] font-bold uppercase leading-[0.88] tracking-[-0.065em]"
              >
                LA BAIE
                <br />
                VITRÉE
              </Link>

              <p className="mt-5 max-w-sm text-base leading-relaxed text-white/65">
                Une fenêtre sur le cinéma indépendant.
              </p>

              <p className="mt-2 text-sm text-white/50">
                Un projet porté par La Niche Studio.
              </p>
            </div>

            {/* Navigation */}

            <div className="flex flex-col items-start gap-3">
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-white/40">
                Explorer
              </h2>

              <Link
                to="/catalogue"
                className="hover:text-[#FFB800]"
              >
                Catalogue ↗
              </Link>

              <Link
                to="/nouveautes"
                className="hover:text-[#FFB800]"
              >
                Nouveautés ↗
              </Link>

              <Link
                to="/constellation"
                className="hover:text-[#FFB800]"
              >
                La Constellation ↗
              </Link>

              <Link
                to="/fenetre"
                className="hover:text-[#FFB800]"
              >
                Ma fenêtre ↗
              </Link>

              <Link
                to="/a-propos"
                className="hover:text-[#FFB800]"
              >
                À propos ↗
              </Link>
            </div>

            {/* Association */}

            <div className="flex flex-col items-start gap-3">
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-white/40">
                La plateforme
              </h2>

              <p className="max-w-xs text-sm leading-relaxed text-white/65">
                Indépendante, associative et accessible
                gratuitement.
              </p>

              <Link
                to="/participer"
                className="border-b border-[#FFB800] pb-1 font-bold text-[#FFB800] transition-colors hover:text-white"
              >
                Participer ↗
              </Link>

              <a
                href="mailto:studiolaniche@gmail.com"
                className="text-sm text-white/70 hover:text-white"
              >
                Nous contacter ↗
              </a>
            </div>
          </div>

          {/* Informations légales */}

          <div className="lbv-mobile-footer flex flex-col gap-5 border-t border-white/20 py-6 text-xs text-white/50 lg:flex-row lg:items-center lg:justify-between">

            <p>
              © {new Date().getFullYear()} La Niche Studio
              — Association loi 1901
            </p>

            <nav
              aria-label="Informations légales"
              className="flex flex-wrap gap-x-5 gap-y-3"
            >
              <Link
                to="/cgu"
                className="transition-colors hover:text-white"
              >
                CGU
              </Link>

              <Link
                to="/mentions-legales"
                className="transition-colors hover:text-white"
              >
                Mentions légales
              </Link>

              <Link
                to="/confidentialite"
                className="transition-colors hover:text-white"
              >
                Politique de confidentialité
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
