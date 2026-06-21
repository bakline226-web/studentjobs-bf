/* ========================================================
   STUDENTJOBS — DASHBOARD ENTREPRISE (appels API réels)
   ======================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  const session = SJ.getSession();
  if (!session || session.type !== 'entreprise') {
    window.location.href = 'auth.html'; return;
  }

  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  // Avatar et nom depuis la session en attendant l'API
  const heroNom = document.getElementById('dash-ent-nom');
  if (heroNom) heroNom.textContent = `Bonjour, ${session.nom || 'votre entreprise'} ! 👋`;

  const initialesEnt = (session.nom || '??').slice(0, 2).toUpperCase();
  const elAvatar = document.getElementById('dash-ent-hero-avatar');
  const elNavAv  = document.getElementById('dash-ent-avatar');
  if (elAvatar) elAvatar.textContent = initialesEnt;
  if (elNavAv)  elNavAv.textContent  = initialesEnt;

  try {
    const data = await SJ.getDashboard();

    /* ── Sous-titre + profil complet ─────────────────────── */
    const profil = await SJ.getProfil();
    const parts = [];
    if (profil.secteur_activite) parts.push(profil.secteur_activite);
    if (profil.ville)            parts.push(profil.ville);
    const heroSub = document.getElementById('dash-ent-subtitle');
    if (heroSub) heroSub.textContent = parts.length
      ? parts.join(' — ')
      : 'Complétez votre profil pour personnaliser cette ligne';

    // Avatar avec le nom réel de l'entreprise dès que disponible
    const nomReel = (profil.raison_sociale || session.nom || '??').slice(0, 2).toUpperCase();
    if (elAvatar) elAvatar.textContent = nomReel;
    if (elNavAv)  elNavAv.textContent  = nomReel;

    /* ── Barre de complétion ─────────────────────────── */
    const pct     = data.pct_completion || 0;
    const heroPct = document.getElementById('dash-completion-pct');
    const heroBar = document.getElementById('dash-completion-bar');
    if (heroPct) heroPct.textContent = `Profil complété à ${pct}%`;
    if (heroBar) {
      heroBar.style.width = pct + '%';
      heroBar.className   = 'progress-bar ' + (pct >= 80 ? 'green' : pct >= 40 ? 'orange' : 'red');
    }

    /* ── Statistiques ────────────────────────────────── */
    setEl('stat-offres-actives',     data.nb_offres_actives || 0);
    setEl('stat-candidatures-total', data.nb_candidatures_total || 0);
    setEl('stat-candidatures-attente', data.nb_candidatures_en_attente || 0);

    /* ── Tableau des candidatures reçues ─────────────── */
    const tbody = document.getElementById('cand-tbody');
    if (tbody) {
      const cands = data.dernieres_candidatures || [];
      if (!cands.length) {
        tbody.innerHTML = `
          <tr><td colspan="4" style="text-align:center;padding:2rem;color:var(--text-muted)">
            <i class="fa-solid fa-inbox" style="font-size:1.5rem;display:block;margin-bottom:8px;opacity:.4"></i>
            Vous n'avez reçu aucune candidature pour le moment.<br>
            <a href="entreprise-offre.html" style="color:var(--primary);font-weight:600">Publier une offre →</a>
          </td></tr>`;
      } else {
        const BADGES = {
          en_attente : 'badge-orange',
          vue        : 'badge-blue',
          entretien  : 'badge-green',
          acceptee   : 'badge-green',
          refusee    : 'badge-red',
        };
        const LABELS = {
          en_attente:'En attente', vue:'Vue', entretien:'Entretien',
          acceptee:'Acceptée', refusee:'Refusée'
        };
        tbody.innerHTML = cands.map(c => `
          <tr>
            <td><strong>${c.prenom || ''} ${c.nom || ''}</strong></td>
            <td>${c.offre_titre}</td>
            <td>${new Date(c.date_candidature).toLocaleDateString('fr-FR')}</td>
            <td><span class="badge ${BADGES[c.statut]||'badge-gray'}">${LABELS[c.statut]||c.statut}</span></td>
          </tr>`).join('');
      }
    }

    /* ── Mes offres ───────────────────────────────────── */
    const offresList = document.getElementById('offres-list');
    if (offresList) {
      const offres = data.mes_offres || [];
      if (!offres.length) {
        offresList.innerHTML = `<p style="color:var(--text-muted);font-size:0.9rem;text-align:center;padding:1rem">
          Vous n'avez publié aucune offre. <a href="entreprise-offre.html" style="color:var(--primary)">Publier votre première offre →</a></p>`;
      } else {
        const CONTRAT_LABELS = { job:'Job étudiant', stage:'Stage', alternance:'Alternance', freelance:'Freelance' };
        offresList.innerHTML = offres.map(o => `
          <div class="reco-card">
            <div style="flex:1;min-width:0">
              <strong style="font-size:0.9rem;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${o.titre}</strong>
              <p style="font-size:0.8rem;margin:2px 0;color:var(--text-muted)">
                ${CONTRAT_LABELS[o.type_contrat] || o.type_contrat} — ${o.localisation || 'Lieu non précisé'}
              </p>
              <span class="badge ${o.est_publiee ? 'badge-green' : 'badge-gray'}" style="font-size:0.72rem">
                ${o.est_publiee ? 'Publiée' : 'Brouillon'}
              </span>
              <span class="badge badge-blue" style="font-size:0.72rem">${o.nb_candidatures} candidature${o.nb_candidatures > 1 ? 's' : ''}</span>
            </div>
          </div>`).join('');
      }
    }

  } catch (err) {
    if (err.status === 401) { SJ.clearSession(); window.location.href = 'auth.html'; }
    else {
      showToast('Impossible de charger le tableau de bord.', 'error');
      console.error(err);
    }
  }
});
