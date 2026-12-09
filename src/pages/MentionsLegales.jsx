
import { Link, useNavigate } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";

const linkClass =
  "underline underline-offset-4 hover:text-gray-300 transition";

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
      <div className="sm:w-44 shrink-0 text-white/60 text-sm">
        {label}
      </div>
      <div className="text-white/90">{children}</div>
    </div>
  );
}

export default function MentionsLegales() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-black text-white">
      <Breadcrumb
        items={[
          { label: "Accueil", to: "/" },
          { label: "Mentions légales" },
        ]}
      />

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 md:p-10 shadow-lg backdrop-blur">

          <h1 className="text-2xl md:text-3xl font-bold mb-2">
            Mentions légales
          </h1>

          <p className="text-sm text-white/60 mb-8">
            Dernière mise à jour : 9 décembre 2026
          </p>

          <div className="space-y-8 leading-relaxed">

            {/* Éditeur du site */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Éditeur du site
              </h2>

              <div className="space-y-3">
                <InfoRow label="Nom">
                  <strong>LA NICHE STUDIO</strong>
                </InfoRow>

                <InfoRow label="Statut juridique">
                  Association régie par la loi du 1er juillet 1901
                </InfoRow>

                <InfoRow label="Siège social">
                  46 rue Raspail, 38000 Grenoble, France
                </InfoRow>

                <InfoRow label="Numéro RNA">
                  [À compléter]
                </InfoRow>

                <InfoRow label="Téléphone">
                  [À compléter]
                </InfoRow>

                <InfoRow label="Email">
                  <a
                    href="mailto:studiolaniche@gmail.com"
                    className={linkClass}
                  >
                    studiolaniche@gmail.com
                  </a>
                </InfoRow>

                <InfoRow label="Site de l’association">
                  <a
                    href="https://laniche.studio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    laniche.studio
                  </a>
                </InfoRow>

                <InfoRow label="Plateforme de diffusion">
                  <a
                    href="https://www.labaievitree.com"
                    className={linkClass}
                  >
                    www.labaievitree.com
                  </a>
                </InfoRow>
              </div>
            </section>

            {/* Direction de la publication */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Direction de la publication
              </h2>

              <div className="space-y-3">
                <InfoRow label="Responsable">
                  [Nom et prénom]
                </InfoRow>

                <InfoRow label="Fonction">
                  [Fonction au sein de l’association]
                </InfoRow>

                <InfoRow label="Contact">
                  <a
                    href="mailto:studiolaniche@gmail.com"
                    className={linkClass}
                  >
                    studiolaniche@gmail.com
                  </a>
                </InfoRow>
              </div>
            </section>

            {/* Hébergement du site */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Hébergement du site
              </h2>

              <div className="space-y-3">
                <InfoRow label="Hébergeur">
                  <strong>Vercel Inc.</strong>
                </InfoRow>

                <InfoRow label="Adresse">
                  440 N Barranca Avenue #4133
                  <br />
                  Covina, CA 91723
                  <br />
                  États-Unis
                </InfoRow>

                <InfoRow label="Téléphone">
                  [Numéro officiel à confirmer]
                </InfoRow>

                <InfoRow label="Site internet">
                  <a
                    href="https://vercel.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    vercel.com
                  </a>
                </InfoRow>

                <InfoRow label="Contact">
                  <a
                    href="https://vercel.com/contact"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    vercel.com/contact
                  </a>
                </InfoRow>
              </div>
            </section>

            {/* Services techniques */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Services techniques et prestataires
              </h2>

              <p className="text-white/85 mb-4">
                La Baie Vitrée utilise plusieurs services
                techniques externes pour assurer son fonctionnement.
              </p>

              <div className="space-y-3">
                <InfoRow label="Diffusion vidéo">
                  <a
                    href="https://vimeo.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    Vimeo
                  </a>
                </InfoRow>

                <InfoRow label="Base de données">
                  <a
                    href="https://supabase.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    Supabase
                  </a>
                </InfoRow>

                <InfoRow label="Collecte des dons">
                  <a
                    href="https://www.helloasso.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    HelloAsso
                  </a>
                </InfoRow>

                <InfoRow label="Formulaire de contact">
                  <a
                    href="https://formspree.io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    Formspree
                  </a>
                </InfoRow>
              </div>

              <p className="text-white/85 mt-4">
                Les œuvres peuvent être hébergées sur un compte
                Vimeo administré par La Niche Studio ou par
                leurs ayants droit.
              </p>
            </section>

            {/* Gratuité et dons */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Accès gratuit et dons volontaires
              </h2>

              <p className="text-white/85">
                La Baie Vitrée est une plateforme associative
                de diffusion du cinéma indépendant. L’accès
                aux œuvres est entièrement gratuit.
              </p>

              <p className="text-white/85 mt-2">
                Les utilisateurs peuvent soutenir le fonctionnement
                et le développement de la plateforme ainsi que
                les activités culturelles de La Niche Studio
                en effectuant un don volontaire à l’association.
              </p>

              <p className="text-white/85 mt-2">
                Les dons sont facultatifs, sans contrepartie
                et ne constituent ni un achat, ni un abonnement,
                ni le paiement d’un droit d’accès aux œuvres.
              </p>

              <p className="text-white/85 mt-2">
                Les dons ne donnent pas droit à une réduction
                d’impôt.
              </p>

              <p className="text-white/60 text-sm mt-3">
                Pour plus d’informations :{" "}
                <Link to="/cgu" className={linkClass}>
                  consulter les conditions générales d’utilisation
                </Link>
                .
              </p>
            </section>

            {/* Propriété intellectuelle */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Propriété intellectuelle
              </h2>

              <p className="text-white/85">
                Les œuvres audiovisuelles diffusées sur
                La Baie Vitrée sont protégées par le droit
                de la propriété intellectuelle.
              </p>

              <p className="text-white/85 mt-2">
                Les droits attachés aux œuvres demeurent
                détenus par leurs titulaires respectifs.
                Leur diffusion intervient dans le cadre
                des autorisations accordées à La Niche Studio.
              </p>

              <p className="text-white/85 mt-2">
                Toute reproduction, représentation, modification,
                redistribution ou exploitation des œuvres
                nécessite l’autorisation des titulaires
                de droits, sauf dans les cas autorisés
                par la législation applicable.
              </p>

              <p className="text-white/85 mt-2">
                Les éléments originaux du site, notamment
                ses textes, son identité graphique et ses
                éléments visuels, sont protégés dans les
                conditions prévues par la législation applicable.
              </p>

              <p className="text-white/85 mt-2">
                Le partage des liens vers les pages publiques
                de La Baie Vitrée est autorisé et encouragé.
              </p>
            </section>

            {/* Signalement et retrait */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Signalement et retrait de contenus
              </h2>

              <p className="text-white/85">
                Toute personne estimant qu’un contenu accessible
                sur La Baie Vitrée présente un caractère illicite
                ou porte atteinte à ses droits peut adresser
                un signalement à l’association.
              </p>

              <p className="text-white/85 mt-2">
                Afin de faciliter son traitement, le signalement
                peut notamment préciser :
              </p>

              <ul className="list-disc pl-5 mt-3 space-y-1 text-white/85">
                <li>Le contenu concerné et son adresse URL ;</li>
                <li>Les motifs du signalement ;</li>
                <li>Les éléments utiles à son examen ;</li>
                <li>Les coordonnées permettant de recontacter le demandeur.</li>
              </ul>

              <p className="text-white/85 mt-3">
                Les signalements peuvent être adressés à :{" "}
                <a
                  href="mailto:studiolaniche@gmail.com"
                  className={linkClass}
                >
                  studiolaniche@gmail.com
                </a>
                .
              </p>

              <p className="text-white/85 mt-2">
                Les demandes de retrait formulées par les
                ayants droit signataires d’une convention
                de diffusion sont traitées conformément
                aux dispositions de cette convention.
              </p>
            </section>

            {/* Données personnelles */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Données personnelles et traceurs
              </h2>

              <p className="text-white/85">
                La Niche Studio est responsable des traitements
                de données personnelles qu’elle met en œuvre
                dans le cadre de la gestion de La Baie Vitrée.
              </p>

              <p className="text-white/85 mt-2">
                Certaines fonctionnalités impliquent le
                traitement de données techniques, de données
                de consultation ou d’informations communiquées
                volontairement par les utilisateurs.
              </p>

              <p className="text-white/85 mt-2">
                Des prestataires externes interviennent
                également dans le fonctionnement de la
                plateforme et peuvent être amenés à traiter
                certaines données personnelles.
              </p>

              <p className="text-white/85 mt-2">
                Conformément à la réglementation applicable,
                les personnes concernées disposent notamment
                de droits d’accès, de rectification,
                d’effacement, de limitation et d’opposition,
                selon les conditions prévues par cette
                réglementation.
              </p>

              <p className="text-white/85 mt-2">
                Pour toute question ou demande relative
                aux données personnelles :{" "}
                <a
                  href="mailto:studiolaniche@gmail.com"
                  className={linkClass}
                >
                  studiolaniche@gmail.com
                </a>
                .
              </p>

              <p className="text-white/85 mt-2">
                Les personnes concernées peuvent également
                introduire une réclamation auprès de la{" "}
                <a
                  href="https://www.cnil.fr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Commission nationale de l’informatique
                  et des libertés (CNIL)
                </a>
                .
              </p>
            </section>

            {/* Responsabilité */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Responsabilité
              </h2>

              <p className="text-white/85">
                La Niche Studio met en œuvre des moyens
                raisonnables pour assurer le fonctionnement
                et l’accessibilité de La Baie Vitrée.
              </p>

              <p className="text-white/85 mt-2">
                La disponibilité du site et des œuvres
                peut toutefois être affectée par des opérations
                de maintenance, des incidents techniques
                ou des interruptions de services externes.
              </p>

              <p className="text-white/85 mt-2">
                La responsabilité de l’association s’apprécie
                conformément aux dispositions légales applicables.
              </p>
            </section>

            {/* Droit applicable */}

            <section>
              <h2 className="text-lg font-semibold mb-3">
                Droit applicable
              </h2>

              <p className="text-white/85">
                Les présentes mentions légales sont soumises
                au droit français.
              </p>
            </section>

          </div>

          {/* Navigation */}

          <div className="mt-12 flex flex-col sm:flex-row gap-4 justify-between items-center border-t border-white/10 pt-6">

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded border border-white/30 hover:bg-white/10 transition text-sm"
            >
              ← Retour
            </button>

            <Link to="/" className={`text-sm ${linkClass}`}>
              Retour à l’accueil
            </Link>

          </div>
        </div>
      </section>
    </div>
  );
}
