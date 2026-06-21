/* ========================================================
   STUDENTJOBS — AUTH  (appels API réels)
   ======================================================== */

let currentType = '';

/* ── Sélection du type ──────────────────────────────────── */
function chooseType(type) {
  currentType = type;
  document.querySelectorAll('.account-type-card').forEach(c => c.classList.remove('selected'));
  document.getElementById('card-' + type).classList.add('selected');
  document.getElementById('auth-tabs-wrap').style.display = 'block';
  document.getElementById('type-label').textContent = type === 'etudiant' ? 'Étudiant(e)' : 'Entreprise';
  showRegisterForm(type);
}

function resetType() {
  currentType = '';
  document.getElementById('auth-tabs-wrap').style.display = 'none';
  document.querySelectorAll('.account-type-card').forEach(c => c.classList.remove('selected'));
  switchTab('login');
}

/* ── Onglets ─────────────────────────────────────────────── */
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById('tab-' + tab).classList.add('active');
  if (tab === 'register') showRegisterForm(currentType);
}
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function showRegisterForm(type) {
  document.getElementById('form-register-etudiant').style.display   = type === 'etudiant'   ? 'block' : 'none';
  document.getElementById('form-register-entreprise').style.display = type === 'entreprise' ? 'block' : 'none';
}

/* ── Mot de passe ─────────────────────────────────────────── */
function togglePwd(id, btn) {
  const input = document.getElementById(id);
  const isText = input.type === 'text';
  input.type = isText ? 'password' : 'text';
  btn.querySelector('i').className = isText ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
}

function updatePwdStrength(pwd, prefix) {
  const bar   = document.getElementById(prefix + '-pwd-bar');
  const label = document.getElementById(prefix + '-pwd-label');
  if (!bar) return;
  const score = passwordStrength(pwd);
  const cfgs  = [
    { w:'0%',   bg:'',                 txt:'' },
    { w:'25%',  bg:'var(--error)',     txt:'Très faible' },
    { w:'50%',  bg:'var(--accent)',    txt:'Faible' },
    { w:'75%',  bg:'#FBBF24',          txt:'Moyen' },
    { w:'100%', bg:'var(--secondary)', txt:'Fort' },
  ];
  bar.style.width = cfgs[score].w;
  bar.style.background = cfgs[score].bg;
  label.textContent = cfgs[score].txt;
}

function setBtnLoading(btn, loading, label) {
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<i class="fa-solid fa-spinner fa-spin"></i> Chargement…'
    : label;
}

/* ══════════════════════════════════════════════════════════
   CONNEXION
══════════════════════════════════════════════════════════ */
document.getElementById('form-login').addEventListener('submit', async e => {
  e.preventDefault();
  const emailEl = document.getElementById('login-email');
  const pwdEl   = document.getElementById('login-pwd');
  const btn     = e.target.querySelector('button[type=submit]');
  clearError(emailEl); clearError(pwdEl);

  if (!currentType) { showToast('Veuillez choisir votre type de compte.', 'error'); return; }
  if (!isValidEmail(emailEl.value)) { showError(emailEl, 'Email invalide.'); return; }
  if (pwdEl.value.length < 6) { showError(pwdEl, 'Mot de passe requis.'); return; }

  setBtnLoading(btn, true, 'Se connecter');
  try {
    const data = await SJ.login(emailEl.value.trim(), pwdEl.value, currentType);
    showToast('Connexion réussie ! 🎉', 'success');
    setTimeout(() => {
      window.location.href = currentType === 'etudiant'
        ? 'etudiant-dashboard.html'
        : 'entreprise-dashboard.html';
    }, 1000);
  } catch (err) {
    showToast(err.message || 'Erreur de connexion.', 'error');
    if (err.status === 401) showError(pwdEl, 'Email ou mot de passe incorrect.');
  } finally {
    setBtnLoading(btn, false, 'Se connecter');
  }
});

