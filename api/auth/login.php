<?php
// ============================================================
//  STUDENTJOBS — Authentification
//  POST { email, mot_de_passe, type_compte }
// ============================================================

require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    errorResponse('Méthode non autorisée.', 405);
}

$data = getJsonBody();
requireFields($data, ['email', 'mot_de_passe', 'type_compte']);

$email      = strtolower(trim($data['email']));
$motDePasse = $data['mot_de_passe'];
$typeCompte = $data['type_compte'];

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    errorResponse('Adresse email invalide.', 422);
}
if (!in_array($typeCompte, ['etudiant', 'entreprise'], true)) {
    errorResponse('Type de compte invalide.', 422);
}

try {
    $pdo = Database::getConnection();

    // Récupérer l'utilisateur en vérifiant le type de compte
    $stmt = $pdo->prepare(
        'SELECT id, email, mot_de_passe, type_compte, est_verifie
         FROM utilisateurs
         WHERE email = ? AND type_compte = ?
         LIMIT 1'
    );
    $stmt->execute([$email, $typeCompte]);
    $utilisateur = $stmt->fetch();

    if (!$utilisateur || !password_verify($motDePasse, $utilisateur['mot_de_passe'])) {
        // Message générique pour ne pas révéler si l'email existe
        errorResponse('Email ou mot de passe incorrect.', 401);
    }

    if (!$utilisateur['est_verifie']) {
        errorResponse('Veuillez vérifier votre adresse email avant de vous connecter.', 403);
    }

    // Mettre à jour la dernière connexion
    $pdo->prepare('UPDATE utilisateurs SET derniere_connexion = NOW() WHERE id = ?')
        ->execute([$utilisateur['id']]);

    // Récupérer le profil selon le type
    $profil = [];
    if ($utilisateur['type_compte'] === 'etudiant') {
        $stmt = $pdo->prepare(
            'SELECT id, prenom, nom, photo_url, pct_completion
             FROM profils_etudiants WHERE utilisateur_id = ?'
        );
        $stmt->execute([$utilisateur['id']]);
        $profil = $stmt->fetch() ?: [];
    } else {
        $stmt = $pdo->prepare(
            'SELECT id, raison_sociale, logo_url, pct_completion
             FROM profils_entreprises WHERE utilisateur_id = ?'
        );
        $stmt->execute([$utilisateur['id']]);
        $profil = $stmt->fetch() ?: [];
    }

    // Générer le JWT
    $token = jwtEncode([
        'utilisateur_id' => $utilisateur['id'],
        'type_compte'    => $utilisateur['type_compte'],
        'email'          => $utilisateur['email'],
    ]);

    jsonResponse([
        'message'     => 'Connexion réussie.',
        'token'       => $token,
        'expire_dans' => JWT_EXPIRE,
        'utilisateur' => [
            'id'          => $utilisateur['id'],
            'email'       => $utilisateur['email'],
            'type_compte' => $utilisateur['type_compte'],
            'profil'      => $profil,
        ],
    ]);

} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
