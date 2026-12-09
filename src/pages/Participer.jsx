
import { useState } from "react";
import { Link } from "react-router-dom";

const HELLOASSO_URL =
  "https://www.helloasso.com/associations/la-niche-studio/formulaires/2";

const COLORS = [
  "#FF0054",
  "#0096FF",
  "#00C49A",
  "#FFB800",
  "#C83CB9",
];

const fieldClass =
  "w-full border-0 border-b border-white/40 bg-transparent px-0 py-3 text-white placeholder:text-white/40 outline-none focus:border-white rounded-none";

const buttonClass =
  "inline-flex items-center justify-between gap-6 bg-white text-black px-5 py-3 font-bold hover:bg-neutral-200 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4";

function Field({
  label,
  name,
  type = "text",
  placeholder,
  required = false,
  multiline = false,
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={`participer-${name}`}
        className="block text-sm font-bold"
      >
        {label}
      </label>

      {multiline ? (
        <textarea
          id={`participer-${name}`}
          name={name}
          placeholder={placeholder}
          rows={5}
          required={required}
          className={`${fieldClass} resize-y`}
        />
      ) : (
        <input
          id={`participer-${name}`}
          name={name}
          type={type}
          placeholder={placeholder}
          required={required}
          className={fieldClass}
        />
      )}
    </div>
  );
}