/* ══════════════════════════════════════════════════════════
   INSCRIPTION ÉTUDIANT
══════════════════════════════════════════════════════════ */
document.getElementById('form-register-etudiant').addEventListener('submit', async e => {
  e.preventDefault();
  const prenom = document.getElementById('e-prenom');
  const nom    = document.getElementById('e-nom');
  const email  = document.getElementById('e-email');
  const pwd    = document.getElementById('e-pwd');
  const pwd2   = document.getElementById('e-pwd2');
  const cgu    = document.getElementById('e-cgu');
  const btn    = e.target.querySelector('button[type=submit]');
  [prenom, nom, email, pwd, pwd2].forEach(clearError);

  let ok = true;
  if (!prenom.value.trim())       { showError(prenom, 'Requis.'); ok = false; }
  if (!nom.value.trim())          { showError(nom, 'Requis.'); ok = false; }
  if (!isValidEmail(email.value)) { showError(email, 'Email invalide.'); ok = false; }
  if (pwd.value.length < 8)       { showError(pwd, 'Minimum 8 caractères.'); ok = false; }
  if (pwd.value !== pwd2.value)   { showError(pwd2, 'Les mots de passe ne correspondent pas.'); ok = false; }
  if (!cgu.checked)               { showToast('Veuillez accepter les CGU.', 'error'); ok = false; }
  if (!ok) return;

  setBtnLoading(btn, true, 'Création du compte…');
  try {
    await SJ.register({
      prenom      : prenom.value.trim(),
      nom         : nom.value.trim(),
      email       : email.value.trim().toLowerCase(),
      mot_de_passe: pwd.value,
      type_compte : 'etudiant',
    });
    showToast('Compte créé ! Complétez votre profil.', 'success');
    setTimeout(() => { window.location.href = 'etudiant-profil.html'; }, 1200);
  } catch (err) {
    if (err.status === 409) showError(email, 'Un compte existe déjà avec cet email.');
    else showToast(err.message || 'Erreur lors de l\'inscription.', 'error');
  } finally {
    setBtnLoading(btn, false, 'Créer mon compte étudiant');
  }
});

/* ══════════════════════════════════════════════════════════
   INSCRIPTION ENTREPRISE
══════════════════════════════════════════════════════════ */
document.getElementById('form-register-entreprise').addEventListener('submit', async e => {
  e.preventDefault();
  const nomEnt  = document.getElementById('ent-nom');
  const secteur = document.getElementById('ent-secteur');
  const email   = document.getElementById('ent-email');
  const contact = document.getElementById('ent-contact');
  const pwd     = document.getElementById('ent-pwd');
  const pwd2    = document.getElementById('ent-pwd2');
  const cgu     = document.getElementById('ent-cgu');
  const btn     = e.target.querySelector('button[type=submit]');
  [nomEnt, email, contact, pwd, pwd2].forEach(clearError);

  let ok = true;
  if (!nomEnt.value.trim())       { showError(nomEnt, 'Requis.'); ok = false; }
  if (!secteur.value)             { showToast('Veuillez choisir un secteur.', 'error'); ok = false; }
  if (!isValidEmail(email.value)) { showError(email, 'Email invalide.'); ok = false; }
  if (!contact.value.trim())      { showError(contact, 'Requis.'); ok = false; }
  if (pwd.value.length < 8)       { showError(pwd, 'Minimum 8 caractères.'); ok = false; }
  if (pwd.value !== pwd2.value)   { showError(pwd2, 'Les mots de passe ne correspondent pas.'); ok = false; }
  if (!cgu.checked)               { showToast('Veuillez accepter les CGU.', 'error'); ok = false; }
  if (!ok) return;

  const parts  = contact.value.trim().split(' ');
  const prenomC = parts[0] || nomEnt.value.trim();
  const nomC    = parts.slice(1).join(' ') || '';

  setBtnLoading(btn, true, 'Création du compte…');
  try {
    // On envoie la vraie raison sociale dans le champ nom
    // register.php crée profils_entreprises avec raison_sociale = prenom + ' ' + nom
    // Donc on envoie nom = nomEnt et prenom = '' pour obtenir raison_sociale = nomEnt
    await SJ.register({
      prenom      : prenomC,
      nom         : nomEnt.value.trim(),
      email       : email.value.trim().toLowerCase(),
      mot_de_passe: pwd.value,
      type_compte : 'entreprise',
    });
    // Corriger immédiatement la raison_sociale et renseigner les champs de base
    await SJ.saveProfil({
      raison_sociale  : nomEnt.value.trim(),
      secteur_activite: secteur.value,
      rh_nom          : contact.value.trim(),
      email_rh        : email.value.trim().toLowerCase(),
      telephone       : '',
    });
    showToast('Compte entreprise créé ! Complétez votre profil.', 'success');
    setTimeout(() => { window.location.href = 'entreprise-profil.html'; }, 1200);
  } catch (err) {
    if (err.status === 409) showError(email, 'Un compte existe déjà avec cet email.');
    else showToast(err.message || 'Erreur lors de l\'inscription.', 'error');
  } finally {
    setBtnLoading(btn, false, 'Créer mon compte entreprise');
  }
});
