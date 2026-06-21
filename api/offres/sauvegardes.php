<?php
// ============================================================
//  STUDENTJOBS — Offres sauvegardées (favoris)
//  GET    → mes offres sauvegardées
//  POST   → sauvegarder / toggle
//  DELETE ?offre_id=N → retirer
// ============================================================

require_once __DIR__ . '/../config.php';

$method  = $_SERVER['REQUEST_METHOD'];
$auth    = requireAuth();   // ← doit être AVANT toute utilisation de $auth
$offreId = isset($_GET['offre_id']) ? (int) $_GET['offre_id'] : null;

if ($auth['type_compte'] !== 'etudiant') {
    errorResponse('Réservé aux étudiants.', 403);
}

try {
    $pdo = Database::getConnection();

    $stmt = $pdo->prepare('SELECT id FROM profils_etudiants WHERE utilisateur_id = ?');
    $stmt->execute([$auth['utilisateur_id']]);
    $etudiant = $stmt->fetch();
    if (!$etudiant) errorResponse('Profil introuvable.', 404);

    // ── GET ──────────────────────────────────────────────────
    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT o.id, o.titre, o.type_contrat, o.localisation,
                    o.remuneration, o.devise, o.frequence_remun, o.date_publication,
                    pe.raison_sociale, pe.logo_url,
                    os.sauvegarde_le
             FROM offres_sauvegardees os
             INNER JOIN offres o  ON o.id  = os.offre_id
             INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
             WHERE os.etudiant_id = ?
             ORDER BY os.sauvegarde_le DESC'
        );
        $stmt->execute([$etudiant['id']]);
        jsonResponse(['offres_sauvegardees' => $stmt->fetchAll()]);
    }

    // ── POST — toggle ─────────────────────────────────────────
    if ($method === 'POST') {
        $data        = getJsonBody();
        requireFields($data, ['offre_id']);
        $offreIdPost = (int) $data['offre_id'];

        // Vérifier que l'offre existe
        $stmt = $pdo->prepare('SELECT id FROM offres WHERE id = ? AND est_publiee = 1');
        $stmt->execute([$offreIdPost]);
        if (!$stmt->fetch()) errorResponse('Offre introuvable.', 404);

        // Vérifier si déjà sauvegardée
        $stmt = $pdo->prepare(
            'SELECT 1 FROM offres_sauvegardees WHERE etudiant_id = ? AND offre_id = ?'
        );
        $stmt->execute([$etudiant['id'], $offreIdPost]);

        if ($stmt->fetch()) {
            // Déjà sauvegardée → retirer
            $pdo->prepare(
                'DELETE FROM offres_sauvegardees WHERE etudiant_id = ? AND offre_id = ?'
            )->execute([$etudiant['id'], $offreIdPost]);
            jsonResponse(['action' => 'removed', 'message' => 'Offre retirée des favoris.']);
        } else {
            // Ajouter
            $pdo->prepare(
                'INSERT INTO offres_sauvegardees (etudiant_id, offre_id) VALUES (?,?)'
            )->execute([$etudiant['id'], $offreIdPost]);
            jsonResponse(['action' => 'added', 'message' => 'Offre sauvegardée.'], 201);
        }
    }

    // ── DELETE ────────────────────────────────────────────────
    if ($method === 'DELETE') {
        if (!$offreId) errorResponse('Paramètre offre_id manquant.', 400);
        $stmt = $pdo->prepare(
            'DELETE FROM offres_sauvegardees WHERE etudiant_id = ? AND offre_id = ?'
        );
        $stmt->execute([$etudiant['id'], $offreId]);
        if ($stmt->rowCount() === 0) errorResponse('Offre non trouvée dans les favoris.', 404);
        jsonResponse(['message' => 'Offre retirée des favoris.']);
    }

    errorResponse('Méthode non autorisée.', 405);

} catch (PDOException $e) {
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
