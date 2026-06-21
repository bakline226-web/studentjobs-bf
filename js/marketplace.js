/* ========================================================
   STUDENTJOBS — MARKETPLACE (appels API réels)
   ======================================================== */

let OFFERS        = [];
let savedOfferIds = new Set();
let activeFilter  = 'all';
let currentOffreId = null;

/* ══════════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', async () => {
  showSkeletons();

  // Charger les offres depuis l'API (fallback sur catalogue local)
  try {
    const res = await SJ.getOffres({ par_page: 50 });
    // Mapper les données API vers le format local
    OFFERS = (res.offres || []).map(o => ({
      id          : parseInt(o.id),  // normaliser en number
      titre       : o.titre,
      entreprise  : o.raison_sociale,
      secteur     : o.secteur_activite?.toLowerCase().split('/')[0].trim() || 'autre',
      contrat     : o.type_contrat,
      lieu        : o.localisation || '',
      remun       : o.selon_profil ? 'Selon profil' : formatRemun(o.remuneration, o.devise, o.frequence_remun),
      date        : relativeDate(o.date_publication),
      teletravail : !!o.teletravail,
      color       : colorFromId(o.id),
      desc        : o.description || '',
      champs      : ['cv', 'message'], // défaut ; enrichi en ouvrant le détail
    }));
  } catch {
    // Fallback sur le catalogue local si l'API est indisponible
    OFFERS = SJ.getOffresLocales().map(o => ({ ...o, _local: true }));
    showToast('Connexion au serveur impossible. Les candidatures sont désactivées.', 'error', 5000);
  }

  // Charger les favoris de l'utilisateur connecté
  const session = SJ.getSession();
  if (session?.type === 'etudiant') {
    try {
      const savRes = await SJ.getSauvegardes();
      (savRes.offres_sauvegardees || []).forEach(o => savedOfferIds.add(o.id));
    } catch {}
  }

  filterOffers();
});

/* ── Helpers ─────────────────────────────────────────────── */
function formatRemun(val, devise, freq) {
  if (!val) return '';
  const montant = Number(val).toLocaleString('fr-FR');
  const suf = { horaire: '/h', mensuel: '/mois', forfait: ' forfait' }[freq] || '';
  return `${montant} ${devise || 'XOF'}${suf}`;
}

function relativeDate(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const j = Math.floor(diff / 86400000);
  if (j === 0) return 'Aujourd\'hui';
  if (j === 1) return 'Il y a 1 jour';
  if (j < 7)  return `Il y a ${j} jours`;
  if (j < 14) return 'Il y a 1 semaine';
  if (j < 30) return `Il y a ${Math.floor(j/7)} semaines`;
  return `Il y a ${Math.floor(j/30)} mois`;
}

const COLORS = ['#2563EB','#10B981','#8B5CF6','#F59E0B','#EF4444','#06B6D4','#84CC16','#F97316','#EC4899','#0EA5E9'];
function colorFromId(id) { return COLORS[(id - 1) % COLORS.length]; }

/* ── Squelettes ─────────────────────────────────────────── */
function showSkeletons() {
  document.getElementById('offers-grid').innerHTML = Array.from({length: 6}, () => `
    <div class="offer-card loading">
      <div class="offer-card-header">
        <div class="skeleton skel" style="width:44px;height:44px;border-radius:10px;flex-shrink:0"></div>
        <div style="flex:1;display:flex;flex-direction:column;gap:6px">
          <div class="skeleton skel" style="height:16px;width:70%"></div>
          <div class="skeleton skel" style="height:12px;width:45%"></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin:8px 0">
        <div class="skeleton skel" style="height:12px;width:60%"></div>
        <div class="skeleton skel" style="height:12px;width:40%"></div>
      </div>
      <div class="skeleton skel" style="height:32px;border-radius:8px;margin-top:4px"></div>
    </div>`).join('');
}

