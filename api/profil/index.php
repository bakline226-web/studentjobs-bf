<?php
// ============================================================
//  STUDENTJOBS — Profils (étudiant & entreprise)
//  Fichier : api/profil/index.php
//
//  GET  /api/profil/           → mon profil (auth requise)
//  PUT  /api/profil/           → mettre à jour mon profil
//  GET  /api/profil/?id=N&type=etudiant|entreprise → profil public
// ============================================================

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int) $_GET['id'] : null;
$type   = $_GET['type'] ?? null;

try {
    $pdo = Database::getConnection();

    // ===========================================================
    //  GET — Consulter un profil
    // ===========================================================
    if ($method === 'GET') {

        if ($id && $type) {
            // ---- Profil public (sans auth) ----
            if ($type === 'etudiant') {
                $stmt = $pdo->prepare(
                    'SELECT pe.id, pe.prenom, pe.nom, pe.ville, pe.bio, pe.photo_url,
                            pe.ecole, pe.niveau_etudes, pe.domaine_etudes, pe.annee_fin,
                            pe.lien_linkedin, pe.lien_github, pe.lien_portfolio,
                            pe.dispo_temps_plein, pe.dispo_mi_temps, pe.dispo_weekend,
                            pe.dispo_soirs, pe.dispo_vacances, pe.date_dispo_debut
                     FROM profils_etudiants pe WHERE pe.id = ?'
                );
                $stmt->execute([$id]);
                $profil = $stmt->fetch();
                if (!$profil) errorResponse('Profil étudiant introuvable.', 404);

                // Compétences
                $stmt = $pdo->prepare(
                    'SELECT competence FROM competences_etudiants WHERE etudiant_id = ?'
                );
                $stmt->execute([$id]);
                $profil['competences'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

                // Langues
                $stmt = $pdo->prepare(
                    'SELECT langue, niveau FROM langues_etudiants WHERE etudiant_id = ?'
                );
                $stmt->execute([$id]);
                $profil['langues'] = $stmt->fetchAll();

                jsonResponse($profil);
            }

            if ($type === 'entreprise') {
                $stmt = $pdo->prepare(
                    'SELECT pe.id, pe.raison_sociale, pe.secteur_activite, pe.taille,
                            pe.annee_creation, pe.site_web, pe.logo_url,
                            pe.adresse, pe.ville, pe.code_postal, pe.pays,
                            pe.description, pe.valeurs, pe.est_verifiee
                     FROM profils_entreprises pe WHERE pe.id = ?'
                );
                $stmt->execute([$id]);
                $profil = $stmt->fetch();
                if (!$profil) errorResponse('Profil entreprise introuvable.', 404);

                // Avantages
                $stmt = $pdo->prepare(
                    'SELECT avantage FROM avantages_entreprises WHERE entreprise_id = ?'
                );
                $stmt->execute([$id]);
                $profil['avantages'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

                // Offres actives
                $stmt = $pdo->prepare(
                    'SELECT id, titre, type_contrat, localisation, date_publication
                     FROM offres
                     WHERE entreprise_id = ? AND est_publiee = 1
                     ORDER BY date_publication DESC LIMIT 10'
                );
                $stmt->execute([$id]);
                $profil['offres_actives'] = $stmt->fetchAll();

                jsonResponse($profil);
            }

            errorResponse('Type de profil invalide. Valeurs : etudiant, entreprise.', 400);
        }

        // ---- Mon profil (auth requise) ----
        $auth = requireAuth();

        if ($auth['type_compte'] === 'etudiant') {
            $stmt = $pdo->prepare(
                'SELECT pe.*
                 FROM profils_etudiants pe WHERE pe.utilisateur_id = ?'
            );
            $stmt->execute([$auth['utilisateur_id']]);
            $profil = $stmt->fetch();
            if (!$profil) errorResponse('Profil introuvable.', 404);

            $stmtComp = $pdo->prepare(
                'SELECT competence FROM competences_etudiants WHERE etudiant_id = ?'
            );
            $stmtComp->execute([$profil['id']]);
            $profil['competences'] = $stmtComp->fetchAll(PDO::FETCH_COLUMN);

            $stmtLang = $pdo->prepare(
                'SELECT langue, niveau FROM langues_etudiants WHERE etudiant_id = ?'
            );
            $stmtLang->execute([$profil['id']]);
            $profil['langues'] = $stmtLang->fetchAll();

            jsonResponse($profil);
        }

        // Entreprise
        $stmt = $pdo->prepare(
            'SELECT pe.*
             FROM profils_entreprises pe WHERE pe.utilisateur_id = ?'
        );
        $stmt->execute([$auth['utilisateur_id']]);
        $profil = $stmt->fetch();
        if (!$profil) errorResponse('Profil introuvable.', 404);

        $stmtAv = $pdo->prepare(
            'SELECT avantage FROM avantages_entreprises WHERE entreprise_id = ?'
        );
        $stmtAv->execute([$profil['id']]);
        $profil['avantages'] = $stmtAv->fetchAll(PDO::FETCH_COLUMN);

        jsonResponse($profil);
    }

    // ===========================================================
    //  PUT — Mettre à jour mon profil
    // ===========================================================
    if ($method === 'PUT') {
        $auth = requireAuth();
        $data = getJsonBody();

        $pdo->beginTransaction();

        if ($auth['type_compte'] === 'etudiant') {
            $stmt = $pdo->prepare('SELECT id FROM profils_etudiants WHERE utilisateur_id = ?');
            $stmt->execute([$auth['utilisateur_id']]);
            $profil = $stmt->fetch();
            if (!$profil) errorResponse('Profil introuvable.', 404);

            $etudiantId = $profil['id'];

            // Champs modifiables
            $champs = [
                'prenom','nom','date_naissance','telephone','ville','bio','photo_url',
                'ecole','niveau_etudes','domaine_etudes','annee_fin','num_carte_etudiant','carte_url',
                'cv_url','cv_nom','lettre_motivation',
                'dispo_temps_plein','dispo_mi_temps','dispo_weekend','dispo_soirs',
                'dispo_vacances','date_dispo_debut',
                'lien_linkedin','lien_github','lien_portfolio',
            ];

            // Troncatures pour respecter les limites VARCHAR de la BDD
            if (isset($data['bio']))         $data['bio']         = mb_substr($data['bio'], 0, 200);
            if (isset($data['lettre_motivation'])) $data['lettre_motivation'] = mb_substr($data['lettre_motivation'], 0, 5000);

            $set = []; $params = [];
            foreach ($champs as $champ) {
                if (array_key_exists($champ, $data)) {
                    $set[]    = "$champ = ?";
                    $params[] = $data[$champ];
                }
            }

            if (!empty($set)) {
                // Calcul de la complétude
                $params[] = $etudiantId;
                $pdo->prepare(
                    'UPDATE profils_etudiants SET ' . implode(', ', $set) . ' WHERE id = ?'
                )->execute($params);
            }

            // Compétences (remplacement complet)
            if (isset($data['competences']) && is_array($data['competences'])) {
                $pdo->prepare('DELETE FROM competences_etudiants WHERE etudiant_id = ?')
                    ->execute([$etudiantId]);
                $stmtComp = $pdo->prepare(
                    'INSERT INTO competences_etudiants (etudiant_id, competence) VALUES (?,?)'
                );
                foreach ($data['competences'] as $comp) {
                    if (is_string($comp) && trim($comp) !== '') {
                        $stmtComp->execute([$etudiantId, trim($comp)]);
                    }
                }
            }

            // Langues (remplacement complet)
            if (isset($data['langues']) && is_array($data['langues'])) {
                $pdo->prepare('DELETE FROM langues_etudiants WHERE etudiant_id = ?')
                    ->execute([$etudiantId]);
                $niveauxValides = ['debutant','intermediaire','courant','natif'];
                $stmtLang = $pdo->prepare(
                    'INSERT INTO langues_etudiants (etudiant_id, langue, niveau) VALUES (?,?,?)'
                );
                foreach ($data['langues'] as $l) {
                    if (!empty($l['langue'])) {
                        $stmtLang->execute([
                            $etudiantId,
                            trim($l['langue']),
                            in_array($l['niveau'] ?? '', $niveauxValides, true)
                                ? $l['niveau'] : 'intermediaire',
                        ]);
                    }
                }
            }

            // Mettre à jour le % de complétion
            $pdo->prepare(
                'UPDATE profils_etudiants
                 SET pct_completion = (
                   (prenom        IS NOT NULL AND prenom        != \'\') +
                   (nom           IS NOT NULL AND nom           != \'\') +
                   (photo_url     IS NOT NULL AND photo_url     != \'\') +
                   (ecole         IS NOT NULL AND ecole         != \'\') +
                   (niveau_etudes IS NOT NULL AND niveau_etudes != \'\') +
                   (cv_url        IS NOT NULL AND cv_url        != \'\') +
                   (bio           IS NOT NULL AND bio           != \'\') +
                   (ville         IS NOT NULL AND ville         != \'\') +
                   (telephone     IS NOT NULL AND telephone     != \'\') +
                   (lien_linkedin IS NOT NULL AND lien_linkedin != \'\')
                 ) * 10
                 WHERE id = ?'
            )->execute([$etudiantId]);

        } else {
            // ---- Entreprise ----
            $stmt = $pdo->prepare('SELECT id FROM profils_entreprises WHERE utilisateur_id = ?');
            $stmt->execute([$auth['utilisateur_id']]);
            $profil = $stmt->fetch();
            if (!$profil) errorResponse('Profil introuvable.', 404);

            $entrepriseId = $profil['id'];

            $champs = [
                'raison_sociale','secteur_activite','taille','annee_creation','site_web','logo_url',
                'adresse','ville','code_postal','pays','email_rh','telephone',
                'description','valeurs','rccm','justif_url',
                'rh_nom','rh_poste','rh_email','rh_telephone',
            ];

            // Troncatures pour respecter les limites VARCHAR de la BDD
            if (isset($data['bio']))         $data['bio']         = mb_substr($data['bio'], 0, 200);
            if (isset($data['lettre_motivation'])) $data['lettre_motivation'] = mb_substr($data['lettre_motivation'], 0, 5000);

            // Troncatures entreprise
            if (isset($data['description'])) $data['description'] = mb_substr($data['description'], 0, 500);
            if (isset($data['valeurs']))     $data['valeurs']     = mb_substr($data['valeurs'], 0, 1000);

            $set = []; $params = [];
            foreach ($champs as $champ) {
                if (array_key_exists($champ, $data)) {
                    $set[]    = "$champ = ?";
                    $params[] = $data[$champ];
                }
            }

            if (!empty($set)) {
                $params[] = $entrepriseId;
                $pdo->prepare(
                    'UPDATE profils_entreprises SET ' . implode(', ', $set) . ' WHERE id = ?'
                )->execute($params);
            }

            // Avantages (remplacement complet)
            if (isset($data['avantages']) && is_array($data['avantages'])) {
                $pdo->prepare('DELETE FROM avantages_entreprises WHERE entreprise_id = ?')
                    ->execute([$entrepriseId]);
                $stmtAv = $pdo->prepare(
                    'INSERT INTO avantages_entreprises (entreprise_id, avantage) VALUES (?,?)'
                );
                foreach ($data['avantages'] as $av) {
                    if (is_string($av) && trim($av) !== '') {
                        $stmtAv->execute([$entrepriseId, trim($av)]);
                    }
                }
            }

            // % complétion entreprise
            $pdo->prepare(
                'UPDATE profils_entreprises
                 SET pct_completion = (
                   (raison_sociale  IS NOT NULL AND raison_sociale  != \'\') +
                   (secteur_activite IS NOT NULL AND secteur_activite != \'\') +
                   (logo_url        IS NOT NULL AND logo_url        != \'\') +
                   (description     IS NOT NULL AND description     != \'\') +
                   (adresse         IS NOT NULL AND adresse         != \'\') +
                   (email_rh        IS NOT NULL AND email_rh        != \'\') +
                   (site_web        IS NOT NULL AND site_web        != \'\') +
                   (telephone       IS NOT NULL AND telephone       != \'\') +
                   (rh_nom          IS NOT NULL AND rh_nom          != \'\') +
                   (rccm            IS NOT NULL AND rccm            != \'\')
                 ) * 10
                 WHERE id = ?'
            )->execute([$entrepriseId]);
        }

        $pdo->commit();
        jsonResponse(['message' => 'Profil mis à jour.']);
    }

    errorResponse('Méthode non autorisée.', 405);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
