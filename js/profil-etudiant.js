/* ========================================================
   STUDENTJOBS — PROFIL ÉTUDIANT (appels API réels)
   ======================================================== */

/* ── Accordéon ──────────────────────────────────────────── */
function toggleAccordion(btn) {
  const body = btn.nextElementSibling;
  const isOpen = btn.classList.contains('open');
  btn.classList.toggle('open', !isOpen);
  body.classList.toggle('open', !isOpen);
  btn.querySelector('.toggle-icon').className =
    'fa-solid ' + (isOpen ? 'fa-chevron-down' : 'fa-chevron-up') + ' toggle-icon';
}

/* ── Photo de profil ─────────────────────────────────────── */
function previewPhoto(input) {
  if (!input.files?.[0]) return;
  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('photo-preview');
    if (preview) preview.innerHTML = `<img src="${e.target.result}" alt="Photo" />`;
    // En production : upload vers le serveur et récupérer photo_url
    // Pour l'instant on stocke en sessionStorage juste pour l'affichage temporaire
    sessionStorage.setItem('sj_photo_tmp', e.target.result);
  };
  reader.readAsDataURL(input.files[0]);
}

/* ── CV ──────────────────────────────────────────────────── */
function handleCvUpload(input) {
  if (!input.files?.[0]) return;
  const file = input.files[0];
  if (file.type !== 'application/pdf') { showToast('Seuls les PDF sont acceptés.', 'error'); return; }
  if (file.size > 5 * 1024 * 1024)    { showToast('Fichier trop lourd (max 5MB).', 'error'); return; }

  // Lire en base64 pour stockage temporaire et envoi futur vers le serveur
  const reader = new FileReader();
  reader.onload = e => {
    sessionStorage.setItem('sj_cv_tmp_nom', file.name);
    sessionStorage.setItem('sj_cv_tmp_b64', e.target.result);
    renderCvItem(file.name);
    showToast(`CV « ${file.name} » prêt à être sauvegardé.`, 'success');
  };
  reader.readAsDataURL(file);
}

function renderCvItem(nom) {
  const list = document.getElementById('cv-list');
  if (!list) return;
  const existing = list.querySelector(`[data-cv="${nom}"]`);
  if (existing) return;
  const item = document.createElement('div');
  item.className = 'doc-item';
  item.dataset.cv = nom;
  item.innerHTML = `
    <i class="fa-solid fa-file-pdf" style="color:var(--error)"></i>
    <div><strong>${nom}</strong><span>Prêt à l'envoi</span></div>
    <button class="btn btn-sm" style="background:none;color:var(--text-muted);border:1.5px solid var(--border);border-radius:6px;cursor:pointer;padding:5px 10px"
      onclick="this.closest('.doc-item').remove();sessionStorage.removeItem('sj_cv_tmp_nom');sessionStorage.removeItem('sj_cv_tmp_b64')">
      <i class="fa-solid fa-trash"></i>
    </button>`;
  list.appendChild(item);
}

