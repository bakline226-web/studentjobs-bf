<?php
// ============================================================
//  STUDENTJOBS — Inscription
//  Fichier : api/auth/register.php
//  Méthode : POST
//  Corps   : { "prenom", "nom", "email", "mot_de_passe", "type_compte" }
// ============================================================

require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    errorResponse('Méthode non autorisée.', 405);
}

$data = getJsonBody();
requireFields($data, ['prenom', 'nom', 'email', 'mot_de_passe', 'type_compte']);

$prenom      = trim($data['prenom']);
$nom         = trim($data['nom']);
$email       = strtolower(trim($data['email']));
$motDePasse  = $data['mot_de_passe'];
$typeCompte  = $data['type_compte'];

// ---- Validations ----
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    errorResponse('Adresse email invalide.', 422);
}
if (strlen($motDePasse) < 8) {
    errorResponse('Le mot de passe doit contenir au moins 8 caractères.', 422);
}
if (!in_array($typeCompte, ['etudiant', 'entreprise'], true)) {
    errorResponse('Type de compte invalide. Valeurs autorisées : etudiant, entreprise.', 422);
}

try {
    $pdo = Database::getConnection();

    // Vérifier l'unicité de l'email
    $stmt = $pdo->prepare('SELECT id FROM utilisateurs WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        errorResponse('Un compte avec cet email existe déjà.', 409);
    }

    $pdo->beginTransaction();

    // Hacher le mot de passe
    $hash = password_hash($motDePasse, PASSWORD_BCRYPT, ['cost' => BCRYPT_COST]);

    // Token de vérification email (à envoyer par mail en production)
    $tokenVerif = bin2hex(random_bytes(32));

    // Créer l'utilisateur
    $stmt = $pdo->prepare(
        'INSERT INTO utilisateurs (email, mot_de_passe, type_compte, est_verifie, token_verification)
         VALUES (?, ?, ?, 1, ?)'
        // NOTE : est_verifie = 1 pour simplifier le dev.
        // En production, mettez 0 et envoyez un email de vérification.
    );
    $stmt->execute([$email, $hash, $typeCompte, $tokenVerif]);
    $utilisateurId = (int) $pdo->lastInsertId();

    // Créer le profil associé
    if ($typeCompte === 'etudiant') {
        $stmt = $pdo->prepare(
            'INSERT INTO profils_etudiants (utilisateur_id, prenom, nom) VALUES (?, ?, ?)'
        );
        $stmt->execute([$utilisateurId, $prenom, $nom]);
        $profilId = (int) $pdo->lastInsertId();
        $redirect = 'etudiant-profil.html';
    } else {
        // Pour une entreprise, raison_sociale = prénom + nom à l'inscription
        $raisonSociale = trim($prenom . ' ' . $nom);
        $stmt = $pdo->prepare(
            'INSERT INTO profils_entreprises (utilisateur_id, raison_sociale) VALUES (?, ?)'
        );
        $stmt->execute([$utilisateurId, $raisonSociale]);
        $profilId = (int) $pdo->lastInsertId();
        $redirect = 'entreprise-profil.html';
    }

    $pdo->commit();

    // Générer le JWT directement (pas d'email de vérification en dev)
    $token = jwtEncode([
        'utilisateur_id' => $utilisateurId,
        'type_compte'    => $typeCompte,
        'email'          => $email,
    ]);

    jsonResponse([
        'message'     => 'Compte créé avec succès.',
        'token'       => $token,
        'expire_dans' => JWT_EXPIRE,
        'redirect'    => $redirect,
        'utilisateur' => [
            'id'          => $utilisateurId,
            'email'       => $email,
            'type_compte' => $typeCompte,
            'profil_id'   => $profilId,
        ],
    ], 201);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    // Code 23000 = contrainte d'unicité MySQL
    if ($e->getCode() === '23000') {
        errorResponse('Un compte avec cet email existe déjà.', 409);
    }
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
