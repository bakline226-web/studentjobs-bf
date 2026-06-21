<?php
// ============================================================
//  STUDENTJOBS — Configuration & Connexion MySQL (PDO)
//  Fichier : api/config.php
// ============================================================

// ---- Affichage des erreurs (DEV uniquement) ----
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

// ---- Paramètres de connexion ----
// Modifiez ces valeurs selon votre environnement
define('DB_HOST',    getenv('DB_HOST')     ?: 'localhost');
define('DB_PORT',    getenv('DB_PORT')     ?: '3306');
define('DB_NAME',    getenv('DB_NAME')     ?: 'studentjobs');
define('DB_USER',    getenv('DB_USER')     ?: 'root');
define('DB_PASS',    getenv('DB_PASS')     ?: 'root');  // ← mot de passe WAMP
define('DB_CHARSET', 'utf8mb4');

// ---- Paramètres applicatifs ----
define('APP_ENV',       getenv('APP_ENV') ?: 'development'); // 'production' en prod
define('JWT_SECRET',    getenv('JWT_SECRET') ?: 'changez_cette_cle_secrete_en_production_32chars');
define('JWT_EXPIRE',    60 * 60 * 24 * 7);  // 7 jours en secondes
define('BCRYPT_COST',   12);

// ---- Upload ----
define('UPLOAD_DIR',    __DIR__ . '/../uploads/');
define('UPLOAD_MAX_MB', 5);
define('ALLOWED_IMAGES', ['image/jpeg', 'image/png', 'image/webp']);
define('ALLOWED_DOCS',   ['application/pdf']);

// ---- CORS ----
// En production, remplacez '*' par votre domaine exact
define('CORS_ORIGIN',   getenv('CORS_ORIGIN') ?: '*');

// ============================================================
//  Classe Database — Singleton PDO
// ============================================================
class Database
{
    private static ?PDO $instance = null;

    /**
     * Retourne la connexion PDO unique (pattern Singleton).
     */
    public static function getConnection(): PDO
    {
        if (self::$instance === null) {
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=%s',
                DB_HOST, DB_PORT, DB_NAME, DB_CHARSET
            );

            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::MYSQL_ATTR_FOUND_ROWS   => true,
            ];

            try {
                self::$instance = new PDO($dsn, DB_USER, DB_PASS, $options);
            } catch (PDOException $e) {
                // En production, ne jamais exposer les détails de l'erreur
                if (APP_ENV === 'development') {
                    throw new RuntimeException('Connexion BDD échouée : ' . $e->getMessage(), 500);
                }
                throw new RuntimeException('Erreur interne du serveur.', 500);
            }
        }

        return self::$instance;
    }

    // Empêcher l'instanciation directe
    private function __construct() {}
    private function __clone()    {}
}

// ============================================================
//  Helpers HTTP communs
// ============================================================

/**
 * Envoie une réponse JSON et termine le script.
 *
 * @param mixed $data    Données à sérialiser
 * @param int   $status  Code HTTP (200, 201, 400, 401, 404, 500…)
 */
function jsonResponse($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Envoie une réponse d'erreur JSON standardisée.
 *
 * @param string $message Message lisible
 * @param int    $status  Code HTTP
 * @param array  $extra   Données supplémentaires optionnelles
 */
function errorResponse(string $message, int $status = 400, array $extra = []): void
{
    jsonResponse(array_merge(['erreur' => $message], $extra), $status);
}

/**
 * Définit les en-têtes CORS et répond aux requêtes OPTIONS (preflight).
 */
function setCorsHeaders(): void
{
    header('Access-Control-Allow-Origin: '  . CORS_ORIGIN);
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Max-Age: 86400');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/**
 * Lit et décode le corps JSON de la requête entrante.
 *
 * @param bool $required  Lance une erreur si le corps est absent/invalide
 * @return array
 */
function getJsonBody(bool $required = true): array
{
    $raw = file_get_contents('php://input');
    if (empty($raw)) {
        if ($required) errorResponse('Corps de requête JSON manquant.', 400);
        return [];
    }
    $data = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        errorResponse('JSON invalide : ' . json_last_error_msg(), 400);
    }
    return $data ?? [];
}

/**
 * Vérifie que les clés requises sont présentes dans un tableau.
 *
 * @param array    $data   Données à valider
 * @param string[] $keys   Clés obligatoires
 */
function requireFields(array $data, array $keys): void
{
    $missing = [];
    foreach ($keys as $key) {
        if (!isset($data[$key]) || (is_string($data[$key]) && trim($data[$key]) === '')) {
            $missing[] = $key;
        }
    }
    if (!empty($missing)) {
        errorResponse('Champs manquants : ' . implode(', ', $missing), 422);
    }
}

// ============================================================
//  Authentification JWT légère (sans bibliothèque externe)
// ============================================================

/**
 * Génère un JWT signé avec HMAC-SHA256.
 *
 * @param array $payload  Données à encoder (sans les claims réservés)
 * @return string          Token JWT
 */
function jwtEncode(array $payload): string
{
    $header = base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));

    $payload['iat'] = time();
    $payload['exp'] = time() + JWT_EXPIRE;
    $body = base64UrlEncode(json_encode($payload));

    $signature = base64UrlEncode(
        hash_hmac('sha256', "$header.$body", JWT_SECRET, true)
    );

    return "$header.$body.$signature";
}

/**
 * Vérifie et décode un JWT.
 *
 * @param string $token    Token brut (sans "Bearer ")
 * @return array           Payload décodé
 * @throws RuntimeException Si le token est invalide ou expiré
 */
function jwtDecode(string $token): array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        throw new RuntimeException('Token JWT malformé.', 401);
    }

    [$header, $body, $sig] = $parts;

    $expected = base64UrlEncode(
        hash_hmac('sha256', "$header.$body", JWT_SECRET, true)
    );

    if (!hash_equals($expected, $sig)) {
        throw new RuntimeException('Signature JWT invalide.', 401);
    }

    $payload = json_decode(base64UrlDecode($body), true);

    if (isset($payload['exp']) && $payload['exp'] < time()) {
        throw new RuntimeException('Token JWT expiré.', 401);
    }

    return $payload;
}

/**
 * Extrait et vérifie le JWT depuis l'en-tête Authorization.
 * Lance une erreur HTTP 401 si absent ou invalide.
 *
 * @return array  Payload du JWT (contient au moins 'utilisateur_id' et 'type_compte')
 */
function requireAuth(): array
{
    // Récupérer le header Authorization — plusieurs méthodes pour compatibilité WAMP/Apache/Nginx
    $authHeader = '';

    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        // WAMP avec mod_rewrite
        $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (function_exists('getallheaders')) {
        $headers = getallheaders();
        // Chercher Authorization (insensible à la casse)
        foreach ($headers as $key => $value) {
            if (strtolower($key) === 'authorization') {
                $authHeader = $value;
                break;
            }
        }
    }

    if (!(substr($authHeader, 0, strlen('Bearer ')) === 'Bearer ')) {
        errorResponse('Token d\'authentification manquant.', 401);
    }

    $token = substr($authHeader, 7);

    try {
        return jwtDecode($token);
    } catch (RuntimeException $e) {
        errorResponse($e->getMessage(), $e->getCode() ?: 401);
    }
}

// ---- Utilitaires base64url (RFC 4648 §5) ----
function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string
{
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', 4 - strlen($data) % 4));
}

// ============================================================
//  Initialisation globale
// ============================================================
setCorsHeaders();
