import { Link } from "react-router-dom";

const articles = [
  ["Responsable du traitement", "Le responsable du traitement est l’association La Niche Studio, 46 rue Raspail, 38000 Grenoble, France. Contact : studiolaniche@gmail.com."],
  ["Consultation du site", "La consultation du catalogue et le visionnage des films ne nécessitent aucune inscription nominative. Des données techniques, notamment l’adresse IP, peuvent être traitées par les prestataires pour assurer le fonctionnement et la sécurité du site."],
  ["Ma fenêtre", "Lors de votre première ouverture de fenêtre, une identité pseudonyme est créée pour associer votre sélection à votre navigateur. Aucun nom, courriel ou mot de passe ne vous est demandé. Les identifiants de session, les films sélectionnés et leurs dates d’ajout sont traités pour fournir le service demandé. Vous pouvez retirer chaque film ou utiliser la fonction « Effacer ma fenêtre ». Cette fonction supprime vos sélections et ferme votre session locale, mais ne supprime pas nécessairement immédiatement votre compte technique."],
  ["Statistiques de consultation", "L’association mesure les consultations des pages de films, et non les visionnages effectifs, pour améliorer le catalogue et sa programmation, sur le fondement de son intérêt légitime. Le nouveau dispositif prévoit de ne conserver que le film consulté et la date de consultation, sans identifiant persistant de mesure d’audience. Les anciennes données peuvent encore comprendre un identifiant pseudonyme, l’URL consultée et des informations sur le navigateur tant que leur nettoyage n’a pas été effectué. Vous pouvez exercer votre droit d’opposition en contactant l’association."],
  ["Lecture des films", "Les films sont diffusés avec Vimeo. Ce service peut traiter votre adresse IP, des informations relatives à votre navigateur et utiliser ses propres mécanismes de stockage."],
  ["Participation et échanges", "Les informations transmises lors d’une prise de contact ou d’une proposition de film (nom, courriel, informations sur le film et message) servent à répondre à votre demande et, le cas échéant, à préparer une collaboration. Le formulaire utilise Formspree. Ces traitements reposent selon le cas sur l’intérêt légitime de l’association à répondre aux demandes ou sur les mesures précontractuelles sollicitées."],
  ["Dons", "Les dons sont réalisés via HelloAsso. La Baie Vitrée ne collecte pas directement vos coordonnées bancaires. L’association peut recevoir les informations nécessaires à la gestion des dons et au respect de ses obligations comptables et légales."],
  ["Cookies et stockage local", "Le site utilise le stockage du navigateur pour maintenir les sessions et retrouver les sélections de Ma fenêtre. La Baie Vitrée n’installe pas elle-même de traceurs publicitaires. Des services externes peuvent utiliser leurs propres mécanismes de stockage. Vous pouvez effacer les données locales depuis les paramètres de votre navigateur, ce qui peut entraîner la perte de l’accès à votre sélection."],
  ["Destinataires", "Les données sont accessibles aux personnes habilitées de l’association et aux prestataires concernés : Vercel (hébergement), Supabase (données et authentification), Vimeo (vidéos), Vumbnail (certaines miniatures), Google Fonts (typographies), Formspree (formulaire), Resend (emails de programmation, newsletter et gestion des désinscriptions) et HelloAsso (dons). L’association ne vend pas les données personnelles des visiteurs."],
  ["Transferts internationaux", "Certains prestataires peuvent traiter des données hors de l’Union européenne. Les garanties applicables dépendent des services et des contrats concernés. Vous pouvez contacter l’association pour obtenir des informations sur ces transferts."],
  ["Durées de conservation", "Les sélections de Ma fenêtre sont conservées pour permettre leur consultation et peuvent être effacées par leur utilisateur. Les échanges sont conservés pendant la durée nécessaire au traitement des demandes et à leur suivi. Les données comptables sont conservées selon les obligations légales applicables. Les durées précises de conservation des comptes techniques, des statistiques et des journaux techniques restent à préciser."],
  ["Sécurité", "L’association met en œuvre des mesures de protection des données, notamment des mécanismes d’authentification et de contrôle des accès aux sélections personnelles."],
  ["Vos droits", "Selon les conditions prévues par le RGPD, vous disposez de droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité. Vous pouvez écrire à studiolaniche@gmail.com. Des informations complémentaires peuvent être nécessaires pour identifier les données pseudonymes concernées. Vous pouvez également introduire une réclamation auprès de la CNIL."],
  ["Modification de la politique", "Cette politique peut évoluer avec les fonctionnalités du site et la réglementation applicable. La version en vigueur est accessible depuis le site."],
  ["Newsletter","Vous pouvez choisir de recevoir par email les nouveautés, les programmations et les actualités de La Baie Vitrée. La fréquence des envois varie selon l’actualité. L’inscription est facultative et indépendante de Ma fenêtre, de la curation et des relations avec les ayants droit. Le traitement repose sur votre consentement. Nous recueillons votre adresse email et une preuve de votre choix (dates de demande et de confirmation, version de la mention d’accord et empreinte pseudonymisée de l’adresse). Une confirmation par email est nécessaire avant l’inscription. Des empreintes techniques à durée limitée servent à prévenir les inscriptions abusives, sur le fondement de notre intérêt légitime à sécuriser le service. Un lien de confirmation expire après 24 heures. Resend gère la diffusion, la liste des abonnés, les désinscriptions et les informations techniques de livraison. L’adresse est conservée pour l’envoi jusqu’à votre désinscription ; une information de désinscription et des éléments de preuve peuvent rester conservés pour respecter votre choix et démontrer la licéité des envois, pendant la durée nécessaire à ces finalités. Les données de demande non confirmée et de limitation des abus sont nettoyées régulièrement. Vous pouvez retirer votre consentement à tout moment grâce au lien de désinscription de chaque newsletter, ou par email à studiolaniche@gmail.com. Votre retrait n’affecte pas la licéité des envois antérieurs. Aucun compte n’est nécessaire."],
];

