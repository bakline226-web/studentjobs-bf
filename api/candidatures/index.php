<?php
// ============================================================
//  STUDENTJOBS — Candidatures
//  Fichier : api/candidatures/index.php
//
//  POST /api/candidatures/            → postuler à une offre (étudiant)
//  GET  /api/candidatures/            → mes candidatures (étudiant ou entreprise)
//  PUT  /api/candidatures/?id=N       → changer le statut (entreprise)
//  DELETE /api/candidatures/?id=N     → retirer une candidature (étudiant)
// ============================================================

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int) $_GET['id'] : null;

$auth = requireAuth();

try {
    $pdo = Database::getConnection();

    // ===========================================================
    //  POST — Postuler à une offre
    // ===========================================================
    if ($method === 'POST') {
        if ($auth['type_compte'] !== 'etudiant') {
            errorResponse('Seuls les étudiants peuvent postuler.', 403);
        }

        $data = getJsonBody();
        requireFields($data, ['offre_id']);

        $offreId = (int) $data['offre_id'];

        // Récupérer le profil étudiant
        $stmt = $pdo->prepare('SELECT id FROM profils_etudiants WHERE utilisateur_id = ?');
        $stmt->execute([$auth['utilisateur_id']]);
        $etudiant = $stmt->fetch();
        if (!$etudiant) errorResponse('Profil étudiant introuvable.', 404);

        // Vérifier que l'offre existe et est publiée
        $stmt = $pdo->prepare(
            'SELECT id, entreprise_id, titre FROM offres WHERE id = ? AND est_publiee = 1'
        );
        $stmt->execute([$offreId]);
        $offre = $stmt->fetch();
        if (!$offre) errorResponse('Offre introuvable ou non disponible.', 404);

        // Vérifier si déjà candidaté
        $stmt = $pdo->prepare(
            'SELECT id FROM candidatures WHERE etudiant_id = ? AND offre_id = ?'
        );
        $stmt->execute([$etudiant['id'], $offreId]);
        if ($stmt->fetch()) {
            errorResponse('Vous avez déjà postulé à cette offre.', 409);
        }

        $pdo->beginTransaction();

        // Créer la candidature
        $stmt = $pdo->prepare(
            'INSERT INTO candidatures (etudiant_id, offre_id, cv_url, message)
             VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([
            $etudiant['id'],
            $offreId,
            $data['cv_url'] ?? null,
            isset($data['message']) ? trim($data['message']) : null,
        ]);
        $candidatureId = (int) $pdo->lastInsertId();

        // Notifier l'entreprise
        $stmt = $pdo->prepare('SELECT utilisateur_id FROM profils_entreprises WHERE id = ?');
        $stmt->execute([$offre['entreprise_id']]);
        $ent = $stmt->fetch();

        if ($ent) {
            $stmt = $pdo->prepare(
                'INSERT INTO notifications (utilisateur_id, type, titre, message, lien)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $ent['utilisateur_id'],
                'nouvelle_candidature',
                'Nouvelle candidature',
                'Un(e) étudiant(e) a postulé à votre offre « ' . $offre['titre'] . ' ».',
                '/entreprise-offre.html?id=' . $offreId,
            ]);
        }

        $pdo->commit();
        jsonResponse(['message' => 'Candidature envoyée.', 'candidature_id' => $candidatureId], 201);
    }

    // ===========================================================
    //  GET — Mes candidatures
    // ===========================================================
    if ($method === 'GET') {
        if ($auth['type_compte'] === 'etudiant') {
            // Récupérer le profil étudiant
            $stmt = $pdo->prepare('SELECT id FROM profils_etudiants WHERE utilisateur_id = ?');
            $stmt->execute([$auth['utilisateur_id']]);
            $etudiant = $stmt->fetch();
            if (!$etudiant) errorResponse('Profil étudiant introuvable.', 404);

            $stmt = $pdo->prepare(
                'SELECT c.id, c.statut, c.date_candidature, c.message,
                        o.id AS offre_id, o.titre, o.type_contrat, o.localisation,
                        pe.raison_sociale, pe.logo_url
                 FROM candidatures c
                 INNER JOIN offres o ON o.id = c.offre_id
                 INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
                 WHERE c.etudiant_id = ?
                 ORDER BY c.date_candidature DESC'
            );
            $stmt->execute([$etudiant['id']]);
            jsonResponse(['candidatures' => $stmt->fetchAll()]);

        } else {
            // Vue entreprise : candidatures reçues pour ses offres
            $stmt = $pdo->prepare('SELECT id FROM profils_entreprises WHERE utilisateur_id = ?');
            $stmt->execute([$auth['utilisateur_id']]);
            $entreprise = $stmt->fetch();
            if (!$entreprise) errorResponse('Profil entreprise introuvable.', 404);

            $offreIdFilter = isset($_GET['offre_id']) ? (int) $_GET['offre_id'] : null;
            $statutFilter  = $_GET['statut'] ?? null;
            $statutsValides = ['en_attente','vue','entretien','acceptee','refusee'];

            $where  = ['o.entreprise_id = ?'];
            $params = [$entreprise['id']];

            if ($offreIdFilter) {
                $where[]  = 'c.offre_id = ?';
                $params[] = $offreIdFilter;
            }
            if ($statutFilter && in_array($statutFilter, $statutsValides, true)) {
                $where[]  = 'c.statut = ?';
                $params[] = $statutFilter;
            }

            $whereClause = implode(' AND ', $where);
            $stmt = $pdo->prepare(
                "SELECT c.id, c.statut, c.date_candidature, c.message, c.cv_url,
                        o.id AS offre_id, o.titre,
                        pe.id AS etudiant_id, pe.prenom, pe.nom,
                        pe.photo_url, pe.ecole, pe.niveau_etudes, pe.domaine_etudes
                 FROM candidatures c
                 INNER JOIN offres o ON o.id = c.offre_id
                 INNER JOIN profils_etudiants pe ON pe.id = c.etudiant_id
                 WHERE $whereClause
                 ORDER BY c.date_candidature DESC"
            );
            $stmt->execute($params);
            jsonResponse(['candidatures' => $stmt->fetchAll()]);
        }
    }

    // ===========================================================
    //  PUT — Changer le statut d'une candidature (entreprise)
    // ===========================================================
    if ($method === 'PUT') {
        if ($auth['type_compte'] !== 'entreprise') {
            errorResponse('Accès réservé aux entreprises.', 403);
        }
        if (!$id) errorResponse('Paramètre id manquant.', 400);

        $data = getJsonBody();
        requireFields($data, ['statut']);

        $statutsValides = ['en_attente','vue','entretien','acceptee','refusee'];
        if (!in_array($data['statut'], $statutsValides, true)) {
            errorResponse('Statut invalide.', 422);
        }

        // Vérifier que cette candidature appartient bien à une offre de l'entreprise
        $stmt = $pdo->prepare('SELECT id FROM profils_entreprises WHERE utilisateur_id = ?');
        $stmt->execute([$auth['utilisateur_id']]);
        $entreprise = $stmt->fetch();
        if (!$entreprise) errorResponse('Profil entreprise introuvable.', 404);

        $stmt = $pdo->prepare(
            'SELECT c.id, c.etudiant_id, c.offre_id, o.titre
             FROM candidatures c
             INNER JOIN offres o ON o.id = c.offre_id
             WHERE c.id = ? AND o.entreprise_id = ?'
        );
        $stmt->execute([$id, $entreprise['id']]);
        $candidature = $stmt->fetch();
        if (!$candidature) errorResponse('Candidature introuvable.', 404);

        $pdo->beginTransaction();

        $pdo->prepare('UPDATE candidatures SET statut = ? WHERE id = ?')
            ->execute([$data['statut'], $id]);

        // Notifier l'étudiant du changement de statut
        $stmt = $pdo->prepare('SELECT utilisateur_id FROM profils_etudiants WHERE id = ?');
        $stmt->execute([$candidature['etudiant_id']]);
        $etudiant = $stmt->fetch();

        if ($etudiant) {
            $messages = [
                'vue'       => 'Votre candidature a été consultée.',
                'entretien' => 'Vous êtes invité(e) à un entretien !',
                'acceptee'  => 'Votre candidature a été acceptée. Félicitations !',
                'refusee'   => 'Votre candidature n\'a pas été retenue cette fois.',
            ];
            $msg = $messages[$data['statut']] ?? 'Le statut de votre candidature a changé.';

            $stmt = $pdo->prepare(
                'INSERT INTO notifications (utilisateur_id, type, titre, message, lien)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $etudiant['utilisateur_id'],
                'statut_change',
                'Mise à jour candidature — ' . $candidature['titre'],
                $msg,
                '/etudiant-dashboard.html',
            ]);
        }

        $pdo->commit();
        jsonResponse(['message' => 'Statut mis à jour.']);
    }

    // ===========================================================
    //  DELETE — Retirer une candidature (étudiant)
    // ===========================================================
    if ($method === 'DELETE') {
        if ($auth['type_compte'] !== 'etudiant') {
            errorResponse('Seuls les étudiants peuvent retirer leurs candidatures.', 403);
        }
        if (!$id) errorResponse('Paramètre id manquant.', 400);

        $stmt = $pdo->prepare('SELECT id FROM profils_etudiants WHERE utilisateur_id = ?');
        $stmt->execute([$auth['utilisateur_id']]);
        $etudiant = $stmt->fetch();
        if (!$etudiant) errorResponse('Profil étudiant introuvable.', 404);

        $stmt = $pdo->prepare(
            'DELETE FROM candidatures WHERE id = ? AND etudiant_id = ?'
        );
        $stmt->execute([$id, $etudiant['id']]);

        if ($stmt->rowCount() === 0) errorResponse('Candidature introuvable.', 404);

        jsonResponse(['message' => 'Candidature retirée.']);
    }

    errorResponse('Méthode non autorisée.', 405);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
