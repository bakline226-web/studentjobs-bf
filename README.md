# 🎓 StudentJobs BF

Plateforme web de mise en relation entre **étudiants burkinabè** et **entreprises** proposant des jobs, stages, alternances et missions freelance.

---

## 📋 Table des matières

- [Aperçu](#aperçu)
- [Technologies](#technologies)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Configuration](#configuration)
- [Structure du projet](#structure-du-projet)
- [Comptes de test](#comptes-de-test)
- [API — Endpoints](#api--endpoints)
- [Fonctionnalités](#fonctionnalités)
- [Déploiement en production](#déploiement-en-production)

---

## Aperçu

StudentJobs BF est une application web full-stack composée de :

- Un **front-end** HTML/CSS/JavaScript pur (sans framework)
- Un **back-end** PHP 8+ avec une API REST JSON
- Une **base de données** MySQL 8 / MariaDB 10.5+
- Une authentification par **token JWT** (sans cookie)

**8 entreprises burkinabè** et **15 offres d'emploi** sont pré-chargées en base de données.

---

## Technologies

| Couche | Technologie |
|--------|-------------|
| Front-end | HTML5, CSS3, JavaScript ES2022 (Vanilla) |
| Back-end | PHP 8.3 |
| Base de données | MySQL 8 / MariaDB 10.5 |
| Authentification | JWT (implémentation native PHP) |
| Serveur local | WAMP, XAMPP ou Laragon |
| Icônes | Font Awesome 6.5 |

---

## Prérequis

- **WAMP** (Windows) ou **XAMPP** / **Laragon**
- **PHP 8.0+** avec l'extension `pdo_mysql` activée
- **MySQL 8+** ou **MariaDB 10.5+**
- Un navigateur moderne (Chrome, Firefox, Edge)
- **Git** pour le clonage

---

## Installation

### 1. Cloner le dépôt

```bash
git clone https://github.com/VOTRE_USERNAME/studentjobs-bf.git
```

Ou télécharger le ZIP et extraire.

### 2. Placer le projet dans le dossier web

**WAMP :**
```
C:\wamp64\www\studentjobs\
```

**XAMPP :**
```
C:\xampp\htdocs\studentjobs\
```

**Laragon :**
```
C:\laragon\www\studentjobs\
```

### 3. Créer la base de données

1. Démarrer WAMP / XAMPP
2. Ouvrir **phpMyAdmin** → `http://localhost/phpmyadmin`
3. Cliquer sur **Nouvelle base de données** → nommer `studentjobs` → Créer
4. Sélectionner la base `studentjobs`
5. Aller dans l'onglet **Importer**
6. Choisir le fichier `database.sql` à la racine du projet
7. Cliquer sur **Exécuter**

### 4. Configurer la connexion à la base de données

Ouvrir le fichier `api/config.php` et ajuster les paramètres :

```php
define('DB_HOST', 'localhost');
define('DB_PORT', '3306');
define('DB_NAME', 'studentjobs');
define('DB_USER', 'root');
define('DB_PASS', 'root');        // ← Votre mot de passe MySQL
```

> **Note WAMP :** Le mot de passe par défaut est `root`.  
> **Note XAMPP :** Le mot de passe par défaut est vide `''`.

### 5. Vérifier l'installation

Ouvrir dans le navigateur :

```
http://localhost/studentjobs/api/test.php
```

Vous devez voir :

```json
{
  "php_version": "8.x.x",
  "php_ok": true,
  "pdo_mysql": true,
  "db_connexion": "OK",
  "nb_tables": 16,
  "nb_utilisateurs": 8,
  "nb_offres": 15
}
```

### 6. Accéder à l'application

```
http://localhost/studentjobs/auth.html
```

---

## Configuration

### Variables d'environnement (`api/config.php`)

| Constante | Valeur par défaut | Description |
|-----------|-------------------|-------------|
| `DB_HOST` | `localhost` | Hôte MySQL |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_NAME` | `studentjobs` | Nom de la base |
| `DB_USER` | `root` | Utilisateur MySQL |
| `DB_PASS` | `root` | Mot de passe MySQL |
| `APP_ENV` | `development` | Environnement (`development` / `production`) |
| `JWT_SECRET` | *(valeur par défaut)* | Clé secrète JWT — **à changer en production** |
| `JWT_EXPIRE` | `604800` | Durée du token JWT (7 jours en secondes) |

> ⚠️ **En production**, définir `APP_ENV = 'production'` et changer `JWT_SECRET` pour une clé aléatoire de 32+ caractères.

### Modules Apache requis (WAMP)

Cliquer sur l'icône WAMP → **Apache → Modules Apache** et activer :

- ✅ `rewrite_module`
- ✅ `headers_module`

---

## Structure du projet

```
studentjobs/
│
├── 📄 auth.html                   → Connexion & inscription (étudiant / entreprise)
├── 📄 marketplace.html            → Liste et recherche des offres
├── 📄 etudiant-dashboard.html     → Tableau de bord étudiant
├── 📄 etudiant-profil.html        → Gestion du profil étudiant
├── 📄 entreprise-dashboard.html   → Tableau de bord entreprise
├── 📄 entreprise-profil.html      → Gestion du profil entreprise
├── 📄 entreprise-offre.html       → Création d'une offre (wizard 3 étapes)
├── 📄 notifications.html          → Centre de notifications
│
├── 📁 css/
│   ├── global.css                 → Variables CSS, navbar, composants communs
│   ├── auth.css                   → Page d'authentification
│   ├── dashboard.css              → Tableau de bord étudiant
│   ├── entreprise.css             → Tableau de bord entreprise
│   ├── marketplace.css            → Marketplace des offres
│   ├── profil.css                 → Pages de profil
│   ├── offre.css                  → Création d'offre
│   └── notifications.css         → Page notifications
│
├── 📁 js/
│   ├── storage.js                 → Client API (fetch → PHP/MySQL) + helpers
│   ├── global.js                  → Fonctions partagées (toast, validation, dropdown)
│   ├── auth.js                    → Connexion & inscription
│   ├── dashboard.js               → Dashboard étudiant
│   ├── dashboard-entreprise.js    → Dashboard entreprise
│   ├── marketplace.js             → Filtres, candidatures, favoris
│   ├── profil-etudiant.js         → Profil étudiant (save/load)
│   ├── profil-entreprise.js       → Profil entreprise (save/load)
│   ├── offre.js                   → Wizard création d'offre
│   └── notifications.js           → Gestion des notifications
│
├── 📁 api/
│   ├── config.php                 → Connexion BDD, JWT, helpers PHP
│   ├── dashboard.php              → GET stats tableau de bord
│   ├── test.php                   → Diagnostic (supprimer en production)
│   ├── auth/
│   │   ├── login.php              → POST connexion
│   │   └── register.php          → POST inscription
│   ├── profil/
│   │   └── index.php             → GET / PUT profil
│   ├── offres/
│   │   ├── index.php             → GET liste/détail, POST créer
│   │   └── sauvegardes.php       → GET / POST / DELETE favoris
│   ├── candidatures/
│   │   └── index.php             → GET liste, POST postuler
│   └── notifications/
│       └── index.php             → GET / PUT (lue) / DELETE
│
└── 📄 database.sql                → Script de création et données initiales
```

---

## Comptes de test

> Les entreprises pré-chargées en base n'ont pas de mot de passe utilisable directement — elles sont destinées à illustrer les données. Pour tester, **créer un compte** depuis `auth.html`.

### Créer un compte étudiant
1. Ouvrir `http://localhost/studentjobs/auth.html`
2. Sélectionner **Étudiant(e)**
3. Cliquer sur **Inscription**
4. Remplir le formulaire et valider

### Créer un compte entreprise
1. Ouvrir `http://localhost/studentjobs/auth.html`
2. Sélectionner **Entreprise**
3. Cliquer sur **Inscription**
4. Remplir le formulaire et valider

---

## API — Endpoints

Tous les endpoints retournent du JSON. Les routes protégées nécessitent un header :

```
Authorization: Bearer <token_jwt>
```

### Authentification

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `POST` | `/api/auth/register.php` | ❌ | Inscription |
| `POST` | `/api/auth/login.php` | ❌ | Connexion |

### Profil

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/profil/index.php` | ✅ | Mon profil |
| `PUT` | `/api/profil/index.php` | ✅ | Modifier mon profil |
| `GET` | `/api/profil/index.php?id=N&type=etudiant` | ❌ | Profil public |

### Offres

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/offres/index.php` | ❌ | Liste des offres |
| `GET` | `/api/offres/index.php?id=N` | ❌ | Détail d'une offre |
| `POST` | `/api/offres/index.php` | ✅ (entreprise) | Créer une offre |
| `GET` | `/api/offres/sauvegardes.php` | ✅ (étudiant) | Mes favoris |
| `POST` | `/api/offres/sauvegardes.php` | ✅ (étudiant) | Toggle favori |

### Candidatures

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/candidatures/index.php` | ✅ | Mes candidatures |
| `POST` | `/api/candidatures/index.php` | ✅ (étudiant) | Postuler |

### Dashboard

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/dashboard.php` | ✅ | Stats (étudiant ou entreprise) |

### Notifications

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/notifications/index.php` | ✅ | Mes notifications |
| `PUT` | `/api/notifications/index.php?id=N` | ✅ | Marquer comme lue |
| `PUT` | `/api/notifications/index.php?all=1` | ✅ | Tout marquer comme lu |
| `DELETE` | `/api/notifications/index.php?id=N` | ✅ | Supprimer |

---

## Fonctionnalités

### Espace Étudiant
- ✅ Inscription et connexion (espace dédié, séparé de l'espace entreprise)
- ✅ Tableau de bord avec statistiques réelles (candidatures, favoris, taux de réponse)
- ✅ Profil complet (bio, formation, compétences, langues, disponibilités, CV)
- ✅ Marketplace avec filtres combinables (type de contrat, secteur, ville, rémunération)
- ✅ Postuler à une offre (formulaire dynamique selon les champs définis par l'entreprise)
- ✅ Sauvegarder des offres en favoris
- ✅ Centre de notifications

### Espace Entreprise
- ✅ Inscription et connexion (espace dédié)
- ✅ Tableau de bord (offres actives, candidatures reçues)
- ✅ Gestion du profil entreprise (logo, description, avantages, contact RH)
- ✅ Création d'offres en 3 étapes (wizard)

### Données initiales
- ✅ 8 entreprises burkinabè pré-chargées
- ✅ 15 offres d'emploi variées (stage, job, alternance, freelance)
- ✅ Compétences et missions associées à chaque offre

---

## Déploiement en production

### 1. Modifier `api/config.php`

```php
define('APP_ENV', 'production');
define('JWT_SECRET', 'VOTRE_CLE_ALEATOIRE_DE_32_CARACTERES_MINIMUM');
define('DB_PASS', 'VOTRE_VRAI_MOT_DE_PASSE');
```

### 2. Supprimer les fichiers de diagnostic

```bash
rm api/test.php
rm api/test_flow.php
```

### 3. Désactiver l'affichage des erreurs PHP

Dans `api/config.php`, supprimer ou commenter :

```php
// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);
```

### 4. Configurer HTTPS

Forcer HTTPS dans le `.htaccess` racine :

```apache
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

### 5. Vérifier les permissions

```bash
chmod 644 api/config.php
chmod 755 api/
```

---

## Licence

Projet académique — Université / Institut supérieur, Burkina Faso.

---

*Développé avec ❤️ pour les étudiants du Burkina Faso*
