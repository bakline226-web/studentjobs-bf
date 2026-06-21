<?php
// ============================================================
//  STUDENTJOBS — Offres (liste + détail + création)
//  Fichier : api/offres/index.php
//
//  GET  /api/offres/          → liste des offres publiées (avec filtres)
//  GET  /api/offres/?id=N     → détail d'une offre
//  POST /api/offres/          → créer une offre (entreprise authentifiée)
// ============================================================

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int) $_GET['id'] : null;

try {
    $pdo = Database::getConnection();

    // ===========================================================
    //  GET — Liste des offres publiées ou détail d'une offre
    // ===========================================================
    if ($method === 'GET') {

        if ($id) {
            // ---- Détail d'une offre ----
            $stmt = $pdo->prepare(
                'SELECT o.*,
                        pe.raison_sociale, pe.logo_url, pe.secteur_activite,
                        pe.ville AS entreprise_ville, pe.site_web, pe.est_verifiee,
                        pe.description AS entreprise_description
                 FROM offres o
                 INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
                 WHERE o.id = ? AND o.est_publiee = 1'
            );
            $stmt->execute([$id]);
            $offre = $stmt->fetch();

            if (!$offre) errorResponse('Offre introuvable.', 404);

            // Compétences requises
            $stmt = $pdo->prepare('SELECT competence FROM competences_offres WHERE offre_id = ?');
            $stmt->execute([$id]);
            $offre['competences'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

            // Missions
            $stmt = $pdo->prepare(
                'SELECT mission FROM missions_offres WHERE offre_id = ? ORDER BY ordre ASC'
            );
            $stmt->execute([$id]);
            $offre['missions'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

            // Niveaux requis
            $stmt = $pdo->prepare('SELECT niveau FROM niveaux_requis_offres WHERE offre_id = ?');
            $stmt->execute([$id]);
            $offre['niveaux_requis'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

            jsonResponse($offre);
        }

        // ---- Liste avec filtres ----
        $where  = ['o.est_publiee = 1', '(o.date_limite IS NULL OR o.date_limite >= CURDATE())'];
        $params = [];

        // Filtre type de contrat
        $typesValides = ['job', 'stage', 'alternance', 'freelance'];
        if (!empty($_GET['type']) && in_array($_GET['type'], $typesValides, true)) {
            $where[]  = 'o.type_contrat = ?';
            $params[] = $_GET['type'];
        }

        // Filtre localisation (recherche partielle)
        if (!empty($_GET['localisation'])) {
            $where[]  = 'o.localisation LIKE ?';
            $params[] = '%' . $_GET['localisation'] . '%';
        }

        // Filtre télétravail
        if (isset($_GET['teletravail']) && $_GET['teletravail'] === '1') {
            $where[] = 'o.teletravail = 1';
        }

        // Filtre mot-clé (titre ou description)
        if (!empty($_GET['q'])) {
            $where[]  = '(o.titre LIKE ? OR o.description LIKE ?)';
            $kw       = '%' . $_GET['q'] . '%';
            $params[] = $kw;
            $params[] = $kw;
        }

        // Pagination
        $page     = max(1, (int) ($_GET['page'] ?? 1));
        $perPage  = min(50, max(1, (int) ($_GET['par_page'] ?? 20)));
        $offset   = ($page - 1) * $perPage;

        $whereClause = implode(' AND ', $where);

        // Comptage total
        $stmtCount = $pdo->prepare(
            "SELECT COUNT(*) FROM offres o WHERE $whereClause"
        );
        $stmtCount->execute($params);
        $total = (int) $stmtCount->fetchColumn();

        // Résultats paginés
        $sql = "SELECT o.id, o.titre, o.type_contrat, o.duree, o.date_debut,
                       o.remuneration, o.devise, o.selon_profil, o.frequence_remun,
                       o.localisation, o.teletravail, o.nb_postes,
                       o.date_limite, o.date_publication,
                       pe.id AS entreprise_id, pe.raison_sociale,
                       pe.secteur_activite, pe.logo_url, pe.est_verifiee
                FROM offres o
                INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
                WHERE $whereClause
                ORDER BY o.date_publication DESC
                LIMIT $perPage OFFSET $offset";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $offres = $stmt->fetchAll();

        // Ajouter les compétences à chaque offre
        $ids = array_column($offres, 'id');
        if (!empty($ids)) {
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $stmtComp = $pdo->prepare(
                "SELECT offre_id, competence FROM competences_offres WHERE offre_id IN ($placeholders)"
            );
            $stmtComp->execute($ids);
            $competencesMap = [];
            foreach ($stmtComp->fetchAll() as $row) {
                $competencesMap[$row['offre_id']][] = $row['competence'];
            }
            foreach ($offres as &$offre) {
                $offre['competences'] = $competencesMap[$offre['id']] ?? [];
            }
            unset($offre);
        }

        jsonResponse([
            'offres'      => $offres,
            'pagination'  => [
                'total'      => $total,
                'page'       => $page,
                'par_page'   => $perPage,
                'nb_pages'   => (int) ceil($total / $perPage),
            ],
        ]);
    }

    // ===========================================================
    //  POST — Créer une offre (réservé aux entreprises)
    // ===========================================================
    if ($method === 'POST') {
        $auth = requireAuth();

        if ($auth['type_compte'] !== 'entreprise') {
            errorResponse('Seules les entreprises peuvent publier des offres.', 403);
        }

        $data = getJsonBody();
        requireFields($data, ['titre', 'type_contrat', 'description']);

        $typesValides = ['job', 'stage', 'alternance', 'freelance'];
        if (!in_array($data['type_contrat'], $typesValides, true)) {
            errorResponse('Type de contrat invalide.', 422);
        }

        // Récupérer l'id du profil entreprise
        $stmt = $pdo->prepare(
            'SELECT id FROM profils_entreprises WHERE utilisateur_id = ?'
        );
        $stmt->execute([$auth['utilisateur_id']]);
        $entreprise = $stmt->fetch();
        if (!$entreprise) errorResponse('Profil entreprise introuvable.', 404);

        $pdo->beginTransaction();

        // Insérer l'offre
        $stmt = $pdo->prepare(
            'INSERT INTO offres
                (entreprise_id, titre, type_contrat, duree, date_debut, nb_postes,
                 description, remuneration, devise, frequence_remun, selon_profil,
                 localisation, teletravail, horaire_matin, horaire_apm, horaire_soir,
                 horaire_weekend, est_publiee, date_limite)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        );
        $stmt->execute([
            $entreprise['id'],
            trim($data['titre']),
            $data['type_contrat'],
            $data['duree']         ?? null,
            $data['date_debut']    ?? null,
            (int) ($data['nb_postes'] ?? 1),
            trim($data['description']),
            isset($data['remuneration']) ? (float) $data['remuneration'] : null,
            $data['devise']        ?? 'XOF',
            $data['frequence_remun'] ?? null,
            (int) ($data['selon_profil'] ?? 0),
            $data['localisation']  ?? null,
            (int) ($data['teletravail']  ?? 0),
            (int) ($data['horaire_matin']   ?? 0),
            (int) ($data['horaire_apm']     ?? 0),
            (int) ($data['horaire_soir']    ?? 0),
            (int) ($data['horaire_weekend'] ?? 0),
            (int) ($data['est_publiee']     ?? 1),
            $data['date_limite']   ?? null,
        ]);
        $offreId = (int) $pdo->lastInsertId();

        // Compétences requises
        if (!empty($data['competences']) && is_array($data['competences'])) {
            $stmtComp = $pdo->prepare(
                'INSERT INTO competences_offres (offre_id, competence) VALUES (?,?)'
            );
            foreach ($data['competences'] as $comp) {
                if (is_string($comp) && trim($comp) !== '') {
                    $stmtComp->execute([$offreId, trim($comp)]);
                }
            }
        }

        // Missions
        if (!empty($data['missions']) && is_array($data['missions'])) {
            $stmtMis = $pdo->prepare(
                'INSERT INTO missions_offres (offre_id, mission, ordre) VALUES (?,?,?)'
            );
            foreach ($data['missions'] as $i => $mission) {
                if (is_string($mission) && trim($mission) !== '') {
                    $stmtMis->execute([$offreId, trim($mission), $i]);
                }
            }
        }

        // Niveaux d'études requis
        if (!empty($data['niveaux_requis']) && is_array($data['niveaux_requis'])) {
            $niveauxValides = ['bts','but','l1','l2','l3','m1','m2','doctorat'];
            $stmtNiv = $pdo->prepare(
                'INSERT INTO niveaux_requis_offres (offre_id, niveau) VALUES (?,?)'
            );
            foreach ($data['niveaux_requis'] as $niveau) {
                if (in_array($niveau, $niveauxValides, true)) {
                    $stmtNiv->execute([$offreId, $niveau]);
                }
            }
        }

        $pdo->commit();
        jsonResponse(['message' => 'Offre créée.', 'offre_id' => $offreId], 201);
    }

    errorResponse('Méthode non autorisée.', 405);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    errorResponse(APP_ENV === 'development' ? $e->getMessage() : 'Erreur serveur.', 500);
} catch (RuntimeException $e) {
    errorResponse($e->getMessage(), $e->getCode() ?: 500);
}
