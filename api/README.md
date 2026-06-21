# StudentJobs — Documentation Backend API

## Structure

```
api/
├── config.php                  ← Connexion BDD + helpers JWT + utilitaires HTTP
├── dashboard.php               ← Statistiques tableau de bord
├── .htaccess                   ← Sécurité Apache
├── auth/
│   ├── login.php               ← POST  Connexion
│   └── register.php            ← POST  Inscription
├── offres/
│   ├── index.php               ← GET (liste/détail) + POST (créer)
│   └── sauvegardes.php         ← GET/POST/DELETE favoris étudiant
├── candidatures/
│   └── index.php               ← GET/POST/PUT/DELETE candidatures
├── profil/
│   └── index.php               ← GET (mon profil / profil public) + PUT
└── notifications/
    └── index.php               ← GET/PUT/DELETE notifications
```

---

## Configuration

Copiez le fichier `config.php` et ajustez les constantes ou définissez les **variables d'environnement** :

| Variable      | Défaut       | Description                    |
|---------------|--------------|--------------------------------|
| `DB_HOST`     | `localhost`  | Hôte MySQL                     |
| `DB_PORT`     | `3306`       | Port MySQL                     |
| `DB_NAME`     | `studentjobs`| Nom de la base                 |
| `DB_USER`     | `root`       | Utilisateur MySQL              |
| `DB_PASS`     | _(vide)_     | Mot de passe MySQL             |
| `JWT_SECRET`  | _(placeholder)_ | **À changer absolument en prod** |
| `APP_ENV`     | `development`| `production` masque les erreurs détaillées |
| `CORS_ORIGIN` | `*`          | Domaine autorisé (CORS)        |

---

## Endpoints

### Authentification

#### `POST /api/auth/login.php`
Connexion d'un utilisateur.

**Corps :**
```json
{
  "email": "kofi.sawadogo@etudiant.bf",
  "mot_de_passe": "monMotDePasse"
}
```

**Réponse 200 :**
```json
{
  "token": "<JWT>",
  "expire_dans": 604800,
  "utilisateur": { "id": 1, "type_compte": "etudiant", "profil": { ... } }
}
```

---

#### `POST /api/auth/register.php`
Création d'un compte.

**Corps :**
```json
{
  "prenom": "Lucas",
  "nom": "Martin",
  "email": "kofi.sawadogo@etudiant.bf",
  "mot_de_passe": "motDePasse123!",
  "type_compte": "etudiant"
}
```

---

### Offres

#### `GET /api/offres/index.php`
Liste des offres publiées.

**Query params :**
- `type` — `job | stage | alternance | freelance`
- `localisation` — texte libre
- `teletravail` — `1`
- `q` — recherche mot-clé
- `page` — numéro de page (défaut : 1)
- `par_page` — résultats par page (défaut : 20, max : 50)

#### `GET /api/offres/index.php?id=N`
Détail d'une offre (avec compétences, missions, niveaux requis).

#### `POST /api/offres/index.php` _(auth entreprise)_
Créer une offre.

---

### Candidatures

#### `POST /api/candidatures/index.php` _(auth étudiant)_
Postuler.
```json
{ "offre_id": 1, "message": "Je suis motivé…", "cv_url": "/uploads/cv.pdf" }
```

#### `GET /api/candidatures/index.php` _(auth)_
- Étudiant → ses candidatures
- Entreprise → candidatures reçues (filtrables par `offre_id` et `statut`)

#### `PUT /api/candidatures/index.php?id=N` _(auth entreprise)_
Changer le statut : `en_attente | vue | entretien | acceptee | refusee`

#### `DELETE /api/candidatures/index.php?id=N` _(auth étudiant)_
Retirer une candidature.

---

### Profil

#### `GET /api/profil/index.php` _(auth)_
Mon propre profil complet (avec compétences/langues ou avantages).

#### `GET /api/profil/index.php?id=N&type=etudiant` _(public)_
Profil public d'un étudiant ou d'une entreprise.

#### `PUT /api/profil/index.php` _(auth)_
Mettre à jour le profil. Champs `competences` et `langues` remplacent l'ensemble.

---

### Notifications

#### `GET /api/notifications/index.php` _(auth)_
Mes notifications (`?non_lues=1` pour filtrer).

#### `PUT /api/notifications/index.php?id=N` _(auth)_
Marquer comme lue. `?all=1` pour tout marquer.

#### `DELETE /api/notifications/index.php?id=N` _(auth)_
Supprimer une notification.

---

### Dashboard

#### `GET /api/dashboard.php` _(auth)_
Statistiques complètes selon le type de compte (étudiant ou entreprise).

---

## Authentification JWT

Toutes les routes protégées nécessitent l'en-tête :

```
Authorization: Bearer <token>
```

Le token est retourné lors de la connexion (`/api/auth/login.php`) ou l'inscription.

---

## Intégration Frontend

Remplacez les `showToast` + `setTimeout(redirect)` dans `auth.js` par des appels `fetch` :

```javascript
// Exemple connexion
async function login(email, password) {
  const res = await fetch('/api/auth/login.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, mot_de_passe: password })
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.erreur, 'error');
    return;
  }
  localStorage.setItem('sj_token', data.token);
  localStorage.setItem('sj_user', JSON.stringify(data.utilisateur));
  showToast('Connexion réussie !', 'success');
  setTimeout(() => {
    window.location.href =
      data.utilisateur.type_compte === 'entreprise'
        ? 'entreprise-profil.html'
        : 'etudiant-dashboard.html';
  }, 1200);
}
```

---

## Prérequis serveur

- PHP 8.1+ avec extensions : `pdo`, `pdo_mysql`, `json`, `mbstring`
- MySQL 8+ ou MariaDB 10.5+
- Apache avec `mod_rewrite` activé (ou Nginx avec config équivalente)
