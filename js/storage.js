/* ========================================================
   STUDENTJOBS — API CLIENT
   Toutes les données passent par l'API PHP → MySQL.
   Le token JWT est stocké dans localStorage (sessionStorage
   serait plus sécurisé mais moins pratique en dev local).
   ======================================================== */

const API = 'api'; // chemin relatif vers le dossier api/

const SJ = {

  /* ══════════════════════════════════════
     TOKEN JWT
  ══════════════════════════════════════ */
  getToken()        { return localStorage.getItem('sj_token') || null; },
  setToken(token)   { localStorage.setItem('sj_token', token); },
  clearToken()      { localStorage.removeItem('sj_token'); },

  /* ══════════════════════════════════════
     SESSION (infos légères, pas le profil complet)
  ══════════════════════════════════════ */
  getSession() {
    try { return JSON.parse(localStorage.getItem('sj_session')) || null; }
    catch { return null; }
  },
  setSession(data) { localStorage.setItem('sj_session', JSON.stringify(data)); },
  clearSession()   {
    localStorage.removeItem('sj_session');
    localStorage.removeItem('sj_token');
  },

  /* ══════════════════════════════════════
     REQUÊTE HTTP GÉNÉRIQUE
  ══════════════════════════════════════ */
  async request(endpoint, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const options = { method, headers };
    if (body && method !== 'GET') options.body = JSON.stringify(body);

    const response = await fetch(`${API}/${endpoint}`, options);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw { status: response.status, message: data.erreur || 'Erreur serveur.' };
    }
    return data;
  },

  /* ══════════════════════════════════════
     AUTH
  ══════════════════════════════════════ */
  async register(payload) {
    const data = await this.request('auth/register.php', 'POST', payload);
    this.setToken(data.token);
    this.setSession({
      email      : data.utilisateur.email,
      type       : data.utilisateur.type_compte,
      prenom     : payload.prenom || payload.nom_entreprise || '',
      nom        : payload.nom || '',
      profil_id  : data.utilisateur.profil_id,
    });
    return data;
  },

  async login(email, motDePasse, typeCompte) {
    // Nettoyer toute session précédente avant de se reconnecter
    this.clearSession();
    const data = await this.request('auth/login.php', 'POST', {
      email, mot_de_passe: motDePasse, type_compte: typeCompte
    });
    this.setToken(data.token);
    const profil = data.utilisateur.profil || {};
    this.setSession({
      email    : data.utilisateur.email,
      type     : data.utilisateur.type_compte,
      prenom   : profil.prenom || '',
      nom      : profil.nom || profil.raison_sociale || '',
      profil_id: profil.id || null,
    });
    return data;
  },

  logout() {
    this.clearSession();
    window.location.href = 'auth.html';
  },

  /* ══════════════════════════════════════
     PROFIL
  ══════════════════════════════════════ */
  async getProfil() {
    return this.request('profil/index.php', 'GET');
  },
  async saveProfil(data) {
    return this.request('profil/index.php', 'PUT', data);
  },

  /* ══════════════════════════════════════
     OFFRES
  ══════════════════════════════════════ */
  async getOffres(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request('offres/index.php' + (qs ? '?' + qs : ''));
  },
  async getOffre(id) {
    return this.request(`offres/index.php?id=${id}`);
  },
  async creerOffre(payload) {
    return this.request('offres/index.php', 'POST', payload);
  },

  /* ══════════════════════════════════════
     CANDIDATURES
  ══════════════════════════════════════ */
  async getCandidatures() {
    return this.request('candidatures/index.php');
  },
  async postuler(offreId, message, cvUrl) {
    return this.request('candidatures/index.php', 'POST', {
      offre_id: offreId,
      message : message || null,
      cv_url  : cvUrl   || null,
    });
  },

  /* ══════════════════════════════════════
     DASHBOARD
  ══════════════════════════════════════ */
  async getDashboard() {
    return this.request('dashboard.php');
  },

  /* ══════════════════════════════════════
     OFFRES SAUVEGARDÉES
  ══════════════════════════════════════ */
  async getSauvegardes() {
    return this.request('offres/sauvegardes.php');
  },
  async toggleSauvegarde(offreId) {
    return this.request('offres/sauvegardes.php', 'POST', { offre_id: offreId });
    // Retourne { action: 'added'|'removed', message }
  },

  /* ══════════════════════════════════════
     NOTIFICATIONS
  ══════════════════════════════════════ */
  async getNotifications() {
    return this.request('notifications/index.php');
  },
  async marquerLue(id) {
    return this.request(`notifications/index.php?id=${id}`, 'PUT', { est_lue: 1 });
  },
  async marquerToutesLues() {
    return this.request('notifications/index.php?all=1', 'PUT');
  },
  async supprimerNotification(id) {
    return this.request(`notifications/index.php?id=${id}`, 'DELETE');
  },

  /* ══════════════════════════════════════
     HELPERS
  ══════════════════════════════════════ */
  initiales(prenom, nom) {
    return ((prenom?.[0] || '') + (nom?.[0] || '')).toUpperCase() || '?';
  },

  /* Catalogue local des offres (utilisé pour la marketplace côté client
     tant que l'API est disponible, sinon fallback) */
  getOffresLocales() {
    return [
      { id:1,  titre:'Développeur React Junior',        entreprise:'TechCorp BF Solutions', secteur:'tech',          contrat:'stage',      lieu:'Ouagadougou, Secteur 15',         remun:'200 000 FCFA/mois', date:'Il y a 1 jour',     teletravail:true,  color:'#2563EB', desc:'Rejoignez notre équipe pour développer des interfaces modernes avec React et TypeScript.', champs:['cv','message'] },
      { id:2,  titre:'Assistant(e) DevOps',             entreprise:'TechCorp BF Solutions', secteur:'tech',          contrat:'alternance', lieu:'Ouagadougou, Secteur 15',         remun:'250 000 FCFA/mois', date:'Il y a 2 jours',    teletravail:true,  color:'#2563EB', desc:'Participez à la mise en place de pipelines CI/CD.', champs:['cv','message','disponibilite'] },
      { id:3,  titre:'Développeur Mobile Flutter',      entreprise:'TechCorp BF Solutions', secteur:'tech',          contrat:'stage',      lieu:'Ouagadougou, Secteur 15',         remun:'180 000 FCFA/mois', date:'Il y a 3 jours',    teletravail:true,  color:'#2563EB', desc:'Développez des applications mobiles cross-platform en Flutter.', champs:['cv','message','portfolio'] },
      { id:4,  titre:'Vendeur(se) Temps Partiel',       entreprise:'Retail & Co BF',        secteur:'commerce',      contrat:'job',        lieu:'Bobo-Dioulasso, Secteur 7',       remun:'1 000 FCFA/h',      date:'Il y a 4 jours',    teletravail:false, color:'#10B981', desc:'Accueillez et conseillez nos clients dans une ambiance dynamique.', champs:['message','disponibilite'] },
      { id:5,  titre:'Assistant(e) Merchandising',      entreprise:'Retail & Co BF',        secteur:'commerce',      contrat:'stage',      lieu:'Bobo-Dioulasso, Secteur 7',       remun:'80 000 FCFA/mois',  date:'Il y a 5 jours',    teletravail:false, color:'#10B981', desc:'Participez à la mise en rayon et au suivi des stocks.', champs:['cv','message'] },
      { id:6,  titre:'Community Manager',               entreprise:'Ouaga Digital Hub',     secteur:'communication', contrat:'freelance',  lieu:'Ouagadougou, Plateau Central',    remun:'150 000 FCFA/mois', date:'Il y a 1 semaine',  teletravail:true,  color:'#F59E0B', desc:'Gérez les réseaux sociaux de nos clients.', champs:['cv','message','portfolio','disponibilite'] },
      { id:7,  titre:'Stagiaire Design UI/UX',          entreprise:'Ouaga Digital Hub',     secteur:'communication', contrat:'stage',      lieu:'Ouagadougou, Plateau Central',    remun:'120 000 FCFA/mois', date:'Il y a 1 semaine',  teletravail:true,  color:'#F59E0B', desc:'Concevez des maquettes et prototypes pour des applications web et mobiles.', champs:['cv','message','portfolio'] },
      { id:8,  titre:'Stagiaire Analyste Crédit',       entreprise:'Banque Atlantique BF',  secteur:'finance',       contrat:'stage',      lieu:'Ouagadougou, Av. Kwame Nkrumah', remun:'200 000 FCFA/mois', date:'Il y a 2 semaines', teletravail:false, color:'#0EA5E9', desc:'Analysez les dossiers de crédit des PME.', champs:['cv','lm','message'] },
      { id:9,  titre:'Conseiller(ère) Clientèle Week-end',entreprise:'Banque Atlantique BF',secteur:'finance',       contrat:'job',        lieu:'Ouagadougou, Av. Kwame Nkrumah', remun:'1 500 FCFA/h',      date:'Il y a 2 semaines', teletravail:false, color:'#0EA5E9', desc:'Accueillez les clients en agence le samedi.', champs:['cv','message','disponibilite'] },
      { id:10, titre:'Tuteur / Tutrice Informatique',   entreprise:'EduBurkina',            secteur:'education',     contrat:'freelance',  lieu:'Ouagadougou (et télétravail)',    remun:'3 000 FCFA/h',      date:'Il y a 2 semaines', teletravail:true,  color:'#8B5CF6', desc:'Dispensez des cours particuliers en informatique.', champs:['message','disponibilite'] },
      { id:11, titre:'Coordinateur(trice) Pédagogique', entreprise:'EduBurkina',            secteur:'education',     contrat:'alternance', lieu:'Ouagadougou, Secteur 9',          remun:'180 000 FCFA/mois', date:'Il y a 3 semaines', teletravail:true,  color:'#8B5CF6', desc:'Assistez l\'équipe pédagogique dans la conception de formations.', champs:['cv','lm','message'] },
      { id:12, titre:'Stagiaire Génie Électrique',      entreprise:'SONABEL',               secteur:'industrie',     contrat:'stage',      lieu:'Ouagadougou, Direction Générale', remun:'150 000 FCFA/mois', date:'Il y a 3 semaines', teletravail:false, color:'#EF4444', desc:'Participez aux interventions terrain et à la maintenance des équipements.', champs:['cv','lm','message'] },
      { id:13, titre:'Développeur(se) Web Junior',      entreprise:'AgriTech Burkina',      secteur:'tech',          contrat:'stage',      lieu:'Koudougou',                       remun:'130 000 FCFA/mois', date:'Il y a 4 semaines', teletravail:true,  color:'#84CC16', desc:'Contribuez au développement de notre plateforme agricole.', champs:['cv','message','portfolio'] },
      { id:14, titre:'Agent de Terrain / Enquêteur(trice)',entreprise:'AgriTech Burkina',   secteur:'industrie',     contrat:'job',        lieu:'Koudougou et environs',           remun:'2 500 FCFA/h',      date:'Il y a 4 semaines', teletravail:false, color:'#84CC16', desc:'Collectez des données agricoles sur le terrain.', champs:['message','disponibilite'] },
      { id:15, titre:'Stagiaire Monteur(se) Vidéo',     entreprise:'Media Faso',            secteur:'communication', contrat:'stage',      lieu:'Ouagadougou, Secteur 4',          remun:'100 000 FCFA/mois', date:'Il y a 1 mois',     teletravail:false, color:'#06B6D4', desc:'Montez des contenus vidéo pour nos clients.', champs:['cv','message','portfolio'] },
    ];
  },
};