/* ── Carte étudiant ──────────────────────────────────────── */
function handleCarteUpload(input) {
  if (!input.files?.[0]) return;
  const file = input.files[0];
  const typesAcceptes = ['application/pdf', 'image/jpeg', 'image/png'];
  if (!typesAcceptes.includes(file.type)) {
    showToast('Formats acceptés : JPG, PNG ou PDF.', 'error');
    input.value = '';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Fichier trop lourd (max 5MB).', 'error');
    input.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    sessionStorage.setItem('sj_carte_tmp_nom', file.name);
    sessionStorage.setItem('sj_carte_tmp_b64', e.target.result);
    const info = document.getElementById('carte-filename');
    if (info) {
      info.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier sélectionné : <strong>${file.name}</strong> — prêt à être enregistré`;
    }
    showToast(`Carte étudiant « ${file.name} » prête à être sauvegardée.`, 'success');
  };
  reader.readAsDataURL(file);
}

/* ── Tags compétences ────────────────────────────────────── */
function addSkill() {
  const input = document.getElementById('skill-input');
  const val = input.value.trim();
  if (!val) return;
  addSkillTag(val);
  input.value = '';
}
function addSkillTag(val) {
  const container = document.getElementById('skills-tags');
  if ([...container.querySelectorAll('.tag')].some(t => t.dataset.value === val)) return;
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.dataset.value = val;
  tag.innerHTML = `${val} <button onclick="this.parentElement.remove()">×</button>`;
  container.appendChild(tag);
}
document.getElementById('skill-input')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); addSkill(); }
});

/* ── Langues ─────────────────────────────────────────────── */
function addLanguage(langue, niveau) {
  const list = document.getElementById('languages-list');
  const row = document.createElement('div');
  row.className = 'lang-row';
  const niveaux = ['debutant','intermediaire','courant','natif'];
  const labels  = ['Débutant','Intermédiaire','Courant','Natif'];
  row.innerHTML = `
    <input type="text" class="form-control" placeholder="Langue" style="flex:1" value="${langue||''}" />
    <select class="form-control" style="flex:1">
      ${niveaux.map((n,i) => `<option value="${n}"${n===(niveau||'intermediaire')?' selected':''}>${labels[i]}</option>`).join('')}
    </select>
    <button class="btn btn-sm" style="background:none;color:var(--error);border:1.5px solid var(--error);border-radius:6px;cursor:pointer;padding:5px 10px"
      onclick="this.closest('.lang-row').remove()">
      <i class="fa-solid fa-trash"></i>
    </button>`;
  list.appendChild(row);
}

/* ── Compteur textarea ───────────────────────────────────── */
function updateCounter(textarea, counterId) {
  const el = document.getElementById(counterId);
  if (el) el.textContent = textarea.value.length;
}

/* ── Getters ─────────────────────────────────────────────── */
function getCompetences() {
  return [...document.querySelectorAll('#skills-tags .tag')].map(t => t.dataset.value || t.textContent.replace('×','').trim());
}
function getLangues() {
  return [...document.querySelectorAll('.lang-row')].map(row => {
    const inputs = row.querySelectorAll('input,select');
    return { langue: inputs[0]?.value || '', niveau: inputs[1]?.value || 'intermediaire' };
  }).filter(l => l.langue.trim());
}
function getDisponibilites() {
  const dispo = {};
  const cbs = document.querySelectorAll('.checkbox-grid .checkbox-label input');
  const keys = ['dispo_temps_plein','dispo_mi_temps','dispo_weekend','dispo_soirs','dispo_vacances'];
  cbs.forEach((cb, i) => { if (keys[i]) dispo[keys[i]] = cb.checked ? 1 : 0; });
  return dispo;
}

/* ══════════════════════════════════════════════════════════
   SAUVEGARDE → API
══════════════════════════════════════════════════════════ */
async function saveProfile() {
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') {
    showToast('Vous devez être connecté.', 'error'); return;
  }

  const btn = document.querySelector('.btn-save-profil');
  if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }

  const bio = document.getElementById('p-bio')?.value.trim() || '';
  if (bio.length > 200) {
    showToast('La bio ne peut pas dépasser 200 caractères.', 'error'); return;
  }

  const payload = {
    prenom         : document.getElementById('p-prenom')?.value.trim()    || '',
    nom            : document.getElementById('p-nom')?.value.trim()       || '',
    date_naissance : document.getElementById('p-dob')?.value              || null,
    telephone      : document.getElementById('p-tel')?.value.trim()       || '',
    ville          : document.getElementById('p-ville')?.value.trim()     || '',
    bio            : bio,
    ecole          : document.getElementById('p-ecole')?.value.trim()     || '',
    niveau_etudes  : document.getElementById('p-niveau')?.value.trim() || null,
    domaine_etudes : document.getElementById('p-domaine')?.value.trim()   || '',
    annee_fin      : document.getElementById('p-fin')?.value              || null,
    num_carte_etudiant: document.getElementById('p-carte')?.value.trim()  || '',
    lettre_motivation: document.getElementById('p-lm')?.value.trim()      || '',
    lien_portfolio : document.getElementById('p-portfolio')?.value.trim() || '',
    lien_linkedin  : document.getElementById('p-linkedin')?.value.trim()  || '',
    lien_github    : document.getElementById('p-github')?.value.trim()    || '',
    date_dispo_debut: document.getElementById('p-dispo-date')?.value || null,
    competences    : getCompetences(),
    langues        : getLangues(),
    ...getDisponibilites(),
  };

  // CV : si un CV temporaire est en attente
  const cvNom = sessionStorage.getItem('sj_cv_tmp_nom');
  if (cvNom) {
    // En production : uploader le fichier et récupérer l'URL
    // Pour l'instant on stocke juste le nom dans la BDD comme référence
    payload.cv_nom = cvNom;
    payload.cv_url = '/uploads/' + cvNom; // chemin symbolique
  }

  // Carte étudiant : si un fichier temporaire est en attente
  const carteNom = sessionStorage.getItem('sj_carte_tmp_nom');
  if (carteNom) {
    payload.carte_url = '/uploads/' + carteNom; // chemin symbolique
  }

  try {
    await SJ.saveProfil(payload);
    // Mettre à jour la session avec les nouveaux prénom/nom
    SJ.setSession({ ...session, prenom: payload.prenom, nom: payload.nom });
    showToast('Profil enregistré avec succès ✓', 'success');
    sessionStorage.removeItem('sj_cv_tmp_nom');
    sessionStorage.removeItem('sj_cv_tmp_b64');
    sessionStorage.removeItem('sj_carte_tmp_nom');
    sessionStorage.removeItem('sj_carte_tmp_b64');
    // Recharger le profil depuis le serveur pour refléter l'état réellement
    // enregistré (et mettre à jour la barre de complétion immédiatement,
    // sans attendre une navigation vers une autre page puis retour).
    await loadProfile();
  } catch (err) {
    showToast(err.message || 'Erreur lors de la sauvegarde.', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer le profil'; }
  }
}

/* ══════════════════════════════════════════════════════════
   CHARGEMENT → API
══════════════════════════════════════════════════════════ */
async function loadProfile() {
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') return;

  try {
    const profil = await SJ.getProfil();
    const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };

    set('p-prenom',    profil.prenom);
    set('p-nom',       profil.nom);
    set('p-dob',       profil.date_naissance?.split('T')[0] || profil.date_naissance || '');
    set('p-tel',       profil.telephone);
    set('p-ville',     profil.ville);
    set('p-bio',       profil.bio);
    set('p-ecole',     profil.ecole);
    set('p-niveau',    profil.niveau_etudes);
    set('p-domaine',   profil.domaine_etudes);
    set('p-fin',       profil.annee_fin);
    set('p-carte',     profil.num_carte_etudiant);
    set('p-lm',        profil.lettre_motivation);
    set('p-portfolio', profil.lien_portfolio);
    set('p-linkedin',  profil.lien_linkedin);
    set('p-github',    profil.lien_github);
    set('p-dispo-date',profil.date_dispo_debut?.split('T')[0] || profil.date_dispo_debut || '');

    // Compteur bio
    const bioEl = document.getElementById('p-bio');
    const bioCount = document.getElementById('bio-count');
    if (bioEl && bioCount) bioCount.textContent = bioEl.value.length;

    // Compétences (toujours synchronisé avec le serveur, y compris si la liste est vide)
    const skillsContainer = document.getElementById('skills-tags');
    if (skillsContainer && Array.isArray(profil.competences)) {
      skillsContainer.innerHTML = '';
      profil.competences.forEach(c => addSkillTag(c));
    }

    // Langues (toujours synchronisé avec le serveur, y compris si la liste est vide)
    if (Array.isArray(profil.langues)) {
      document.getElementById('languages-list').innerHTML = '';
      profil.langues.forEach(l => addLanguage(l.langue, l.niveau));
    }

    // Disponibilités
    const dispoMap = {
      dispo_temps_plein: 0, dispo_mi_temps: 1,
      dispo_weekend: 2, dispo_soirs: 3, dispo_vacances: 4
    };
    const cbs = document.querySelectorAll('.checkbox-grid .checkbox-label input');
    Object.entries(dispoMap).forEach(([key, idx]) => {
      if (cbs[idx]) cbs[idx].checked = !!profil[key];
    });

    // CV existant
    if (profil.cv_nom) {
      const list = document.getElementById('cv-list');
      if (list) {
        list.innerHTML = `
          <div class="doc-item">
            <i class="fa-solid fa-file-pdf" style="color:var(--error)"></i>
            <div><strong>${profil.cv_nom}</strong><span>CV enregistré</span></div>
          </div>`;
      }
    }

    // Photo
    const tmpPhoto = sessionStorage.getItem('sj_photo_tmp');
    if (tmpPhoto || profil.photo_url) {
      const preview = document.getElementById('photo-preview');
      if (preview) preview.innerHTML = `<img src="${tmpPhoto || profil.photo_url}" alt="Photo" />`;
    }

    // Carte étudiant : fichier déjà enregistré ou en attente d'envoi
    const carteInfo = document.getElementById('carte-filename');
    if (carteInfo) {
      const carteTmpNom = sessionStorage.getItem('sj_carte_tmp_nom');
      if (carteTmpNom) {
        carteInfo.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier sélectionné : <strong>${carteTmpNom}</strong> — prêt à être enregistré`;
      } else if (profil.carte_url) {
        const nomFichier = profil.carte_url.split('/').pop();
        carteInfo.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier enregistré : <strong>${nomFichier}</strong>`;
      } else {
        carteInfo.textContent = 'JPG, PNG, PDF — max 5MB';
      }
    }

    // Initiales navbar
    const avatar = document.querySelector('.navbar-right .avatar');
    if (avatar) avatar.textContent = SJ.initiales(profil.prenom, profil.nom);

    // Barre de complétion : utilise pct_completion calculé par le serveur,
    // exactement comme la page d'accueil (js/dashboard.js), pour que les
    // deux pages affichent toujours la même valeur.
    const pct = Number(profil.pct_completion) || 0;
    const pctEl = document.getElementById('completion-pct');
    const barEl = document.getElementById('completion-bar');
    const msgEl = document.getElementById('completion-msg');
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) {
      barEl.style.width = pct + '%';
      barEl.className   = 'progress-bar ' + (pct >= 80 ? 'green' : pct >= 40 ? 'orange' : 'red');
    }
    if (msgEl) {
      msgEl.textContent = pct >= 100
        ? '🎉 Votre profil est complet, bravo !'
        : '💡 Complétez votre profil pour augmenter vos chances de 3x !';
    }

  } catch (err) {
    if (err.status === 401) { SJ.clearSession(); window.location.href = 'auth.html'; }
    else console.error('Erreur chargement profil:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') {
    window.location.href = 'auth.html'; return;
  }
  loadProfile();
});
