import { useState } from "react";
import { Link } from "react-router-dom";

const COLORS = ["#FF0054", "#0096FF", "#00C49A", "#FFB800", "#C83CB9"];
const heading = "font-bold tracking-[-0.055em] leading-[0.94]";
const activities = [
  ["Produire.", "Développer et réaliser des projets audiovisuels indépendants."],
  ["Rassembler.", "Créer des collaborations entre auteurs, techniciens, artistes et bénévoles."],
  ["Diffuser.", "Permettre aux films de continuer leur vie après leur production grâce à La Baie Vitrée."],
];

export default function Apropos() {
  const [color] = useState(() => COLORS[Math.floor(Math.random() * COLORS.length)]);

  return (
    <div className="bg-black text-white" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
      <section className="grid md:grid-cols-2">
        <div className="flex min-h-[300px] flex-col justify-between gap-10 p-6 sm:p-10 lg:p-14 text-black" style={{ backgroundColor: color }}>
          <h1 className={`${heading} text-[clamp(3rem,7vw,8rem)]`}>LA NICHE<br />STUDIO.</h1>
          <p className="max-w-md text-lg md:text-xl font-medium">Une association de cinéma indépendant.</p>
        </div>
        <img src="/photos/phototournagegum1.jpg" alt="Photographie du tournage de GUM" className="h-full min-h-[240px] max-h-[560px] w-full object-cover" />
      </section>

      <section className="grid gap-8 px-6 py-12 sm:px-10 lg:grid-cols-2 lg:px-14 lg:py-20">
        <h2 className={`${heading} text-4xl lg:text-6xl`}>Faire des films,<br />ensemble.</h2>
        <div className="max-w-xl space-y-5 text-lg leading-relaxed text-white/85">
          <p>Née à Grenoble, La Niche Studio produit des films, accompagne des projets et porte La Baie Vitrée comme espace de diffusion.</p>
          <p>L’association met en commun des ressources et des savoir-faire pour permettre à des œuvres indépendantes d’exister et à des projets de se développer collectivement.</p>
        </div>
      </section>

      <section aria-label="Les activités de l’association" className="grid md:grid-cols-3 text-black">
        {activities.map(([title, description], index) => (
          <div key={title} className="flex min-h-[220px] flex-col justify-between gap-8 p-6 sm:p-10 lg:p-12" style={{ backgroundColor: ["#00C49A", "#FFB800", "#0096FF"][index] }}>
            <h2 className={`${heading} text-[clamp(2rem,3.8vw,4rem)]`}>{title}</h2>
            <p className="max-w-sm text-lg leading-snug">{description}</p>
          </div>
        ))}
      </section>

      <section className="grid lg:grid-cols-2 border-b border-white/25">
        <div className="flex min-h-[260px] flex-col justify-between gap-8 p-6 sm:p-10 lg:p-14 text-black" style={{ backgroundColor: color }}>
          <p className="text-xs font-bold uppercase tracking-[0.18em]">Le projet de diffusion</p>
          <h2 className={`${heading} text-[clamp(3.5rem,8vw,8rem)]`}>LA BAIE<br />VITRÉE.</h2>
        </div>
        <div className="flex flex-col justify-center gap-6 p-6 sm:p-10 lg:p-14">
          <p className="max-w-xl text-xl leading-relaxed">Un espace pour regarder des films gratuitement, soutenir les œuvres de manière volontaire et créer un lien plus direct entre les cinéastes et leur public.</p>
          <dl className="divide-y divide-white/25 border-y border-white/25">
            {[["Gratuit", "Les films sont accessibles librement."], ["Non exclusif", "Les réalisateurs gardent leurs droits."], ["Soutien volontaire", "Les dons ne sont jamais obligatoires."]].map(([title, text]) => (
              <div key={title} className="grid gap-1 py-4 sm:grid-cols-[1fr_1.5fr] sm:gap-4">
                <dt className="font-bold">{title}</dt>
                <dd className="text-white/75">{text}</dd>
              </div>
            ))}
          </dl>
          <Link to="/catalogue" className="self-start inline-flex items-center gap-8 bg-white px-5 py-3 font-bold text-black transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Voir les films <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className="grid gap-8 px-6 py-12 sm:px-10 lg:grid-cols-2 lg:px-14 lg:py-20">
        <h2 className={`${heading} text-[clamp(3rem,7vw,7rem)]`}>GRENOBLE.</h2>
        <div className="max-w-xl space-y-5 text-lg leading-relaxed text-white/85">
          <p>La Niche Studio est basée à Grenoble, au contact d’un tissu local de créateurs, techniciens, bénévoles et structures culturelles.</p>
          <p>L’association part de cet ancrage local tout en restant ouverte à d’autres projets, d’autres regards et d’autres façons de faire.</p>
        </div>
      </section>

      <Link to="/participer" className="group flex flex-col gap-8 bg-[#C83CB9] p-6 text-black sm:p-10 md:flex-row md:items-end md:justify-between lg:p-14 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px]">
        <div>
          <p className="mb-5 text-lg">Proposer un film ou soutenir la plateforme.</p>
          <h2 className={`${heading} text-[clamp(3rem,8vw,8rem)]`}>PARTICIPER.</h2>
        </div>
        <span aria-hidden="true" className="self-end text-6xl leading-none transition-transform group-hover:translate-x-1">↗</span>
      </Link>
    </div>
  );
}
