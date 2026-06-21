/* ========================================
   STUDENTJOBS — JS GLOBAL
   Toast, Dropdown, Helpers IHM
   ======================================== */

// ---- Toast notification ----
function showToast(message, type = 'success', duration = 3500) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${icons[type]} toast-icon"></i><p>${message}</p>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ---- Dropdown toggle ----
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-dropdown]');
  if (trigger) {
    const targetId = trigger.dataset.dropdown;
    const dropdown = document.getElementById(targetId) || trigger.closest('.dropdown');
    if (dropdown) dropdown.classList.toggle('open');
    e.stopPropagation();
    return;
  }
  document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
});

// ---- Fermer modales au clic overlay ----
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

// ---- Validation email ----
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ---- Afficher/masquer erreur champ ----
function showError(input, message) {
  input.classList.add('error');
  let errEl = input.parentElement.querySelector('.field-error');
  if (!errEl) {
    errEl = document.createElement('span');
    errEl.className = 'field-error';
    errEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> <span></span>`;
    input.parentElement.appendChild(errEl);
  }
  errEl.querySelector('span').textContent = message;
  errEl.classList.add('visible');
}
function clearError(input) {
  input.classList.remove('error');
  const errEl = input.parentElement.querySelector('.field-error');
  if (errEl) errEl.classList.remove('visible');
}

// ---- Force mot de passe ----
function passwordStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score; // 0-4
}

/* ══════════════════════════════════════════════════════════
   GUARDS DE NAVIGATION
   Empêche un étudiant d'accéder aux pages entreprise et v.v.
══════════════════════════════════════════════════════════ */
(function guardNavigation() {
  const page = window.location.pathname.split('/').pop() || '';

  const pagesEtudiant   = [
    'etudiant-dashboard.html', 'etudiant-profil.html',
    'marketplace.html'
  ];
  const pagesEntreprise = [
    'entreprise-dashboard.html', 'entreprise-profil.html', 'entreprise-offre.html'
  ];
  // notifications.html est accessible aux deux types : on vérifie juste la session
  const pagesCommunes   = ['notifications.html'];
  const pagesProtegees  = [...pagesEtudiant, ...pagesEntreprise, ...pagesCommunes];

  if (!pagesProtegees.includes(page)) return;

  let session = null;
  try { session = JSON.parse(localStorage.getItem('sj_session')); } catch {}

  // Pas de session ou pas de token → retour à l'accueil
  if (!session || !localStorage.getItem('sj_token')) {
    window.location.href = 'auth.html'; return;
  }

  // Mauvais type de compte → rediriger vers SA page
  if (pagesEtudiant.includes(page)   && session.type !== 'etudiant')   {
    window.location.href = 'entreprise-dashboard.html'; return;
  }
  if (pagesEntreprise.includes(page) && session.type !== 'entreprise') {
    window.location.href = 'etudiant-dashboard.html'; return;
  }
  // pagesCommunes : pas de restriction de type, la session suffit
})();

/* ── Déconnexion accessible depuis n'importe quel onclick="logout()" ── */
function logout() {
  SJ.logout();
}
