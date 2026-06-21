<?php
// ============================================================
//  STUDENTJOBS — Tableau de bord (statistiques)
//  Fichier : api/dashboard.php
//
//  GET /api/dashboard.php  → statistiques du compte connecté
// ============================================================

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    errorResponse('Méthode non autorisée.', 405);
}

$auth = requireAuth();

try {
    $pdo = Database::getConnection();

    if ($auth['type_compte'] === 'etudiant') {
        $stmt = $pdo->prepare('SELECT id, pct_completion FROM profils_etudiants WHERE utilisateur_id = ?');
        $stmt->execute([$auth['utilisateur_id']]);
        $profil = $stmt->fetch();
        if (!$profil) errorResponse('Profil introuvable.', 404);

        $etudiantId = $profil['id'];

        // Candidatures par statut
        $stmt = $pdo->prepare(
            'SELECT statut, COUNT(*) AS nb
             FROM candidatures WHERE etudiant_id = ?
             GROUP BY statut'
        );
        $stmt->execute([$etudiantId]);
        $candidaturesParStatut = [];
        foreach ($stmt->fetchAll() as $row) {
            $candidaturesParStatut[$row['statut']] = (int) $row['nb'];
        }

        // Offres sauvegardées
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM offres_sauvegardees WHERE etudiant_id = ?'
        );
        $stmt->execute([$etudiantId]);
        $nbSauvegardes = (int) $stmt->fetchColumn();

        // Vues du profil (30 derniers jours)
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM vues_profil_etudiant
             WHERE etudiant_id = ? AND vu_le >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
        );
        $stmt->execute([$etudiantId]);
        $nbVues = (int) $stmt->fetchColumn();

        // Dernières candidatures
        $stmt = $pdo->prepare(
            'SELECT c.id, c.statut, c.date_candidature,
                    o.titre, o.type_contrat,
                    pe.raison_sociale, pe.logo_url
             FROM candidatures c
             INNER JOIN offres o ON o.id = c.offre_id
             INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
             WHERE c.etudiant_id = ?
             ORDER BY c.date_candidature DESC LIMIT 5'
        );
        $stmt->execute([$etudiantId]);
        $dernieresCandidatures = $stmt->fetchAll();

        // Offres recommandées (même type de contrat que les candidatures existantes)
        $stmt = $pdo->prepare(
            'SELECT DISTINCT o.id, o.titre, o.type_contrat, o.localisation,
                    o.remuneration, o.devise, o.teletravail,
                    pe.raison_sociale, pe.logo_url
             FROM offres o
             INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
             WHERE o.est_publiee = 1
               AND o.id NOT IN (SELECT offre_id FROM candidatures WHERE etudiant_id = ?)
               AND o.id NOT IN (SELECT offre_id FROM offres_sauvegardees WHERE etudiant_id = ?)
             ORDER BY o.date_publication DESC LIMIT 6'
        );
        $stmt->execute([$etudiantId, $etudiantId]);
        $offresRecommandees = $stmt->fetchAll();

        jsonResponse([
            'type_compte'           => 'etudiant',
            'pct_completion'        => (int) $profil['pct_completion'],
            'nb_candidatures'       => array_sum($candidaturesParStatut),
            'candidatures_par_statut' => $candidaturesParStatut,
            'nb_offres_sauvegardees'  => $nbSauvegardes,
            'nb_vues_profil'          => $nbVues,
            'dernieres_candidatures'  => $dernieresCandidatures,
            'offres_recommandees'     => $offresRecommandees,
        ]);

    } else {
        // ---- Tableau de bord entreprise ----
        $stmt = $pdo->prepare(
            'SELECT id, pct_completion FROM profils_entreprises WHERE utilisateur_id = ?'
        );
        $stmt->execute([$auth['utilisateur_id']]);
        $profil = $stmt->fetch();
        if (!$profil) errorResponse('Profil introuvable.', 404);

        $entrepriseId = $profil['id'];

        // Offres actives
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM offres WHERE entreprise_id = ? AND est_publiee = 1'
        );
        $stmt->execute([$entrepriseId]);
        $nbOffresActives = (int) $stmt->fetchColumn();

        // Total candidatures reçues
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM candidatures c
             INNER JOIN offres o ON o.id = c.offre_id
             WHERE o.entreprise_id = ?'
        );
        $stmt->execute([$entrepriseId]);
        $nbCandidatures = (int) $stmt->fetchColumn();

        // Candidatures non traitées (en_attente)
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM candidatures c
             INNER JOIN offres o ON o.id = c.offre_id
             WHERE o.entreprise_id = ? AND c.statut = \'en_attente\''
        );
        $stmt->execute([$entrepriseId]);
        $nbEnAttente = (int) $stmt->fetchColumn();

        // Dernières candidatures reçues
        $stmt = $pdo->prepare(
            'SELECT c.id, c.statut, c.date_candidature,
                    o.titre AS offre_titre,
                    pe.prenom, pe.nom, pe.photo_url, pe.ecole, pe.niveau_etudes
             FROM candidatures c
             INNER JOIN offres o ON o.id = c.offre_id
             INNER JOIN profils_etudiants pe ON pe.id = c.etudiant_id
             WHERE o.entreprise_id = ?
             ORDER BY c.date_candidature DESC LIMIT 8'
        );
        $stmt->execute([$entrepriseId]);
        $dernieresCandidatures = $stmt->fetchAll();

        // Mes offres avec compteur de candidatures
        $stmt = $pdo->prepare(
            'SELECT o.id, o.titre, o.type_contrat, o.localisation,
                    o.est_publiee, o.date_publication, o.date_limite,
                    COUNT(c.id) AS nb_candidatures
             FROM offres o
             LEFT JOIN candidatures c ON c.offre_id = o.id
             WHERE o.entreprise_id = ?
             GROUP BY o.id
             ORDER BY o.date_publication DESC LIMIT 10'
        );
        $stmt->execute([$entrepriseId]);
        $mesOffres = $stmt->fetchAll();

        jsonResponse([
            'type_compte'           => 'entreprise',
            'pct_completion'        => (int) $profil['pct_completion'],
            'nb_offres_actives'     => $nbOffresActives,
            'nb_candidatures_total' => $nbCandidatures,
            'nb_candidatures_en_attente' => $nbEnAttente,
            'dernieres_candidatures'=> $dernieresCandidatures,
            'mes_offres'            => $mesOffres,
        ]);
    }

} catch (PDOException $e) {
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
