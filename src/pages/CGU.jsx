import { Link, useNavigate } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";

export default function CGU() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-black text-white">
      <Breadcrumb
        items={[
          { label: "Accueil", href: "/" },
          { label: "Conditions Générales d’Utilisation" },
        ]}
      />

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 md:p-10 shadow-lg backdrop-blur">

          <h1 className="text-2xl md:text-3xl font-bold mb-2">
            Conditions Générales d’Utilisation
          </h1>

          <p className="text-sm text-white/60 mb-8">
            Dernière mise à jour : 22 décembre 2026
          </p>

          <div className="space-y-8 text-white/90 leading-relaxed">

            {/* Article 1 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                1. Objet de la plateforme
              </h2>

              <p>
                La Baie Vitrée est une plateforme de diffusion
                culturelle éditée par La Niche Studio,
                association régie par la loi du 1er juillet 1901.
              </p>

              <p className="mt-3">
                Elle a pour vocation de favoriser la diffusion
                et l’accessibilité des courts-métrages et des
                œuvres audiovisuelles indépendantes, dans un
                cadre associatif.
              </p>

              <p className="mt-3">
                Les présentes conditions précisent les règles
                d’utilisation du site, de son catalogue et
                de ses fonctionnalités. Elles ne remplacent
                ni les conventions de diffusion conclues avec
                les ayants droit, ni les informations relatives
                à la protection des données personnelles.
                Elles s’appliquent dans les conditions prévues
                par le droit applicable.
              </p>
            </section>

            {/* Article 2 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                2. Accès à la plateforme
              </h2>

              <p>
                L’accès à La Baie Vitrée et le visionnage
                des œuvres sont gratuits. Aucun paiement
                ni aucune inscription nominative obligatoire
                ne sont requis. La fonctionnalité facultative
                Ma fenêtre utilise une session technique
                pseudonyme.
              </p>

              <p className="mt-3">
                L’utilisateur utilise son propre équipement
                et sa connexion à Internet. Les éventuels
                frais de connexion facturés par son opérateur
                restent à sa charge.
              </p>

              <p className="mt-3">
                Les films peuvent aborder des sujets sensibles
                ou ne pas convenir à tous les âges. Les utilisateurs
                sont invités à tenir compte des indications et
                avertissements disponibles. L’accompagnement
                des mineurs par leurs responsables légaux est
                recommandé, sans préjudice des obligations
                de protection des publics qui s’appliquent
                à l’éditeur.
              </p>
            </section>

            {/* Article 3 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                3. Dons volontaires
              </h2>

              <p>
                Les utilisateurs peuvent, s’ils le souhaitent,
                effectuer un don à l’association La Niche Studio
                par l’intermédiaire de la plateforme HelloAsso.
              </p>

              <p className="mt-3">
                Les dons sont entièrement facultatifs,
                sans contrepartie, et ne constituent
                ni un achat, ni un abonnement, ni le paiement
                d’un droit d’accès aux œuvres.
              </p>

              <p className="mt-3">
                Aucun avantage fiscal n’est garanti au titre
                des dons effectués via La Baie Vitrée.
                L’éventuelle éligibilité à une réduction d’impôt
                dépend des conditions prévues par la législation
                fiscale applicable.
              </p>

              <p className="mt-3">
                Les opérations de paiement sont traitées par
                HelloAsso selon ses propres conditions.
                En cas de difficulté liée à un don, le donateur
                peut contacter l’association ou HelloAsso,
                sans préjudice des droits et recours dont
                il dispose.
              </p>
            </section>

            {/* Article 4 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                4. Utilisation des dons
              </h2>

              <p>
                Les dons sont versés à l’association
                La Niche Studio et contribuent au fonctionnement,
                à la maintenance et au développement de
                La Baie Vitrée ainsi qu’aux activités culturelles
                de l’association.
              </p>

              <p className="mt-3">
                Les dons effectués via La Baie Vitrée ne sont
                pas affectés à une œuvre ou à un ayant droit
                particulier. Ils ne donnent lieu à aucun mécanisme
                de reversement automatique aux réalisateurs,
                producteurs ou autres ayants droit. Les éventuels
                engagements particuliers de l’association sont
                régis par les conventions concernées.
              </p>

              <p className="mt-3">
                Le montant des dons est indépendant du nombre
                de consultations ou de visionnages des œuvres.
              </p>
            </section>

            {/* Article 5 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                5. Propriété intellectuelle
              </h2>

              <p>
                Les œuvres diffusées sur La Baie Vitrée
                sont protégées par le droit de la propriété
                intellectuelle.
              </p>

              <p className="mt-3">
                Les droits relatifs aux œuvres demeurent
                détenus par leurs titulaires respectifs.
                Leur diffusion sur La Baie Vitrée intervient
                dans le cadre des autorisations accordées
                à l’association La Niche Studio.
              </p>

              <p className="mt-3">
                L’accès gratuit aux œuvres ne constitue
                pas une autorisation de reproduction,
                de téléchargement, de modification,
                de redistribution ou de diffusion publique
                en dehors des usages autorisés par les
                titulaires de droits ou par la législation
                applicable. Les exceptions légales au droit
                d’auteur et les autres droits reconnus aux
                utilisateurs demeurent applicables.
              </p>

              <p className="mt-3">
                Une projection publique, y compris gratuite,
                ou une réutilisation d’extraits doit faire l’objet
                des autorisations nécessaires lorsqu’elles
                sont requises. Les affiches, images, textes et
                éléments graphiques du site peuvent également
                être protégés.
              </p>

              <p className="mt-3">
                Le partage des liens vers les pages publiques
                de La Baie Vitrée est autorisé et encouragé.
              </p>
            </section>

            {/* Article 6 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                6. Disponibilité des œuvres et du service
              </h2>

              <p>
                Le catalogue de La Baie Vitrée est susceptible
                d’évoluer. Des œuvres peuvent être ajoutées,
                retirées ou rendues temporairement indisponibles,
                notamment en fonction des autorisations de
                diffusion et des choix de programmation.
              </p>

              <p className="mt-3">
                L’association s’efforce de maintenir la
                plateforme accessible, sans toutefois garantir
                une disponibilité permanente ou ininterrompue
                du service. Des interruptions peuvent notamment
                être nécessaires pour des raisons de maintenance,
                de sécurité ou de respect des droits des tiers.
                Les droits impératifs des utilisateurs demeurent
                applicables.
              </p>
            </section>

            {/* Article 7 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                7. Services et plateformes tiers
              </h2>

              <p>
                La Baie Vitrée utilise des services externes,
                notamment Vercel pour l’hébergement du site,
                Supabase pour la base de données et les sessions,
                Vimeo pour la diffusion des vidéos, HelloAsso
                pour les dons et Formspree pour les formulaires.
              </p>

              <p className="mt-3">
                L’utilisation de ces services peut être soumise
                à leurs propres conditions d’utilisation et
                politiques de confidentialité. Leur intervention
                ne dispense pas La Niche Studio des obligations
                qui lui incombent.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                8. Ma fenêtre
              </h2>

              <p>
                Ma fenêtre permet de conserver une sélection
                de films et de retrouver leurs actualités.
                Cette fonctionnalité est gratuite et facultative.
                Elle n’est pas nécessaire au visionnage des œuvres.
              </p>

              <p className="mt-3">
                Une identité technique pseudonyme peut être créée
                lors de la première ouverture d’une fenêtre.
                La sélection est associée à la session conservée
                dans le navigateur. Elle peut devenir inaccessible
                en cas de changement d’appareil ou de navigateur,
                d’expiration de la session ou d’effacement
                des données locales.
              </p>

              <p className="mt-3">
                L’utilisateur peut retirer un film ou utiliser
                la fonction « Effacer ma fenêtre ». Le retrait
                d’un film du catalogue peut également modifier
                la sélection accessible. Cette fonction ne garantit
                pas la suppression immédiate du compte technique
                associé ; les modalités d’exercice du droit
                à l’effacement figurent dans la{" "}
                <Link to="/confidentialite" className="underline underline-offset-4 hover:text-white">
                  politique de confidentialité
                </Link>.
              </p>

              <p className="mt-3">
                L’ouverture d’une fenêtre ne constitue ni
                un abonnement payant, ni une adhésion à l’association,
                ni un engagement de soutien financier.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                9. Les génériques et La Constellation
              </h2>

              <p>
                La Constellation permet d’explorer les collaborations
                artistiques et techniques liées aux films publiés
                sur La Baie Vitrée. Elle présente les noms ou
                pseudonymes professionnels des personnes créditées,
                leurs fonctions et leurs participations aux œuvres.
              </p>

              <p className="mt-3">
                Cette représentation est limitée aux informations
                recensées sur la plateforme. Le nombre de films ou
                de connexions associés à une personne ne constitue
                pas une évaluation de son parcours, de ses compétences
                ou de sa valeur artistique. La carte ne prétend pas
                recenser de façon exhaustive le réseau du cinéma
                grenoblois.
              </p>

              <p className="mt-3">
                Les utilisateurs doivent respecter les droits et
                la vie privée des personnes représentées, notamment
                lors de la réutilisation des informations publiques.
                La présence d’un nom dans un générique ne constitue
                pas une autorisation d’exploiter les données de cette
                personne à des fins de harcèlement, d’usurpation
                d’identité ou de prospection illicite.
              </p>

              <p className="mt-3">
                Toute personne concernée peut signaler une erreur
                dans les crédits ou exercer ses droits selon les
                modalités prévues par la{" "}
                <Link to="/confidentialite" className="underline underline-offset-4 hover:text-white">
                  politique de confidentialité
                </Link>.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                10. Proposition et diffusion d’un film
              </h2>

              <p>
                Les réalisateurs, producteurs, collectifs et autres
                ayants droit peuvent proposer une œuvre à l’association
                via la rubrique{" "}
                <Link to="/participer" className="underline underline-offset-4 hover:text-white">
                  Participer
                </Link>.
                La proposition est soumise à un examen éditorial
                et ne garantit ni son acceptation ni sa publication.
              </p>

              <p className="mt-3">
                La personne qui transmet une proposition doit
                s’assurer qu’elle est habilitée à communiquer
                les éléments transmis pour leur examen. Elle
                indique les restrictions ou autorisations dont
                elle a connaissance et veille à respecter les
                droits des tiers.
              </p>

              <p className="mt-3">
                L’envoi d’un formulaire, d’un lien Vimeo ou d’un
                dossier ne vaut pas cession de droits ni autorisation
                générale de diffusion publique. La diffusion
                intervient sur la base des autorisations nécessaires,
                normalement formalisées dans une convention
                spécifique avec les titulaires de droits.
              </p>

              <p className="mt-3">
                Les modalités particulières de diffusion, notamment
                sa durée, son périmètre et les conditions de retrait
                de l’œuvre, sont fixées dans la convention applicable.
                En cas de divergence, ces conditions particulières
                prévalent pour la collaboration concernée,
                sous réserve des règles impératives.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                11. Utilisation du service
              </h2>

              <p>
                L’utilisateur est tenu de respecter la législation
                applicable et les droits des tiers. Il s’abstient
                notamment de :
              </p>

              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li>porter atteinte aux droits d’auteur, à la vie privée ou aux autres droits des personnes ;</li>
                <li>perturber volontairement le fonctionnement du site, notamment par des requêtes abusives ou des tentatives d’accès non autorisé ;</li>
                <li>manipuler frauduleusement les statistiques ou introduire des contenus malveillants ;</li>
                <li>utiliser les formulaires pour transmettre des messages illicites, frauduleux ou du spam.</li>
              </ul>

              <p className="mt-3">
                En cas d’abus ou de menace pour la sécurité
                du service, l’association peut prendre les mesures
                nécessaires et proportionnées pour y mettre fin,
                notamment limiter temporairement les accès concernés.
                Cette disposition ne restreint pas les usages
                autorisés par la loi ni les recours de l’utilisateur.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                12. Signalement, correction et retrait
              </h2>

              <p>
                Toute personne estimant qu’un contenu porte
                atteinte à ses droits ou présente un caractère
                illicite peut adresser un signalement à
                l’association en indiquant le contenu concerné,
                son adresse, le motif de la demande et les
                éléments utiles à son examen.
              </p>

              <p className="mt-3">
                Les signalements peuvent être envoyés à{" "}
                <a href="mailto:studiolaniche@gmail.com" className="break-all underline underline-offset-4 hover:text-white">
                  studiolaniche@gmail.com
                </a>.
                Les demandes sont examinées en tenant compte
                de leur nature et des obligations légales.
              </p>

              <p className="mt-3">
                Les modalités de signalement et d’exercice
                du droit de réponse sont précisées dans les{" "}
                <Link to="/mentions-legales" className="underline underline-offset-4 hover:text-white">
                  mentions légales
                </Link>.
                Les demandes de retrait présentées par les ayants
                droit sont également traitées conformément aux
                conventions de diffusion applicables.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                13. Données personnelles
              </h2>

              <p>
                La Niche Studio traite certaines informations
                pour permettre le fonctionnement du site, la
                gestion de Ma fenêtre, les statistiques, la
                publication des génériques et de La Constellation,
                les échanges avec les auteurs et le suivi des dons.
              </p>

              <p className="mt-3">
                Les catégories de données, les finalités,
                les bases légales, les destinataires, les modalités
                de conservation ainsi que les droits des personnes
                sont détaillés dans la{" "}
                <Link to="/confidentialite" className="underline underline-offset-4 hover:text-white">
                  politique de confidentialité
                </Link>.
                Les présentes CGU ne se substituent pas aux
                consentements éventuellement requis pour certains
                traitements ou traceurs.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-2">
                14. Responsabilité
              </h2>

              <p>
                La Niche Studio met en œuvre des moyens raisonnables
                pour assurer la sécurité et le fonctionnement du
                site ainsi que la présentation des informations
                relatives aux films. Des erreurs, interruptions
                ou indisponibilités peuvent toutefois survenir,
                notamment lors d’incidents techniques ou
                d’interruptions de services externes.
              </p>

              <p className="mt-3">
                La responsabilité de l’association et celle
                de l’utilisateur sont appréciées conformément
                aux dispositions légales applicables.
                Aucune disposition des présentes conditions
                n’a pour objet d’exclure ou de limiter un droit,
                une garantie ou une responsabilité qui ne
                peut légalement être écarté.
              </p>
            </section>

            {/* Article 15 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                15. Modification des conditions d’utilisation
              </h2>

              <p>
                Les présentes conditions générales d’utilisation
                peuvent être modifiées afin de tenir compte
                de l’évolution de la plateforme, de ses
                fonctionnalités ou de la réglementation
                applicable.
              </p>

              <p className="mt-3">
                La version en vigueur est accessible sur le site,
                avec sa date de dernière mise à jour. Lorsque
                la loi ou les engagements applicables l’exigent,
                les utilisateurs concernés sont informés des
                modifications et leur acceptation est recueillie.
                Les modifications ne changent pas rétroactivement
                les conventions de diffusion conclues séparément.
              </p>
            </section>

            {/* Article 16 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                16. Droit applicable et litiges
              </h2>

              <p>
                Les présentes conditions générales
                d’utilisation sont soumises au droit français,
                sous réserve des dispositions impératives
                applicables à l’utilisateur.
              </p>

              <p className="mt-3">
                En cas de difficulté ou de litige, l’utilisateur
                peut contacter La Niche Studio pour rechercher
                une solution amiable, au 07 86 37 55 42 ou par
                courriel à{" "}
                <a href="mailto:studiolaniche@gmail.com" className="break-all underline underline-offset-4 hover:text-white">
                  studiolaniche@gmail.com
                </a>.
                Cette démarche ne constitue pas un préalable
                obligatoire à l’exercice des recours prévus
                par la loi.
              </p>

              <p className="mt-3">
                À défaut de solution amiable, les juridictions
                compétentes sont déterminées conformément aux
                règles légales applicables, sans préjudice des
                éventuels dispositifs de médiation légalement
                applicables.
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

            <Link
              to="/"
              className="text-sm underline underline-offset-4 hover:text-gray-300 transition"
            >
              Retour à l’accueil
            </Link>

          </div>
        </div>
      </section>
    </div>
  );
}
