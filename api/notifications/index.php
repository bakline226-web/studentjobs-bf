<?php
// ============================================================
//  STUDENTJOBS — Notifications
//  Fichier : api/notifications/index.php
//
//  GET    /api/notifications/       → mes notifications
//  PUT    /api/notifications/?id=N  → marquer comme lue
//  DELETE /api/notifications/?id=N  → supprimer
// ============================================================

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int) $_GET['id'] : null;

$auth = requireAuth();

try {
    $pdo = Database::getConnection();

    if ($method === 'GET') {
        $nonLuesSeules = isset($_GET['non_lues']) && $_GET['non_lues'] === '1';

        $where  = ['utilisateur_id = ?'];
        $params = [$auth['utilisateur_id']];
        if ($nonLuesSeules) {
            $where[] = 'est_lue = 0';
        }

        $whereClause = implode(' AND ', $where);
        $stmt = $pdo->prepare(
            "SELECT id, type, titre, message, lien, est_lue, cree_le
             FROM notifications
             WHERE $whereClause
             ORDER BY cree_le DESC
             LIMIT 50"
        );
        $stmt->execute($params);
        $notifications = $stmt->fetchAll();

        // Compteur non lues
        $stmtCount = $pdo->prepare(
            'SELECT COUNT(*) FROM notifications WHERE utilisateur_id = ? AND est_lue = 0'
        );
        $stmtCount->execute([$auth['utilisateur_id']]);
        $nbNonLues = (int) $stmtCount->fetchColumn();

        jsonResponse(['notifications' => $notifications, 'nb_non_lues' => $nbNonLues]);
    }

    if ($method === 'PUT') {
        // Marquer comme lue (id précis ou toutes si ?all=1)
        if (isset($_GET['all']) && $_GET['all'] === '1') {
            $pdo->prepare(
                'UPDATE notifications SET est_lue = 1 WHERE utilisateur_id = ?'
            )->execute([$auth['utilisateur_id']]);
            jsonResponse(['message' => 'Toutes les notifications marquées comme lues.']);
        }

        if (!$id) errorResponse('Paramètre id manquant.', 400);

        $stmt = $pdo->prepare(
            'UPDATE notifications SET est_lue = 1
             WHERE id = ? AND utilisateur_id = ?'
        );
        $stmt->execute([$id, $auth['utilisateur_id']]);
        if ($stmt->rowCount() === 0) errorResponse('Notification introuvable.', 404);

        jsonResponse(['message' => 'Notification marquée comme lue.']);
    }

    if ($method === 'DELETE') {
        if (!$id) errorResponse('Paramètre id manquant.', 400);

        $stmt = $pdo->prepare(
            'DELETE FROM notifications WHERE id = ? AND utilisateur_id = ?'
        );
        $stmt->execute([$id, $auth['utilisateur_id']]);
        if ($stmt->rowCount() === 0) errorResponse('Notification introuvable.', 404);

        jsonResponse(['message' => 'Notification supprimée.']);
    }

    errorResponse('Méthode non autorisée.', 405);

} catch (PDOException $e) {
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