/* ══════════════════════════════════════════════════════════
   FILTRES
══════════════════════════════════════════════════════════ */
function filterOffers() {
  const query    = (document.getElementById('search-input')?.value  || '').toLowerCase().trim();
  const ville    = (document.getElementById('filter-ville')?.value   || '').toLowerCase().trim();
  const remunMin = parseInt(document.getElementById('remun-min')?.value || '0', 10) * 10000;

  const checkedContrats = [...document.querySelectorAll('.filter-check[data-filter="contrat"]:checked')].map(c => c.value);
  const checkedSecteurs = [...document.querySelectorAll('.filter-check[data-filter="secteur"]:checked')].map(c => c.value);

  const filtered = OFFERS.filter(o => {
    const matchQuery   = !query   || o.titre.toLowerCase().includes(query) || o.entreprise.toLowerCase().includes(query) || o.lieu.toLowerCase().includes(query);
    const matchQuick   = activeFilter === 'all' || o.contrat === activeFilter || (activeFilter === 'teletravail' && o.teletravail);
    const matchContrat = checkedContrats.length === 0 || checkedContrats.includes(o.contrat);
    const matchSecteur = checkedSecteurs.length === 0 || checkedSecteurs.includes(o.secteur);
    const matchVille   = !ville  || o.lieu.toLowerCase().includes(ville);

    let remunVal = 0;
    const m = (o.remun || '').replace(/\s/g, '').match(/(\d+)/);
    if (m) remunVal = parseInt(m[1]);
    const matchRemun = remunMin === 0 || remunVal >= remunMin;

    return matchQuery && matchQuick && matchContrat && matchSecteur && matchVille && matchRemun;
  });

  document.getElementById('results-count').textContent =
    `${filtered.length} offre${filtered.length > 1 ? 's' : ''} trouvée${filtered.length > 1 ? 's' : ''}`;

  renderOffers(filtered);
}

