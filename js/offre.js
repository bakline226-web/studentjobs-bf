/* ========================================
   STUDENTJOBS — JS OFFRE ENTREPRISE
   ======================================== */

let currentStep = 1;

// ---- Navigation wizard ----
function goStep(step) {
  if (step > currentStep && !validateStep(currentStep)) return;

  document.getElementById(`step-${currentStep}`).classList.remove('active');
  document.getElementById(`ws-${currentStep}`).classList.remove('active');
  if (step > currentStep) document.getElementById(`ws-${currentStep}`).classList.add('done');

  currentStep = step;
  document.getElementById(`step-${currentStep}`).classList.add('active');
  document.getElementById(`ws-${currentStep}`).classList.add('active');

  // Mettre à jour les lignes
  document.querySelectorAll('.wizard-line').forEach((line, i) => {
    line.classList.toggle('done', currentStep > i + 1);
  });

  if (step === 3) updatePreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---- Validation par étape ----
function validateStep(step) {
  if (step === 1) {
    const titre = document.getElementById('o-titre');
    const duree = document.getElementById('o-duree');
    const postes = document.getElementById('o-postes');
    let ok = true;
    clearError(titre); clearError(duree);
    if (!titre.value.trim()) { showError(titre, 'Le titre est obligatoire.'); ok = false; }
    if (!duree.value) { showError(duree, 'Sélectionnez une durée.'); ok = false; }
    if (!postes.value || postes.value < 1) { showError(postes, 'Minimum 1 poste.'); ok = false; }
    return ok;
  }
  if (step === 2) {
    const desc = document.getElementById('o-desc');
    const lieu = document.getElementById('o-lieu');
    let ok = true;
    clearError(desc); clearError(lieu);
    if (desc.value.trim().length < 100) { showError(desc, 'Minimum 100 caractères.'); ok = false; }
    if (!lieu.value.trim()) { showError(lieu, 'La localisation est requise.'); ok = false; }
    return ok;
  }
  return true;
}

// ---- Sélection type contrat ----
function selectContract(card) {
  document.querySelectorAll('.contract-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  document.getElementById('o-contrat').value = card.dataset.value;
}

// ---- Missions ----
function addMission() {
  const list = document.getElementById('missions-list');
  const row = document.createElement('div');
  row.className = 'mission-row';
  row.innerHTML = `
    <input type="text" class="form-control" placeholder="Décrivez une mission…" />
    <button class="btn-icon-del" onclick="this.closest('.mission-row').remove()"><i class="fa-solid fa-trash"></i></button>`;
  list.appendChild(row);
  row.querySelector('input').focus();
}

// ---- Tags compétences requises ----
function addReqSkill() {
  const input = document.getElementById('req-skill-input');
  const val = input.value.trim();
  if (!val) return;
  const container = document.getElementById('req-skills-tags');
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.innerHTML = `${val} <button onclick="this.parentElement.remove()">×</button>`;
  container.appendChild(tag);
  input.value = '';
}

// ---- Compteur description ----
document.getElementById('o-desc').addEventListener('input', function () {
  const len = this.value.trim().length;
  const counter = document.getElementById('o-desc-count');
  if (len < 100) {
    counter.textContent = `${len} / 100 min`;
    counter.style.color = 'var(--error)';
  } else {
    counter.textContent = `${len} caractères ✓`;
    counter.style.color = 'var(--secondary)';
  }
});

// ---- Toggle "Selon profil" ----
document.getElementById('o-selon-profil').addEventListener('change', function () {
  document.getElementById('o-remun').disabled = this.checked;
  document.getElementById('o-remun').placeholder = this.checked ? 'Selon profil' : '12';
});

// ---- Toggle publication ----
document.getElementById('o-publish-now').addEventListener('change', function () {
  const label = document.getElementById('publish-label');
  const note = document.getElementById('draft-note');
  if (this.checked) {
    label.textContent = 'Publier immédiatement';
    note.style.display = 'none';
  } else {
    label.textContent = 'Sauvegarder comme brouillon';
    note.style.display = 'block';
  }
});

// ---- Aperçu offre (étape 3) ----
function updatePreview() {
  const titre = document.getElementById('o-titre').value || 'Titre du poste';
  const contrat = document.getElementById('o-contrat').value;
  const lieu = document.getElementById('o-lieu').value || 'Lieu non précisé';
  const remun = document.getElementById('o-remun').value;
  const devise = document.getElementById('o-devise').value;
  const freq = document.getElementById('o-freq').value;
  const duree = document.getElementById('o-duree').value || '—';
  const selonProfil = document.getElementById('o-selon-profil').checked;

  const contratLabels = { job: 'Job étudiant', stage: 'Stage', alternance: 'Alternance', freelance: 'Freelance' };
  document.getElementById('preview-titre').textContent = titre;
  document.getElementById('preview-contrat').textContent = contratLabels[contrat] || 'Job étudiant';
  document.getElementById('preview-lieu').textContent = lieu;
  document.getElementById('preview-remun').textContent = selonProfil ? 'Selon profil' : (remun ? `${remun} ${devise} ${freq}` : '—');
  document.getElementById('preview-duree').textContent = duree;
}

// ---- Construction du payload à partir des 3 étapes ----
function buildOfferPayload() {
  const missions = [...document.querySelectorAll('#missions-list .mission-row input')]
    .map(i => i.value.trim()).filter(Boolean);
  const competences = [...document.querySelectorAll('#req-skills-tags .tag')]
    .map(t => t.textContent.replace('×', '').trim()).filter(Boolean);
  const horCbs = document.querySelectorAll('#step-2 .checkbox-grid .checkbox-label input');
  const selonProfil = document.getElementById('o-selon-profil').checked;

  const niveauMap = {
    'BTS / BUT'        : ['bts', 'but'],
    'Licence (L1-L3)'  : ['l1', 'l2', 'l3'],
    'Master (M1-M2)'   : ['m1', 'm2'],
    'Doctorat'         : ['doctorat'],
  };
  const niveaux_requis = [...document.getElementById('o-niveau-req').selectedOptions]
    .flatMap(o => niveauMap[o.textContent.trim()] || []);

  const freqMap   = { '/ heure': 'horaire', '/ mois': 'mensuel', 'Forfait': 'forfait' };
  const deviseMap = { 'FCFA': 'XOF', '€': 'EUR', '$': 'USD' };

  return {
    titre           : document.getElementById('o-titre').value.trim(),
    type_contrat    : document.getElementById('o-contrat').value,
    duree           : document.getElementById('o-duree').value || null,
    date_debut      : document.getElementById('o-debut').value || null,
    nb_postes       : parseInt(document.getElementById('o-postes').value, 10) || 1,
    description     : document.getElementById('o-desc').value.trim(),
    missions,
    competences,
    remuneration    : selonProfil ? null : (document.getElementById('o-remun').value || null),
    devise          : deviseMap[document.getElementById('o-devise').value] || 'XOF',
    frequence_remun : freqMap[document.getElementById('o-freq').value] || null,
    selon_profil    : selonProfil ? 1 : 0,
    localisation    : document.getElementById('o-lieu').value.trim(),
    teletravail     : document.getElementById('o-teletravail').checked ? 1 : 0,
    horaire_matin   : horCbs[0]?.checked ? 1 : 0,
    horaire_apm     : horCbs[1]?.checked ? 1 : 0,
    horaire_soir    : horCbs[2]?.checked ? 1 : 0,
    horaire_weekend : horCbs[3]?.checked ? 1 : 0,
    niveaux_requis,
    date_limite     : document.getElementById('o-deadline').value || null,
    est_publiee     : document.getElementById('o-publish-now').checked ? 1 : 0,
  };
}

// ---- Publication ----
async function publishOffer() {
  if (!validateStep(1) || !validateStep(2)) {
    showToast('Merci de compléter les champs obligatoires des étapes précédentes.', 'error');
    return;
  }

  const session = SJ.getSession();
  if (!session || session.type !== 'entreprise') {
    showToast('Vous devez être connecté en tant qu\'entreprise.', 'error');
    return;
  }

  const btn = document.querySelector('#step-3 .btn-primary.btn-lg');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publication…'; }

  try {
    await SJ.creerOffre(buildOfferPayload());
    document.getElementById('success-modal').classList.add('open');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la publication de l\'offre.', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Publier l\'offre'; }
  }
}

// ---- Garde de session + avatar navbar ----
document.addEventListener('DOMContentLoaded', () => {
  const session = SJ.getSession();
  if (!session || session.type !== 'entreprise') {
    window.location.href = 'auth.html'; return;
  }
  const avatar = document.getElementById('offre-nav-avatar');
  if (avatar) avatar.textContent = (session.nom || '??').slice(0, 2).toUpperCase();
});
