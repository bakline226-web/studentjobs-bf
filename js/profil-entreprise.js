/* ========================================================
   STUDENTJOBS — PROFIL ENTREPRISE (appels API réels)
   ======================================================== */

/* ── Accordéon ─────────────────────────────────────────── */
function toggleAccordion(btn) {
  const body   = btn.nextElementSibling;
  const isOpen = btn.classList.contains('open');
  btn.classList.toggle('open', !isOpen);
  body.classList.toggle('open', !isOpen);
  btn.querySelector('.toggle-icon').className =
    'fa-solid ' + (isOpen ? 'fa-chevron-down' : 'fa-chevron-up') + ' toggle-icon';
}

/* ── Compteur textarea ─────────────────────────────────── */
function updateCounter(textarea, counterId) {
  const el = document.getElementById(counterId);
  if (el) el.textContent = textarea.value.length;
}

function previewLogo(input) {
  if (!input.files?.[0]) return;
  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('logo-preview');
    if (preview) preview.innerHTML = `<img src="${e.target.result}" alt="Logo" />`;
    sessionStorage.setItem('sj_logo_tmp', e.target.result);
  };
  reader.readAsDataURL(input.files[0]);
}

// Justificatif d'entreprise (Kbis…)
function handleJustifUpload(input) {
  if (!input.files?.[0]) return;
  const file = input.files[0];
  if (file.type !== 'application/pdf') {
    showToast('Seul le format PDF est accepté.', 'error');
    input.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast('Fichier trop lourd (max 10MB).', 'error');
    input.value = '';
    return;
  }
  sessionStorage.setItem('sj_justif_tmp_nom', file.name);
  const info = document.getElementById('justif-filename');
  if (info) {
    info.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier sélectionné : <strong>${file.name}</strong> — prêt à être enregistré`;
  }
  showToast(`Justificatif « ${file.name} » prêt à être sauvegardé.`, 'success');
}

// Avantages (badges cliquables)
document.querySelectorAll('.avantage-badge').forEach(badge => {
  badge.addEventListener('click', () => badge.classList.toggle('selected'));
});

function getAvantages() {
  return [...document.querySelectorAll('.avantage-badge.selected')].map(b => b.textContent.trim());
}

/* ══════════════════════════════════════════════════════════
   SAUVEGARDE → API
══════════════════════════════════════════════════════════ */
async function saveProfile() {
  const session = SJ.getSession();
  if (!session || session.type !== 'entreprise') {
    showToast('Vous devez être connecté en tant qu\'entreprise.', 'error'); return;
  }

  // ── Validations AVANT de désactiver le bouton ──
  const description = document.getElementById('e-desc')?.value.trim() || '';
  if (description.length > 500) {
    showToast('La description ne peut pas dépasser 500 caractères.', 'error'); return;
  }

  const btn = document.querySelector('.btn-save-profil');
  if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }

  const payload = {
    raison_sociale  : document.getElementById('e-nom')?.value.trim()      || '',
    secteur_activite: document.getElementById('e-secteur')?.value         || '',
    taille          : document.getElementById('e-taille')?.value          || '',
    annee_creation  : document.getElementById('e-creation')?.value.trim() || null,
    site_web        : document.getElementById('e-site')?.value.trim()     || '',
    adresse         : document.getElementById('e-adresse')?.value.trim()  || '',
    ville           : document.getElementById('e-ville')?.value.trim()    || '',
    code_postal     : document.getElementById('e-cp')?.value.trim()       || '',
    pays            : document.getElementById('e-pays')?.value            || 'Burkina Faso',
    email_rh        : document.getElementById('e-email-rh')?.value.trim() || '',
    telephone       : document.getElementById('e-tel')?.value.trim()      || '',
    description     : description,
    valeurs         : document.getElementById('e-valeurs')?.value.trim()  || '',
    rccm            : document.getElementById('e-rccm')?.value.trim()     || '',
    rh_nom          : document.getElementById('e-rh-nom')?.value.trim()   || '',
    rh_poste        : document.getElementById('e-rh-poste')?.value.trim() || '',
    rh_email        : document.getElementById('e-rh-email')?.value.trim() || '',
    rh_telephone    : document.getElementById('e-rh-tel')?.value.trim()   || '',
    avantages       : getAvantages(),
  };

  // Justificatif : si un fichier temporaire est en attente
  const justifNom = sessionStorage.getItem('sj_justif_tmp_nom');
  if (justifNom) {
    payload.justif_url = '/uploads/' + justifNom; // chemin symbolique
  }

  try {
    await SJ.saveProfil(payload);
    SJ.setSession({ ...session, nom: payload.raison_sociale || session.nom });
    showToast('Profil entreprise enregistré ✓', 'success');
    sessionStorage.removeItem('sj_justif_tmp_nom');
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
  if (!session || session.type !== 'entreprise') return;

  try {
    const profil = await SJ.getProfil();
    const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };

    set('e-nom',       profil.raison_sociale);
    set('e-secteur',   profil.secteur_activite);
    set('e-taille',    profil.taille);
    set('e-creation',  profil.annee_creation);
    set('e-site',      profil.site_web);
    set('e-adresse',   profil.adresse);
    set('e-ville',     profil.ville);
    set('e-cp',        profil.code_postal);
    set('e-pays',      profil.pays);
    set('e-email-rh',  profil.email_rh);
    set('e-tel',       profil.telephone);
    set('e-desc',      profil.description);
    set('e-valeurs',   profil.valeurs);
    set('e-rccm',      profil.rccm);
    set('e-rh-nom',    profil.rh_nom);
    set('e-rh-poste',  profil.rh_poste);
    set('e-rh-email',  profil.rh_email);
    set('e-rh-tel',    profil.rh_telephone);

    // Compteur description
    const descEl = document.getElementById('e-desc');
    const descCount = document.getElementById('e-desc-count');
    if (descEl && descCount) descCount.textContent = descEl.value.length;

    // Avantages (toujours synchronisé avec le serveur, y compris liste vide)
    const avantagesServeur = Array.isArray(profil.avantages) ? profil.avantages : [];
    document.querySelectorAll('.avantage-badge').forEach(badge => {
      badge.classList.toggle('selected', avantagesServeur.includes(badge.textContent.trim()));
    });

    // Logo
    const tmpLogo = sessionStorage.getItem('sj_logo_tmp');
    if (tmpLogo || profil.logo_url) {
      const preview = document.getElementById('logo-preview');
      if (preview) preview.innerHTML = `<img src="${tmpLogo || profil.logo_url}" alt="Logo" />`;
    }

    // Justificatif d'entreprise : fichier déjà enregistré ou en attente d'envoi
    const justifInfo = document.getElementById('justif-filename');
    if (justifInfo) {
      const justifTmpNom = sessionStorage.getItem('sj_justif_tmp_nom');
      if (justifTmpNom) {
        justifInfo.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier sélectionné : <strong>${justifTmpNom}</strong> — prêt à être enregistré`;
      } else if (profil.justif_url) {
        const nomFichier = profil.justif_url.split('/').pop();
        justifInfo.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i> Fichier enregistré : <strong>${nomFichier}</strong>`;
      } else {
        justifInfo.textContent = 'PDF — max 10MB';
      }
    }

    // Avatar navbar
    const avatar = document.querySelector('.navbar-right .avatar');
    if (avatar) {
      const nom = profil.raison_sociale || session.nom || '';
      avatar.textContent = nom.slice(0,2).toUpperCase() || SJ.initiales(session.prenom, session.nom);
    }

    // Barre de complétion : utilise pct_completion calculé par le serveur,
    // exactement comme le tableau de bord entreprise, pour que les deux
    // pages affichent toujours la même valeur.
    const pct = Number(profil.pct_completion) || 0;
    const pctEl = document.getElementById('completion-pct');
    const barEl = document.getElementById('completion-bar');
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) {
      barEl.style.width = pct + '%';
      barEl.className   = 'progress-bar ' + (pct >= 80 ? 'green' : pct >= 40 ? 'orange' : 'red');
    }

  } catch (err) {
    if (err.status === 401) { SJ.clearSession(); window.location.href = 'auth.html'; }
    else console.error('Erreur chargement profil:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const session = SJ.getSession();
  if (!session || session.type !== 'entreprise') {
    window.location.href = 'auth.html'; return;
  }
  loadProfile();
});
