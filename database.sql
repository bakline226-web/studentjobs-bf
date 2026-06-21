-- ============================================================
--  STUDENTJOBS — Script de création de la base de données
--  SGBD : MySQL 8+ / MariaDB 10.5+
--  Encodage : UTF-8 (utf8mb4)
-- ============================================================

CREATE DATABASE IF NOT EXISTS studentjobs
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE studentjobs;

-- ============================================================
--  TABLE : utilisateurs
--  Contient tous les comptes (étudiants ET entreprises)
-- ============================================================
CREATE TABLE utilisateurs (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    email           VARCHAR(255)     NOT NULL,
    mot_de_passe    VARCHAR(255)     NOT NULL,  -- bcrypt hash
    type_compte     ENUM('etudiant', 'entreprise') NOT NULL,
    est_verifie     TINYINT(1)       NOT NULL DEFAULT 0,
    token_verification VARCHAR(100)  NULL,
    date_inscription DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    derniere_connexion DATETIME      NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_email (email)
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : profils_etudiants
--  Informations personnelles et académiques de l'étudiant
-- ============================================================
CREATE TABLE profils_etudiants (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    utilisateur_id  INT UNSIGNED     NOT NULL,
    prenom          VARCHAR(100)     NOT NULL,
    nom             VARCHAR(100)     NOT NULL,
    date_naissance  DATE             NULL,
    telephone       VARCHAR(20)      NULL,
    ville           VARCHAR(100)     NULL,
    bio             VARCHAR(200)     NULL,
    photo_url       VARCHAR(500)     NULL,
    -- Infos académiques
    ecole           VARCHAR(200)     NULL,
    niveau_etudes   ENUM('bts','but','l1','l2','l3','m1','m2','doctorat') NULL,
    domaine_etudes  VARCHAR(150)     NULL,
    annee_fin       YEAR             NULL,
    num_carte_etudiant VARCHAR(50)   NULL,
    carte_url       VARCHAR(500)     NULL,
    -- CV & documents
    cv_url          VARCHAR(500)     NULL,
    cv_nom          VARCHAR(200)     NULL,
    lettre_motivation TEXT           NULL,
    -- Disponibilité
    dispo_temps_plein  TINYINT(1)    NOT NULL DEFAULT 0,
    dispo_mi_temps     TINYINT(1)    NOT NULL DEFAULT 0,
    dispo_weekend      TINYINT(1)    NOT NULL DEFAULT 0,
    dispo_soirs        TINYINT(1)    NOT NULL DEFAULT 0,
    dispo_vacances     TINYINT(1)    NOT NULL DEFAULT 0,
    date_dispo_debut   DATE          NULL,
    -- Réseaux
    lien_linkedin   VARCHAR(500)     NULL,
    lien_github     VARCHAR(500)     NULL,
    lien_portfolio  VARCHAR(500)     NULL,
    -- Métadonnées
    pct_completion  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    cree_le         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    mis_a_jour_le   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_utilisateur (utilisateur_id),
    CONSTRAINT fk_pe_utilisateur FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : competences_etudiants
--  Tags de compétences liés au profil étudiant
-- ============================================================
CREATE TABLE competences_etudiants (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    etudiant_id     INT UNSIGNED     NOT NULL,
    competence      VARCHAR(100)     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_ce_etudiant FOREIGN KEY (etudiant_id)
        REFERENCES profils_etudiants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : langues_etudiants
--  Langues parlées par l'étudiant avec niveau
-- ============================================================
CREATE TABLE langues_etudiants (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    etudiant_id     INT UNSIGNED     NOT NULL,
    langue          VARCHAR(80)      NOT NULL,
    niveau          ENUM('debutant','intermediaire','courant','natif') NOT NULL DEFAULT 'intermediaire',
    PRIMARY KEY (id),
    CONSTRAINT fk_le_etudiant FOREIGN KEY (etudiant_id)
        REFERENCES profils_etudiants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : profils_entreprises
--  Informations de l'entreprise recrutant des étudiants
-- ============================================================
CREATE TABLE profils_entreprises (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    utilisateur_id  INT UNSIGNED     NOT NULL,
    raison_sociale  VARCHAR(200)     NOT NULL,
    secteur_activite VARCHAR(100)    NULL,
    taille          ENUM('1-10','11-50','51-200','200+') NULL,
    annee_creation  YEAR             NULL,
    site_web        VARCHAR(500)     NULL,
    logo_url        VARCHAR(500)     NULL,
    -- Coordonnées
    adresse         VARCHAR(255)     NULL,
    ville           VARCHAR(100)     NULL,
    code_postal     VARCHAR(10)      NULL,
    pays            VARCHAR(80)      NOT NULL DEFAULT 'Burkina Faso',
    email_rh        VARCHAR(255)     NULL,
    telephone       VARCHAR(20)      NULL,
    -- Présentation
    description     VARCHAR(500)     NULL,
    valeurs         TEXT             NULL,
    -- Légal
    rccm            VARCHAR(30)      NULL,
    justif_url      VARCHAR(500)     NULL,
    est_verifiee    TINYINT(1)       NOT NULL DEFAULT 0,
    -- Contact RH
    rh_nom          VARCHAR(150)     NULL,
    rh_poste        VARCHAR(150)     NULL,
    rh_email        VARCHAR(255)     NULL,
    rh_telephone    VARCHAR(20)      NULL,
    -- Métadonnées
    pct_completion  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    cree_le         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    mis_a_jour_le   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_utilisateur_e (utilisateur_id),
    CONSTRAINT fk_pent_utilisateur FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : avantages_entreprises
--  Avantages cochés par l'entreprise (horaires flex, télétravail…)
-- ============================================================
CREATE TABLE avantages_entreprises (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    entreprise_id   INT UNSIGNED     NOT NULL,
    avantage        VARCHAR(100)     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_ae_entreprise FOREIGN KEY (entreprise_id)
        REFERENCES profils_entreprises(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : offres
--  Offres d'emploi publiées par les entreprises
-- ============================================================
CREATE TABLE offres (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    entreprise_id   INT UNSIGNED     NOT NULL,
    titre           VARCHAR(200)     NOT NULL,
    type_contrat    ENUM('job','stage','alternance','freelance') NOT NULL,
    duree           VARCHAR(50)      NULL,
    date_debut      DATE             NULL,
    nb_postes       TINYINT UNSIGNED NOT NULL DEFAULT 1,
    description     TEXT             NOT NULL,
    remuneration    DECIMAL(10,2)    NULL,
    devise          VARCHAR(10)      NOT NULL DEFAULT 'XOF',
    frequence_remun ENUM('horaire','mensuel','forfait') NULL,
    selon_profil    TINYINT(1)       NOT NULL DEFAULT 0,
    localisation    VARCHAR(200)     NULL,
    teletravail     TINYINT(1)       NOT NULL DEFAULT 0,
    -- Horaires
    horaire_matin       TINYINT(1)   NOT NULL DEFAULT 0,
    horaire_apm         TINYINT(1)   NOT NULL DEFAULT 0,
    horaire_soir        TINYINT(1)   NOT NULL DEFAULT 0,
    horaire_weekend     TINYINT(1)   NOT NULL DEFAULT 0,
    -- Publication
    est_publiee     TINYINT(1)       NOT NULL DEFAULT 1,
    date_limite     DATE             NULL,
    date_publication DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cree_le         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    mis_a_jour_le   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_offre_entreprise (entreprise_id),
    KEY idx_offre_type (type_contrat),
    KEY idx_offre_publiee (est_publiee),
    CONSTRAINT fk_off_entreprise FOREIGN KEY (entreprise_id)
        REFERENCES profils_entreprises(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : competences_offres
--  Compétences requises pour une offre
-- ============================================================
CREATE TABLE competences_offres (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    offre_id        INT UNSIGNED     NOT NULL,
    competence      VARCHAR(100)     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_co_offre FOREIGN KEY (offre_id)
        REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : missions_offres
--  Liste des missions principales d'une offre
-- ============================================================
CREATE TABLE missions_offres (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    offre_id        INT UNSIGNED     NOT NULL,
    mission         VARCHAR(300)     NOT NULL,
    ordre           TINYINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT fk_mo_offre FOREIGN KEY (offre_id)
        REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : niveaux_requis_offres
--  Niveaux d'études acceptés pour une offre
-- ============================================================
CREATE TABLE niveaux_requis_offres (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    offre_id        INT UNSIGNED     NOT NULL,
    niveau          ENUM('bts','but','l1','l2','l3','m1','m2','doctorat') NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_nr_offre FOREIGN KEY (offre_id)
        REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : candidatures
--  Candidatures envoyées par les étudiants
-- ============================================================
CREATE TABLE candidatures (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    etudiant_id     INT UNSIGNED     NOT NULL,
    offre_id        INT UNSIGNED     NOT NULL,
    cv_url          VARCHAR(500)     NULL,
    message         TEXT             NULL,
    statut          ENUM('en_attente','vue','entretien','acceptee','refusee')
                                     NOT NULL DEFAULT 'en_attente',
    date_candidature DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_mise_a_jour DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_candidature (etudiant_id, offre_id),
    KEY idx_cand_offre (offre_id),
    KEY idx_cand_statut (statut),
    CONSTRAINT fk_cand_etudiant FOREIGN KEY (etudiant_id)
        REFERENCES profils_etudiants(id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_offre FOREIGN KEY (offre_id)
        REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : offres_sauvegardees
--  Favoris : offres sauvegardées par un étudiant
-- ============================================================
CREATE TABLE offres_sauvegardees (
    etudiant_id     INT UNSIGNED     NOT NULL,
    offre_id        INT UNSIGNED     NOT NULL,
    sauvegarde_le   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (etudiant_id, offre_id),
    CONSTRAINT fk_os_etudiant FOREIGN KEY (etudiant_id)
        REFERENCES profils_etudiants(id) ON DELETE CASCADE,
    CONSTRAINT fk_os_offre FOREIGN KEY (offre_id)
        REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : notifications
--  Notifications in-app (nouvelle candidature, réponse…)
-- ============================================================
CREATE TABLE notifications (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    utilisateur_id  INT UNSIGNED     NOT NULL,
    type            VARCHAR(80)      NOT NULL,  -- 'nouvelle_candidature', 'statut_change'…
    titre           VARCHAR(200)     NOT NULL,
    message         TEXT             NULL,
    lien            VARCHAR(500)     NULL,
    est_lue         TINYINT(1)       NOT NULL DEFAULT 0,
    cree_le         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_notif_user (utilisateur_id, est_lue),
    CONSTRAINT fk_notif_user FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLE : vues_profil_etudiant
--  Comptage des vues du profil étudiant (par entreprise)
-- ============================================================
CREATE TABLE vues_profil_etudiant (
    id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    etudiant_id     INT UNSIGNED     NOT NULL,
    entreprise_id   INT UNSIGNED     NULL,
    vu_le           DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_vpe_etudiant (etudiant_id),
    CONSTRAINT fk_vpe_etudiant FOREIGN KEY (etudiant_id)
        REFERENCES profils_etudiants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  VUES UTILES
-- ============================================================

-- Vue : offres publiées avec infos entreprise
CREATE OR REPLACE VIEW v_offres_publiees AS
SELECT
    o.id,
    o.titre,
    o.type_contrat,
    o.duree,
    o.date_debut,
    o.nb_postes,
    o.remuneration,
    o.devise,
    o.selon_profil,
    o.localisation,
    o.teletravail,
    o.date_limite,
    o.date_publication,
    pe.id          AS entreprise_id,
    pe.raison_sociale,
    pe.secteur_activite,
    pe.logo_url,
    pe.ville       AS entreprise_ville,
    pe.est_verifiee
FROM offres o
INNER JOIN profils_entreprises pe ON pe.id = o.entreprise_id
WHERE o.est_publiee = 1
  AND (o.date_limite IS NULL OR o.date_limite >= CURDATE())
ORDER BY o.date_publication DESC;

-- Vue : statistiques étudiant
CREATE OR REPLACE VIEW v_stats_etudiant AS
SELECT
    pe.utilisateur_id,
    pe.id AS etudiant_id,
    COUNT(DISTINCT c.id)   AS nb_candidatures,
    COUNT(DISTINCT os.offre_id) AS nb_offres_sauvegardees,
    (SELECT COUNT(*) FROM vues_profil_etudiant vp WHERE vp.etudiant_id = pe.id) AS nb_vues_profil,
    ROUND(
      100.0 * COUNT(DISTINCT CASE WHEN c.statut != 'en_attente' THEN c.id END)
        / NULLIF(COUNT(DISTINCT c.id), 0)
    , 0) AS taux_reponse
FROM profils_etudiants pe
LEFT JOIN candidatures c  ON c.etudiant_id = pe.id
LEFT JOIN offres_sauvegardees os ON os.etudiant_id = pe.id
GROUP BY pe.id;

-- ============================================================
--  DONNÉES DE TEST (optionnel)
-- ============================================================

-- Pas d'étudiant de test : les étudiants s'inscrivent eux-mêmes
-- Comptes entreprises prédéfinis (utilisateurs 1→2)
INSERT INTO utilisateurs (email, mot_de_passe, type_compte, est_verifie) VALUES
('rh@techcorpbf.com',    '$2y$12$hashedpassword_placeholder_ent1', 'entreprise', 1),
('contact@retailcobf.com','$2y$12$hashedpassword_placeholder_ent2','entreprise', 1);

-- Profils entreprises (entreprise_id 1 et 2 → utilisateurs 1 et 2)
INSERT INTO profils_entreprises (utilisateur_id, raison_sociale, secteur_activite, taille, ville, email_rh, est_verifiee, description, pct_completion)
VALUES
(1, 'TechCorp BF Solutions', 'Technologie / Numérique', '11-50', 'Ouagadougou', 'rh@techcorpbf.com', 1,
 'TechCorp BF Solutions développe des solutions numériques innovantes pour les PME burkinabè.', 90),
(2, 'Retail & Co BF', 'Commerce / Distribution', '51-200', 'Bobo-Dioulasso', 'contact@retailcobf.com', 1,
 'Réseau de boutiques spécialisées avec présence nationale au Burkina Faso.', 80);

-- Entreprises supplémentaires (utilisateurs 3→8)
INSERT INTO utilisateurs (email, mot_de_passe, type_compte, est_verifie) VALUES
('contact@ouaga-digital.bf',      '$2y$12$hashedpassword_ent3', 'entreprise', 1),
('rh@banque-atlantique-bf.com',   '$2y$12$hashedpassword_ent4', 'entreprise', 1),
('emploi@eduburkina.bf',          '$2y$12$hashedpassword_ent5', 'entreprise', 1),
('rh@sonabel.bf',                 '$2y$12$hashedpassword_ent6', 'entreprise', 1),
('contact@agri-burkina.bf',       '$2y$12$hashedpassword_ent7', 'entreprise', 1),
('recrutement@media-faso.bf',     '$2y$12$hashedpassword_ent8', 'entreprise', 1);

-- Profils des nouvelles entreprises
INSERT INTO profils_entreprises (utilisateur_id, raison_sociale, secteur_activite, taille, ville, email_rh, est_verifiee, description, pct_completion)
VALUES
(3, 'Ouaga Digital Hub',        'Technologie / Numérique',    '11-50',  'Ouagadougou',  'contact@ouaga-digital.bf',    1, 'Incubateur et agence numérique au cœur de Ouagadougou, accompagnant les startups burkinabè.', 85),
(4, 'Banque Atlantique BF',     'Finance / Banque',           '200+',   'Ouagadougou',  'rh@banque-atlantique-bf.com',  1, 'Filiale burkinabè d\'un groupe bancaire panafricain présent dans 8 pays.', 95),
(5, 'EduBurkina',               'Éducation / Formation',      '11-50',  'Ouagadougou',  'emploi@eduburkina.bf',         1, 'Plateforme EdTech proposant des formations certifiantes aux jeunes burkinabè.', 80),
(6, 'SONABEL',                  'Énergie / Infrastructure',   '200+',   'Ouagadougou',  'rh@sonabel.bf',                1, 'Société Nationale d\'Électricité du Burkina, acteur clé du développement énergétique national.', 90),
(7, 'AgriTech Burkina',         'Agriculture / Agroalimentaire','1-10', 'Koudougou',    'contact@agri-burkina.bf',      1, 'Startup innovante qui connecte agriculteurs et marchés via le numérique.', 70),
(8,'Media Faso',               'Médias / Communication',     '11-50',  'Ouagadougou',  'recrutement@media-faso.bf',    1, 'Agence de communication digitale et production audiovisuelle burkinabè.', 78);

-- Offres
INSERT INTO offres (entreprise_id, titre, type_contrat, duree, nb_postes, description, remuneration, devise, frequence_remun, localisation, teletravail, est_publiee)
VALUES
-- TechCorp BF Solutions (entreprise_id = 1)
(1, 'Développeur React Junior',          'stage',      '3 mois',        1,
 'Rejoignez notre équipe pour développer des interfaces modernes avec React et TypeScript. Vous participerez à la conception de composants réutilisables et à l\'amélioration des performances des applications web.',
 200000, 'XOF', 'mensuel', 'Ouagadougou, Secteur 15', 1, 1),

(1, 'Assistant(e) DevOps',               'alternance', '12 mois',       1,
 'Participez à la mise en place de pipelines CI/CD et à la supervision des environnements cloud. Idéal pour un(e) étudiant(e) en informatique souhaitant acquérir une expérience solide en infrastructure.',
 250000, 'XOF', 'mensuel', 'Ouagadougou, Secteur 15', 1, 1),

(1, 'Développeur Mobile Flutter',        'stage',      '6 mois',        1,
 'Développez des applications mobiles cross-platform en Flutter pour nos clients PME burkinabè. Une bonne maîtrise de Dart est appréciée.',
 180000, 'XOF', 'mensuel', 'Ouagadougou, Secteur 15', 1, 1),

-- Retail & Co BF (entreprise_id = 2)
(2, 'Vendeur(se) Temps Partiel',         'job',        'Indéterminé',   3,
 'Accueillez et conseillez nos clients dans une ambiance dynamique. Week-ends et soirées disponibles. Aucune expérience requise, formation assurée.',
 1000, 'XOF', 'horaire', 'Bobo-Dioulasso, Secteur 7', 0, 1),

(2, 'Assistant(e) Merchandising',        'stage',      '3 mois',        1,
 'Participez à la mise en rayon, à l\'organisation des vitrines et au suivi des stocks. Profil commerce ou gestion apprécié.',
 80000, 'XOF', 'mensuel', 'Bobo-Dioulasso, Secteur 7', 0, 1),

-- Ouaga Digital Hub (entreprise_id = 3)
(3, 'Community Manager',                 'freelance',  'Mission longue', 1,
 'Gérez les réseaux sociaux de nos clients (Facebook, Instagram, LinkedIn, TikTok). Créez du contenu engageant, analysez les performances et proposez des stratégies de croissance.',
 150000, 'XOF', 'mensuel', 'Ouagadougou, Plateau Central', 1, 1),

(3, 'Stagiaire Design UI/UX',            'stage',      '4 mois',        2,
 'Concevez des maquettes et prototypes pour des applications web et mobiles. Maîtrise de Figma requise. Portfolio exigé.',
 120000, 'XOF', 'mensuel', 'Ouagadougou, Plateau Central', 1, 1),

-- Banque Atlantique BF (entreprise_id = 4)
(4, 'Stagiaire Analyste Crédit',         'stage',      '6 mois',        2,
 'Analysez les dossiers de crédit des PME, rédigez des notes d\'analyse financière et participez aux comités de crédit. Niveau L3/M1 Finance ou Comptabilité requis.',
 200000, 'XOF', 'mensuel', 'Ouagadougou, Avenue Kwame Nkrumah', 0, 1),

(4, 'Conseiller(ère) Clientèle Week-end','job',        'Indéterminé',   4,
 'Accueillez les clients en agence le samedi, répondez à leurs demandes et orientez-les vers les bons services. Bonne présentation et sens de l\'écoute indispensables.',
 1500, 'XOF', 'horaire', 'Ouagadougou, Avenue Kwame Nkrumah', 0, 1),

-- EduBurkina (entreprise_id = 5)
(5, 'Tuteur / Tutrice en Informatique',  'freelance',  'Récurrent',     5,
 'Dispensez des cours particuliers en ligne ou en présentiel sur les bases de la programmation, Excel, WordPress. Niveau L2 minimum. Horaires flexibles.',
 3000, 'XOF', 'horaire', 'Ouagadougou (et télétravail)', 1, 1),

(5, 'Coordinateur(trice) Pédagogique',   'alternance', '12 mois',       1,
 'Assistez l\'équipe pédagogique dans la conception de contenus de formation, le suivi des apprenants et l\'animation de webinaires. Profil éducation ou communication apprécié.',
 180000, 'XOF', 'mensuel', 'Ouagadougou, Secteur 9', 1, 1),

-- SONABEL (entreprise_id = 6)
(6, 'Stagiaire Génie Électrique',        'stage',      '3 mois',        2,
 'Participez aux interventions terrain, à la maintenance des équipements et à la rédaction de rapports techniques. Réservé aux étudiants en génie électrique ou électrotechnique.',
 150000, 'XOF', 'mensuel', 'Ouagadougou, Direction Générale', 0, 1),

-- AgriTech Burkina (entreprise_id = 7)
(7, 'Développeur(se) Web Junior',        'stage',      '4 mois',        1,
 'Contribuez au développement de notre plateforme de mise en relation agriculteurs-marchés. Stack : PHP\/Laravel, Vue.js, MySQL. Télétravail partiel possible.',
 130000, 'XOF', 'mensuel', 'Koudougou', 1, 1),

(7, 'Agent de Terrain / Enquêteur(trice)','job',       'Indéterminé',   6,
 'Collectez des données agricoles sur le terrain dans les provinces du Centre-Ouest. Déplacements fréquents. Moto obligatoire. Indemnités de terrain comprises.',
 2500, 'XOF', 'horaire', 'Koudougou et environs', 0, 1),

-- Media Faso (entreprise_id = 8)
(8, 'Stagiaire Monteur(se) Vidéo',       'stage',      '3 mois',        1,
 'Montez des contenus vidéo pour nos clients (spots publicitaires, reportages, contenus réseaux sociaux). Maîtrise de Premiere Pro ou DaVinci Resolve requise.',
 100000, 'XOF', 'mensuel', 'Ouagadougou, Secteur 4', 0, 1);

-- Compétences par offre
INSERT INTO competences_offres (offre_id, competence) VALUES
(1,'React'),(1,'JavaScript'),(1,'TypeScript'),(1,'Git'),
(2,'Linux'),(2,'Docker'),(2,'CI/CD'),(2,'Git'),
(3,'Flutter'),(3,'Dart'),(3,'Firebase'),(3,'Git'),
(4,'Vente'),(4,'Communication'),(4,'Caisse'),
(5,'Merchandising'),(5,'Gestion de stock'),(5,'Commerce'),
(6,'Facebook Ads'),(6,'Canva'),(6,'Copywriting'),(6,'Analytics'),
(7,'Figma'),(7,'Adobe XD'),(7,'UI/UX'),(7,'Prototypage'),
(8,'Analyse financière'),(8,'Excel'),(8,'Finance'),
(9,'Relation client'),(9,'Communication'),
(10,'Python'),(10,'Enseignement'),(10,'Pédagogie'),
(11,'Gestion pédagogique'),(11,'Communication'),(11,'Formation'),
(12,'Génie électrique'),(12,'Maintenance'),(12,'AutoCAD'),
(13,'PHP'),(13,'Laravel'),(13,'Vue.js'),(13,'MySQL'),
(14,'Enquête terrain'),(14,'Excel'),(14,'Collecte de données'),
(15,'Premiere Pro'),(15,'DaVinci Resolve'),(15,'Montage vidéo');

-- Missions offre 1 (Développeur React)
INSERT INTO missions_offres (offre_id, mission, ordre) VALUES
(1,'Développer des composants React réutilisables',1),
(1,'Participer aux revues de code hebdomadaires',2),
(1,'Intégrer les maquettes Figma en HTML/CSS',3),
(1,'Rédiger la documentation technique',4);

-- Missions offre 3 (Flutter)
INSERT INTO missions_offres (offre_id, mission, ordre) VALUES
(3,'Développer les écrans de l\'application mobile',1),
(3,'Intégrer les API REST du back-end',2),
(3,'Rédiger les tests unitaires',3);

-- Missions offre 6 (Community Manager)
INSERT INTO missions_offres (offre_id, mission, ordre) VALUES
(6,'Planifier et publier les contenus sur les réseaux sociaux',1),
(6,'Analyser les performances mensuelles',2),
(6,'Répondre aux commentaires et messages',3);

-- Missions offre 13 (Dev Web AgriTech)
INSERT INTO missions_offres (offre_id, mission, ordre) VALUES
(13,'Développer de nouvelles fonctionnalités sur la plateforme',1),
(13,'Corriger les bugs signalés par les utilisateurs',2),
(13,'Participer aux réunions hebdomadaires de l\'équipe',3);

-- Aucune candidature de test : un nouvel étudiant commence avec 0 candidature

-- Offres sauvegardées
-- Aucune offre sauvegardée de test : un nouvel étudiant commence avec 0 offre sauvegardée

-- ============================================================
--  INDEX SUPPLÉMENTAIRES (performances)
-- ============================================================
ALTER TABLE offres ADD INDEX idx_offre_localisation (localisation(50));
ALTER TABLE offres ADD INDEX idx_offre_date (date_publication);
ALTER TABLE candidatures ADD INDEX idx_cand_date (date_candidature);
