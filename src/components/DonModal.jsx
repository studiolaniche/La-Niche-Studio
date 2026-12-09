
import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";

const HELLOASSO_URL =
  "https://www.helloasso.com/associations/la-niche-studio/formulaires/2";

export default function DonModal({ onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <AnimatePresence>
      <motion.div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="don-modal-title"
          className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white text-black shadow-2xl"
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="absolute right-4 top-4 z-10 text-2xl text-white/60 hover:text-white"
            aria-label="Fermer"
          >
            ✕
          </button>

          <div className="bg-black px-6 py-6 pr-12 text-white">
            <h2
              id="don-modal-title"
              className="text-2xl font-bold tracking-tight"
            >
              Soutenir La Baie Vitrée
            </h2>

            <p className="mt-2 text-sm text-white/70">
              Une plateforme indépendante et associative.
            </p>
          </div>

          <div className="space-y-5 p-6 md:p-8">
            <p className="leading-relaxed">
              La Baie Vitrée est accessible gratuitement.
            </p>

            <p className="leading-relaxed">
              Vos dons permettent à l’association La Niche Studio
              de faire vivre la plateforme et de favoriser
              la diffusion du cinéma indépendant.
            </p>

            <div className="rounded-lg bg-gray-100 p-4 text-sm leading-relaxed text-gray-700">
              Les dons sont libres, sans contrepartie et ne donnent
              pas droit à une réduction d’impôt.
            </div>

            <a
              href={HELLOASSO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg bg-black px-6 py-4 text-center font-semibold text-white transition hover:bg-black/85"
            >
              Faire un don sur HelloAsso ↗
            </a>

            <p className="text-center text-xs text-gray-500">
              Les dons sont versés à l’association La Niche Studio.
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
