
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
            Dernière mise à jour : 9 décembre 2026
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
                et l’accessibilité des œuvres cinématographiques
                et audiovisuelles indépendantes, notamment
                documentaires, dans un cadre associatif.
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
                ni aucune inscription obligatoire ne sont
                requis.
              </p>

              <p className="mt-3">
                L’utilisateur demeure responsable de son
                équipement informatique et de sa connexion
                à Internet.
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
                Les dons effectués auprès de La Niche Studio
                ne donnent pas droit à une réduction d’impôt.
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
                Les dons ne sont pas affectés à une œuvre
                ou à un ayant droit particulier. Ils ne donnent
                lieu à aucun mécanisme de reversement automatique
                aux réalisateurs, producteurs ou autres ayants droit.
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
                applicable.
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
                du service.
              </p>
            </section>

            {/* Article 7 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                7. Services et plateformes tiers
              </h2>

              <p>
                La Baie Vitrée utilise des services externes,
                notamment Vimeo pour la diffusion des vidéos,
                HelloAsso pour la collecte des dons et
                Formspree pour la transmission des propositions
                de films.
              </p>

              <p className="mt-3">
                L’utilisation de ces services peut être soumise
                à leurs propres conditions d’utilisation et
                politiques de confidentialité.
              </p>
            </section>

            {/* Article 8 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                8. Données personnelles
              </h2>

              <p>
                Certaines fonctionnalités de La Baie Vitrée
                utilisent des informations techniques et des
                identifiants enregistrés dans le navigateur,
                notamment pour les statistiques de consultation
                et la fonctionnalité « Ma fenêtre ».
              </p>

              <p className="mt-3">
                Les informations transmises par l’intermédiaire
                du formulaire de proposition de film sont
                utilisées pour traiter les propositions reçues
                et échanger avec leurs auteurs.
              </p>

              <p className="mt-3">
                Pour toute question relative au traitement
                des données personnelles ou à l’exercice
                de vos droits, vous pouvez contacter
                l’association aux coordonnées indiquées
                dans les{" "}
                <Link
                  to="/mentions-legales"
                  className="underline underline-offset-4 hover:text-white"
                >
                  mentions légales
                </Link>.
              </p>
            </section>

            {/* Article 9 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                9. Responsabilité
              </h2>

              <p>
                L’utilisateur s’engage à utiliser la plateforme
                dans le respect de la législation applicable
                et des droits des tiers.
              </p>

              <p className="mt-3">
                La Niche Studio ne saurait être tenue
                responsable des interruptions ou difficultés
                d’accès résultant de circonstances indépendantes
                de sa volonté, sous réserve des dispositions
                légales applicables.
              </p>
            </section>

            {/* Article 10 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                10. Modification des conditions d’utilisation
              </h2>

              <p>
                Les présentes conditions générales d’utilisation
                peuvent être modifiées afin de tenir compte
                de l’évolution de la plateforme, de ses
                fonctionnalités ou de la réglementation
                applicable.
              </p>

              <p className="mt-3">
                La date de dernière mise à jour figure
                en haut de cette page.
              </p>
            </section>

            {/* Article 11 */}

            <section>
              <h2 className="text-lg font-semibold mb-2">
                11. Droit applicable
              </h2>

              <p>
                Les présentes conditions générales
                d’utilisation sont soumises au droit français.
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