const links = {
  14: ["Politique de confidentialité de Resend", "https://resend.com/legal/privacy-policy"],
  4: ["Politique de confidentialité de Vimeo", "https://vimeo.com/privacy"],
  6: ["HelloAsso", "https://www.helloasso.com"],
  12: ["CNIL", "https://www.cnil.fr"],
};

export default function Confidentialite() {
  return (
    <main className="min-h-screen bg-black text-white" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
      <header className="border-b border-white/20 px-6 py-12 sm:px-10 lg:px-14 lg:py-20">
        <p className="mb-6 text-xs font-bold uppercase tracking-[0.18em] text-white/60">La Baie Vitrée / Informations légales</p>
        <h1 className="break-words text-[clamp(2rem,6vw,5rem)] font-bold leading-none tracking-[-0.055em]">Politique de confidentialité.</h1>
        <p className="mt-8 max-w-2xl text-lg leading-relaxed text-white/80">La Baie Vitrée est une plateforme de diffusion du cinéma indépendant portée par l’association La Niche Studio. Nous cherchons à limiter la collecte de données personnelles au strict nécessaire.</p>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-10 sm:px-10 lg:py-16">
        {articles.map(([title, body], index) => (
          <section key={title} className="grid gap-4 border-b border-white/20 py-8 md:grid-cols-[1fr_2fr] md:gap-10">
            <h2 className="text-xl font-bold tracking-tight">{index + 1}. {title}</h2>
            <div className="space-y-4 leading-relaxed text-white/80">
              <p>{body}</p>
              {links[index] && <a className="underline underline-offset-4 hover:text-white" href={links[index][1]} target="_blank" rel="noopener noreferrer">{links[index][0]} ↗</a>}
              {index === 0 && <a className="block break-all underline underline-offset-4" href="mailto:studiolaniche@gmail.com">studiolaniche@gmail.com</a>}
              {index === 2 && <Link className="underline underline-offset-4" to="/fenetre">Accéder à Ma fenêtre ↗</Link>}
            </div>
          </section>
        ))}
        <Link to="/" className="mt-10 inline-block font-bold underline underline-offset-4">← Retour à l’accueil</Link>
      </div>
    </main>
  );
}