export default function Participer() {
  const [color] = useState(
    () => COLORS[Math.floor(Math.random() * COLORS.length)]
  );

  const heading =
    "font-bold tracking-[-0.055em] leading-[0.94]";

  return (
    <div
      className="bg-black text-white"
      style={{ fontFamily: '"Space Grotesk", sans-serif' }}
    >
      {/* En-tête */}

      <section className="grid md:grid-cols-2">
        <div
          className="flex min-h-[300px] flex-col justify-between gap-10 p-6 sm:p-10 lg:p-14 text-black"
          style={{ backgroundColor: color }}
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em]">
            La Baie Vitrée / Grenoble
          </p>

          <h1 className={`${heading} text-[clamp(3rem,7.5vw,8rem)]`}>
            PARTI<span className="block">CIPER.</span>
          </h1>

          <p className="max-w-md text-lg md:text-xl font-medium">
            Faire vivre le cinéma indépendant.
          </p>
        </div>

        <img
          src="/photos/phototournagegum1.jpg"
          alt="Photographie du tournage de GUM"
          className="h-full min-h-[240px] max-h-[560px] w-full object-cover"
        />
      </section>

      {/* Les deux façons de participer */}

      <section className="grid md:grid-cols-2">
        <a
          href="#proposer-un-film"
          className="group flex flex-col justify-between gap-8 bg-[#00C49A] text-black p-6 sm:p-10 lg:p-14 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px]"
        >
          <h2 className={`${heading} text-4xl lg:text-6xl`}>
            Proposer
            <br />
            un film.
          </h2>

          <p className="max-w-sm text-lg">
            Vous avez réalisé un court-métrage ?
            Envoyez-nous votre film.
          </p>

          <span className="flex items-center justify-between border-t border-black/40 pt-4 font-bold">
            Accéder au formulaire

            <span
              aria-hidden="true"
              className="text-3xl group-hover:translate-y-1 transition-transform"
            >
              ↘
            </span>
          </span>
        </a>

        <a
          href="#soutenir"
          className="group flex flex-col justify-between gap-8 bg-[#FFB800] text-black p-6 sm:p-10 lg:p-14 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px]"
        >
          <h2 className={`${heading} text-4xl lg:text-6xl`}>
            Soutenir
            <br />
            la plateforme.
          </h2>

          <p className="max-w-sm text-lg">
            Faire un don ou faire découvrir les films
            autour de vous.
          </p>

          <span className="flex items-center justify-between border-t border-black/40 pt-4 font-bold">
            Soutenir La Baie Vitrée

            <span
              aria-hidden="true"
              className="text-3xl group-hover:translate-y-1 transition-transform"
            >
              ↘
            </span>
          </span>
        </a>
      </section>

      {/* Principes de diffusion */}

      <section className="grid gap-6 border-b border-white/25 px-6 py-12 sm:px-10 lg:grid-cols-2 lg:px-14 lg:py-16">
        <h2 className={`${heading} text-4xl lg:text-6xl`}>
          Les films
          <br />
          restent libres.
        </h2>

        <div className="max-w-xl space-y-3 text-lg leading-relaxed text-white/85">
          <p>
            Les films sont accessibles gratuitement.
            La diffusion est non exclusive : les cinéastes
            conservent leurs droits et peuvent diffuser
            leurs films ailleurs.
          </p>

          <p>
            La Baie Vitrée est un projet associatif porté
            par La Niche Studio. L’accès aux films ne
            nécessite aucun paiement.
          </p>
        </div>
      </section>

      {/* Formulaire de proposition de film */}

      <section
        id="proposer-un-film"
        className="scroll-mt-24 grid gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[1fr_1.5fr] lg:px-14 lg:py-20"
      >
        <div>
          <h2 className={`${heading} text-5xl lg:text-7xl`}>
            ENVOYER
            <br />
            UN FILM.
          </h2>

          <p className="mt-6 max-w-sm text-lg leading-relaxed text-white/80">
            Nous regardons votre film, puis échangeons
            avec vous sur une éventuelle diffusion.
          </p>
        </div>

        <form
          action="https://formspree.io/f/mzzjgwyd"
          method="POST"
          className="space-y-7"
        >
          <div className="grid gap-7 md:grid-cols-2">
            <Field
              label="Nom / structure"
              name="Nom"
              placeholder="Votre nom / société"
              required
            />

            <Field
              label="Email"
              name="Email"
              type="email"
              placeholder="Votre email"
              required
            />
          </div>

          <Field
            label="Titre du film"
            name="Titre"
            placeholder="Titre du film"
          />

          <Field
            label="Lien de visionnage"
            name="Lien"
            placeholder="Lien Vimeo / Drive / autre"
          />

          <Field
            label="Quelques mots sur le projet"
            name="Message"
            placeholder="Synopsis, durée, sélections, contexte, droits…"
            multiline
          />

          <button type="submit" className={buttonClass}>
            Envoyer le film
            <span aria-hidden="true">↗</span>
          </button>

          <p className="max-w-xl text-sm leading-relaxed text-white/65">
            Les informations transmises sont utilisées
            pour vous recontacter et échanger autour du
            film et de sa diffusion éventuelle.
          </p>
        </form>
      </section>

      {/* Soutien à La Baie Vitrée */}

      <section
        id="soutenir"
        className="scroll-mt-24 grid gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:p-14 text-black"
        style={{ backgroundColor: color }}
      >
        <h2 className={`${heading} text-5xl lg:text-7xl`}>
          LE CINÉMA
          <br />
          SE PARTAGE.
        </h2>

        <div className="space-y-5 max-w-xl">
          <p className="text-lg leading-relaxed">
            Regarder un film, en parler, le partager :
            c’est aussi faire vivre La Baie Vitrée.
          </p>

          <p className="text-lg leading-relaxed">
            Si vous souhaitez soutenir financièrement
            le projet, vous pouvez faire un don à
            l’association La Niche Studio. Vos contributions
            permettent de faire vivre la plateforme et de
            favoriser la diffusion du cinéma indépendant.
          </p>

          <div className="flex flex-wrap gap-3">
            <a
              href={HELLOASSO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-6 bg-black text-white px-5 py-3 font-bold hover:bg-neutral-800 transition-colors"
            >
              Faire un don
              <span aria-hidden="true">↗</span>
            </a>

            <Link
              to="/catalogue"
              className="inline-flex items-center gap-6 border border-black px-5 py-3 font-bold hover:bg-black hover:text-white transition-colors"
            >
              Voir les films
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <p className="text-sm leading-relaxed">
            Les dons sont libres, sans contrepartie
            et ne donnent pas droit à une réduction d’impôt.
          </p>
        </div>
      </section>
    </div>
  );
}
