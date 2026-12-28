import NewsletterSignup from "./components/NewsletterSignup.jsx";
import { useState } from "react";
import { Outlet, Link, NavLink } from "react-router-dom";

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

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const navClass = ({ isActive }) =>
    `transition-colors ${
      isActive
        ? "text-[#FFB800]"
        : "text-white/80 hover:text-white"
    }`;

  return (
    <div
      className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white"
      style={{ fontFamily: '"Space Grotesk", sans-serif' }}
    >
      {/* Header */}

      <header className="sticky top-0 z-50 border-b border-white/20 bg-black">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-5 py-4 md:px-10">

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
                `flex items-center gap-2 border px-3 py-2 text-xs font-bold transition-colors md:px-4 md:text-sm ${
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
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={
                menuOpen ? "Fermer le menu" : "Ouvrir le menu"
              }
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex items-center gap-2 text-xs font-bold uppercase lg:hidden"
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
          </nav>
        )}
      </header>

      {/* Contenu principal */}

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}

      <footer className="border-t border-white/20 bg-black">
        <div className="mx-auto max-w-[1600px] px-5 md:px-10">
          <NewsletterSignup />
        </div>
        <div className="mx-auto max-w-[1600px] px-5 md:px-10">

          {/* Partie principale */}

          <div className="grid gap-12 py-12 md:grid-cols-[2fr_1fr_1fr] md:py-16">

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

          <div className="flex flex-col gap-5 border-t border-white/20 py-6 text-xs text-white/50 lg:flex-row lg:items-center lg:justify-between">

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