function setQuickFilter(btn, filter) {
  document.querySelectorAll('.qf-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  activeFilter = filter;
  filterOffers();
}

function resetFilters() {
  document.getElementById('search-input').value = '';
  document.getElementById('filter-ville').value = '';
  document.querySelectorAll('.filter-check').forEach(c => c.checked = false);
  const rangeEl = document.getElementById('remun-min');
  if (rangeEl) { rangeEl.value = 0; updateRange(); }
  document.querySelector('.qf-btn')?.click();
}

function updateRange() {
  const val = parseInt(document.getElementById('remun-min')?.value || '0');
  const el  = document.getElementById('range-min-val');
  if (el) el.textContent = val === 0 ? 'Tous' : `${(val * 10000).toLocaleString('fr-FR')} FCFA`;
  filterOffers();
}

/* ══════════════════════════════════════════════════════════
   RENDU CARTES
══════════════════════════════════════════════════════════ */
function renderOffers(offers) {
  const grid  = document.getElementById('offers-grid');
  const empty = document.getElementById('empty-state');
  const pag   = document.getElementById('pagination');

  if (!offers.length) {
    grid.innerHTML = '';
    if (empty) empty.style.display = 'block';
    if (pag)   pag.style.display   = 'none';
    return;
  }
  if (empty) empty.style.display = 'none';
  if (pag)   pag.style.display   = 'flex';

  const session = SJ.getSession();

  grid.innerHTML = offers.map(o => {
    const isSaved = savedOfferIds.has(o.id);
    return `
    <div class="offer-card" onclick="openPanel(${o.id})">
      <div class="offer-card-header">
        <div class="offer-logo" style="background:${o.color}">${o.entreprise.slice(0,2).toUpperCase()}</div>
        <div class="offer-card-header-info">
          <h3>${o.titre}</h3>
          <span class="offer-company">${o.entreprise}</span>
        </div>
        <span class="badge ${badgeClass(o.contrat)}">${contratLabel(o.contrat)}</span>
      </div>
      <div class="offer-meta">
        <span><i class="fa-solid fa-location-dot"></i> ${o.lieu}</span>
        ${o.remun ? `<span><i class="fa-solid fa-coins"></i> ${o.remun}</span>` : ''}
        ${o.teletravail ? `<span><i class="fa-solid fa-laptop-house"></i> Télétravail</span>` : ''}
      </div>
      <div class="offer-card-footer">
        <span class="offer-date"><i class="fa-regular fa-clock"></i> ${o.date}</span>
        <div class="offer-actions" onclick="event.stopPropagation()">
          ${session?.type === 'etudiant' ? `
            <button class="heart-btn${isSaved ? ' saved' : ''}" onclick="toggleSave(this,${o.id})" title="${isSaved ? 'Retirer des favoris' : 'Sauvegarder'}">
              <i class="fa-${isSaved ? 'solid' : 'regular'} fa-heart"></i>
            </button>` : ''}
          <button class="btn btn-secondary btn-sm" onclick="openPanel(${o.id})">Voir l'offre</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function badgeClass(c) {
  return { job:'badge-green', stage:'badge-blue', alternance:'badge-purple', freelance:'badge-orange' }[c] || 'badge-gray';
}
function contratLabel(c) {
  return { job:'Job étudiant', stage:'Stage', alternance:'Alternance', freelance:'Freelance' }[c] || c;
}

/* ══════════════════════════════════════════════════════════
   SAUVEGARDE (cœur)
══════════════════════════════════════════════════════════ */
async function toggleSave(btn, id) {
  id = parseInt(id);
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') {
    showToast('Connectez-vous pour sauvegarder des offres.', 'info'); return;
  }
  try {
    const res = await SJ.toggleSauvegarde(id);
    if (res.action === 'added') {
      savedOfferIds.add(id);
      btn.classList.add('saved');
      btn.innerHTML = '<i class="fa-solid fa-heart"></i>';
      showToast('Offre sauvegardée ❤️', 'success', 2000);
    } else {
      savedOfferIds.delete(id);
      btn.classList.remove('saved');
      btn.innerHTML = '<i class="fa-regular fa-heart"></i>';
      showToast('Offre retirée des favoris', 'info', 2000);
    }
  } catch (err) {
    showToast(err.message || 'Erreur.', 'error');
  }
}

/* ══════════════════════════════════════════════════════════
   PANNEAU DÉTAIL
══════════════════════════════════════════════════════════ */
async function openPanel(id) {
  id = parseInt(id);
  const panel = document.getElementById('offer-panel');
  const content = document.getElementById('panel-content');
  panel.classList.add('open');
  document.getElementById('panel-overlay').classList.add('open');

  // Afficher un squelette pendant le chargement
  content.innerHTML = `<div style="padding:1rem">
    ${Array.from({length:4}, () => `<div class="skeleton skel" style="height:18px;margin-bottom:12px;border-radius:6px"></div>`).join('')}
  </div>`;

  try {
    // Essayer de récupérer le détail via l'API
    let o = OFFERS.find(x => x.id === id);
    try {
      const detail = await SJ.getOffre(id);
      // Fusionner les données API avec le catalogue local
      o = {
        ...o,
        desc   : detail.description || o?.desc || '',
        missions: detail.missions   || [],
        competences: detail.competences || [],
        entreprise : detail.raison_sociale || o?.entreprise || '',
        color      : o?.color || colorFromId(id),
      };
    } catch {}

    if (!o) { content.innerHTML = '<p>Offre introuvable.</p>'; return; }

    currentOffreId = id;
    const session  = SJ.getSession();
    const isSaved  = savedOfferIds.has(id);

    // Vérifier si déjà candidaté
    let dejaCand = false;
    if (session?.type === 'etudiant') {
      try {
        const cands = await SJ.getCandidatures();
        dejaCand = (cands.candidatures || []).some(c => parseInt(c.offre_id) === parseInt(id));
      } catch {}
    }

    const missionsHtml = o.missions?.length
      ? `<ul style="margin:0 0 1rem 1.2rem;padding:0;font-size:0.88rem;color:var(--text-muted)">
          ${o.missions.map(m => `<li style="margin-bottom:4px">${m}</li>`).join('')}
        </ul>` : '';

    const compHtml = o.competences?.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">
          ${o.competences.map(c => `<span class="badge badge-blue">${c}</span>`).join('')}
        </div>` : '';

    content.innerHTML = `
      <h2 style="padding-right:2.5rem;margin-bottom:4px">${o.titre}</h2>
      <span class="badge ${badgeClass(o.contrat)}">${contratLabel(o.contrat)}</span>
      <div class="panel-company" style="display:flex;align-items:center;gap:12px;margin:1rem 0">
        <div class="offer-logo" style="background:${o.color};width:52px;height:52px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;font-size:1rem;flex-shrink:0">${o.entreprise.slice(0,2).toUpperCase()}</div>
        <div><strong>${o.entreprise}</strong><p style="font-size:0.85rem;margin:0;color:var(--text-muted)">Entreprise vérifiée <i class="fa-solid fa-circle-check" style="color:var(--secondary)"></i></p></div>
      </div>
      <div class="panel-meta-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:1rem">
        <div><i class="fa-solid fa-location-dot" style="width:18px;color:var(--primary)"></i> ${o.lieu}</div>
        ${o.remun ? `<div><i class="fa-solid fa-coins" style="width:18px;color:var(--secondary)"></i> ${o.remun}</div>` : ''}
        <div><i class="fa-solid fa-clock" style="width:18px;color:var(--text-muted)"></i> Publié ${o.date}</div>
        ${o.teletravail ? `<div><i class="fa-solid fa-laptop-house" style="width:18px;color:var(--primary)"></i> Télétravail possible</div>` : ''}
      </div>
      <hr style="border:none;border-top:1.5px solid var(--border);margin:1rem 0"/>
      <h3 style="margin-bottom:8px">Description</h3>
      <p style="font-size:0.9rem;line-height:1.6;color:var(--text-muted);margin-bottom:1rem">${o.desc}</p>
      ${missionsHtml ? `<h3 style="margin-bottom:6px">Missions</h3>${missionsHtml}` : ''}
      ${compHtml ? `<h3 style="margin-bottom:6px">Compétences requises</h3>${compHtml}<br>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:1rem">
        ${dejaCand
          ? `<span class="badge badge-green" style="padding:10px 18px;font-size:0.9rem"><i class="fa-solid fa-check"></i> Candidature envoyée</span>`
          : session?.type === 'etudiant'
            ? (o?._local
                ? `<button class="btn btn-primary" disabled title="Serveur indisponible"><i class="fa-solid fa-paper-plane"></i> Postuler</button>`
                : `<button class="btn btn-primary" onclick="openApplyModal(${id})"><i class="fa-solid fa-paper-plane"></i> Postuler</button>`)
            : `<a href="auth.html" class="btn btn-primary">Se connecter pour postuler</a>`
        }
        ${session?.type === 'etudiant' ? `
          <button class="btn btn-secondary" onclick="toggleSavePanel(${id})">
            <i class="fa-${isSaved ? 'solid' : 'regular'} fa-heart"></i> ${isSaved ? 'Sauvegardé' : 'Sauvegarder'}
          </button>` : ''}
      </div>`;
  } catch (err) {
    content.innerHTML = `<p style="color:var(--error)">Erreur : ${err.message}</p>`;
  }
}

function closePanel() {
  document.getElementById('offer-panel').classList.remove('open');
  document.getElementById('panel-overlay').classList.remove('open');
}

async function toggleSavePanel(id) {
  id = parseInt(id);
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') return;
  try {
    const res = await SJ.toggleSauvegarde(id);
    if (res.action === 'added') savedOfferIds.add(id);
    else savedOfferIds.delete(id);
    showToast(res.message, 'success', 2000);
    openPanel(id); // Rafraîchir le panneau
  } catch (err) { showToast(err.message, 'error'); }
}

/* ══════════════════════════════════════════════════════════
   MODALE POSTULER
══════════════════════════════════════════════════════════ */
async function openApplyModal(id) {
  id = parseInt(id);
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') {
    showToast('Connectez-vous pour postuler.', 'error'); return;
  }

  const o = OFFERS.find(x => x.id === id || x.id === parseInt(id));
  if (!o) return;
  currentOffreId = id;

  document.getElementById('apply-modal-title').textContent = `${o.titre} — ${o.entreprise}`;

  // Récupérer le profil pour pré-remplir les champs
  let profil = {};
  try { profil = await SJ.getProfil(); } catch {}

  const champs = o.champs || ['cv', 'message'];
  let html = '';

  if (champs.includes('cv')) {
    const cvNom = profil.cv_nom || '';
    html += `
      <div class="form-group">
        <label>CV <span class="required">*</span></label>
        ${cvNom
          ? `<div class="doc-item" style="margin-bottom:8px">
               <i class="fa-solid fa-file-pdf" style="color:var(--error)"></i>
               <span><strong>${cvNom}</strong> <small style="color:var(--secondary)">(votre CV enregistré)</small></span>
             </div>
             <label style="font-size:0.85rem;color:var(--text-muted)">Ou uploader un autre CV :</label>`
          : `<p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:6px">Vous n'avez pas encore de CV enregistré.</p>`
        }
        <input type="file" id="apply-cv-file" class="form-control" accept=".pdf" onchange="handleApplyCvUpload(this)" />
        <span id="cv-upload-status" style="font-size:0.8rem;color:var(--secondary);margin-top:4px;display:block"></span>
      </div>`;
  }

  if (champs.includes('lm')) {
    html += `
      <div class="form-group">
        <label for="apply-lm">Lettre de motivation</label>
        <textarea id="apply-lm" class="form-control" rows="4" placeholder="Votre lettre de motivation…">${profil.lettre_motivation || ''}</textarea>
      </div>`;
  }

  if (champs.includes('portfolio')) {
    html += `
      <div class="form-group">
        <label for="apply-portfolio">Lien portfolio / GitHub</label>
        <input type="url" id="apply-portfolio" class="form-control" value="${profil.lien_portfolio || ''}" placeholder="https://…" />
      </div>`;
  }

  if (champs.includes('disponibilite')) {
    html += `
      <div class="form-group">
        <label for="apply-dispo">Date de disponibilité</label>
        <input type="date" id="apply-dispo" class="form-control" value="${profil.date_dispo_debut?.split('T')[0] || ''}" />
      </div>`;
  }

  if (champs.includes('message')) {
    html += `
      <div class="form-group">
        <label for="apply-msg">Message de motivation <span class="required">*</span></label>
        <textarea id="apply-msg" class="form-control" rows="4" placeholder="Présentez-vous et exprimez votre motivation pour ce poste…"></textarea>
      </div>`;
  }

  document.getElementById('apply-form-fields').innerHTML = html;
  document.getElementById('apply-modal').classList.add('open');
  closePanel();
}

// CV upload dans la modale
let pendingCvUrl = null;
function handleApplyCvUpload(input) {
  const file = input.files[0];
  if (!file) return;
  if (file.type !== 'application/pdf') { showToast('PDF uniquement.', 'error'); return; }
  if (file.size > 5 * 1024 * 1024)    { showToast('Fichier trop lourd (5MB max).', 'error'); return; }
  // En production : uploader vers le serveur et récupérer l'URL
  pendingCvUrl = '/uploads/' + file.name;
  document.getElementById('cv-upload-status').textContent = `✓ ${file.name} sélectionné`;
}

async function submitApplication() {
  const session = SJ.getSession();
  if (!session) return;

  const o = OFFERS.find(x => parseInt(x.id) === parseInt(currentOffreId));
  if (!o) {
    showToast('Offre introuvable. Veuillez recharger la page.', 'error');
    return;
  }
  const champs = o.champs || ['cv', 'message'];

  // Déterminer l'URL du CV
  let cvUrl = pendingCvUrl;
  if (!cvUrl && champs.includes('cv')) {
    // Essayer de récupérer le CV du profil
    try {
      const profil = await SJ.getProfil();
      cvUrl = profil.cv_url || null;
    } catch {}
    if (!cvUrl) {
      showToast('Veuillez sélectionner ou uploader votre CV.', 'error'); return;
    }
  }

  const msg = document.getElementById('apply-msg')?.value.trim() || '';
  if (champs.includes('message') && !msg) {
    showToast('Veuillez écrire un message de motivation.', 'error'); return;
  }

  const btn = document.querySelector('#apply-modal .btn-primary');
  if (btn) { btn.disabled = true; btn.textContent = 'Envoi…'; }

  try {
    await SJ.postuler(currentOffreId, msg, cvUrl);
    document.getElementById('apply-modal').classList.remove('open');
    pendingCvUrl = null;
    showToast('Candidature envoyée avec succès ✓', 'success');
    filterOffers(); // Rafraîchir pour mettre à jour les badges
  } catch (err) {
    if (err.status === 409) showToast('Vous avez déjà postulé à cette offre.', 'info');
    else showToast(err.message || 'Erreur lors de l\'envoi.', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Envoyer ma candidature'; }
  }
}
