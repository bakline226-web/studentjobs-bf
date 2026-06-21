/* ========================================================
   STUDENTJOBS — DASHBOARD ÉTUDIANT (appels API réels)
   ======================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  const session = SJ.getSession();
  if (!session || session.type !== 'etudiant') {
    window.location.href = 'auth.html'; return;
  }

  // Avatar et nom depuis la session en attendant l'API
  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const heroNom = document.getElementById('dash-nom');
  if (heroNom) heroNom.textContent = `Bonjour, ${session.prenom || 'Étudiant'} ! 👋`;

  const initiales = SJ.initiales(session.prenom, session.nom);
  const elAvatar  = document.getElementById('dash-avatar');
  const elNavAv   = document.getElementById('dash-nav-avatar');
  if (elAvatar) elAvatar.textContent = initiales;
  if (elNavAv)  elNavAv.textContent  = initiales;

  try {
    const data = await SJ.getDashboard();

    /* ── Sous-titre ────────────────────────────────────── */
    const niveauLabel = {
      bts:'BTS', but:'BUT', l1:'Licence 1', l2:'Licence 2', l3:'Licence 3',
      m1:'Master 1', m2:'Master 2', doctorat:'Doctorat'
    };
    // Charger le profil complet pour le sous-titre
    const profil = await SJ.getProfil();
    const parts = [];
    if (profil.domaine_etudes) parts.push(profil.domaine_etudes);
    if (profil.niveau_etudes)  parts.push(niveauLabel[profil.niveau_etudes] || profil.niveau_etudes);
    if (profil.ville)          parts.push(profil.ville);
    const heroSub = document.getElementById('dash-subtitle');
    if (heroSub) heroSub.textContent = parts.length
      ? parts.join(' — ')
      : 'Complétez votre profil pour personnaliser cette ligne';

    /* ── Barre de complétion ─────────────────────────── */
    const pct    = data.pct_completion || 0;
    const heroPct = document.getElementById('dash-completion-pct');
    const heroBar = document.getElementById('dash-completion-bar');
    if (heroPct) heroPct.textContent = `Profil complété à ${pct}%`;
    if (heroBar) {
      heroBar.style.width = pct + '%';
      heroBar.className   = 'progress-bar ' + (pct >= 80 ? 'green' : pct >= 40 ? 'orange' : 'red');
    }

    /* ── Statistiques ────────────────────────────────── */
    const nbCand = data.nb_candidatures || 0;
    const nbSauv = data.nb_offres_sauvegardees || 0;
    const nbVues = data.nb_vues_profil || 0;
    const statuts = data.candidatures_par_statut || {};
    const avecReponse = (statuts.vue||0) + (statuts.entretien||0) + (statuts.acceptee||0) + (statuts.refusee||0);
    const taux = nbCand > 0 ? Math.round((avecReponse / nbCand) * 100) + '%' : '—';

    setEl('stat-candidatures', nbCand);
    setEl('stat-sauvegardees', nbSauv);
    setEl('stat-vues',         nbVues);
    setEl('stat-taux',         taux);

    /* ── Tableau des candidatures ────────────────────── */
    const tbody = document.getElementById('cand-tbody');
    if (tbody) {
      const cands = data.dernieres_candidatures || [];
      if (!cands.length) {
        tbody.innerHTML = `
          <tr><td colspan="4" style="text-align:center;padding:2rem;color:var(--text-muted)">
            <i class="fa-solid fa-inbox" style="font-size:1.5rem;display:block;margin-bottom:8px;opacity:.4"></i>
            Vous n'avez pas encore postulé.<br>
            <a href="marketplace.html" style="color:var(--primary);font-weight:600">Explorer les offres →</a>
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
            <td><strong>${c.raison_sociale}</strong></td>
            <td>${c.titre}</td>
            <td>${new Date(c.date_candidature).toLocaleDateString('fr-FR')}</td>
            <td><span class="badge ${BADGES[c.statut]||'badge-gray'}">${LABELS[c.statut]||c.statut}</span></td>
          </tr>`).join('');
      }
    }

    /* ── Offres recommandées ─────────────────────────── */
    const recoList = document.getElementById('reco-list');
    if (recoList) {
      const recos = data.offres_recommandees || [];
      if (!recos.length) {
        recoList.innerHTML = `<p style="color:var(--text-muted);font-size:0.9rem;text-align:center;padding:1rem">
          <a href="marketplace.html" style="color:var(--primary)">Explorer toutes les offres →</a></p>`;
      } else {
        const COLORS = ['#2563EB','#10B981','#8B5CF6','#F59E0B','#EF4444','#06B6D4'];
        recoList.innerHTML = recos.map((o, i) => `
          <div class="reco-card">
            <div class="offer-logo" style="background:${COLORS[i%COLORS.length]};width:40px;height:40px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;font-size:0.8rem;flex-shrink:0">
              ${o.raison_sociale?.slice(0,2).toUpperCase() || '??'}
            </div>
            <div style="flex:1;min-width:0">
              <strong style="font-size:0.9rem;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${o.titre}</strong>
              <p style="font-size:0.8rem;margin:2px 0;color:var(--text-muted)">${o.raison_sociale} — ${o.localisation} • ${o.type_contrat}</p>
            </div>
            <a href="marketplace.html" class="btn btn-secondary btn-sm">Voir</a>
          </div>`).join('');
      }
    }

    /* ── Compétences ─────────────────────────────────── */
    const skillsWrap = document.getElementById('dash-skills');
    if (skillsWrap) {
      skillsWrap.innerHTML = profil.competences?.length
        ? profil.competences.map(c => `<span class="badge badge-blue">${c}</span>`).join('')
        : '<span class="badge badge-gray">Aucune compétence renseignée</span>';
    }

    /* ── Formation ───────────────────────────────────── */
    const timeline = document.getElementById('dash-timeline');
    if (timeline) {
      if (profil.ecole) {
        const niv = niveauLabel[profil.niveau_etudes] || profil.niveau_etudes || '';
        timeline.innerHTML = `
          <div class="timeline-item">
            <div class="tl-dot" style="background:var(--secondary)"></div>
            <div class="tl-content">
              <strong>${niv}</strong>
              <span class="tl-meta">${profil.ecole}</span>
            </div>
          </div>`;
      } else {
        timeline.innerHTML = `<p style="color:var(--text-muted);font-size:0.85rem">
          Aucune formation renseignée. <a href="etudiant-profil.html" style="color:var(--primary)">Compléter le profil →</a></p>`;
      }
    }

    /* ── Disponibilités ──────────────────────────────── */
    const dispoGrid = document.getElementById('dash-dispo-grid');
    if (dispoGrid) {
      const items = [
        { key:'dispo_temps_plein', label:'Temps plein', icon:'fa-sun' },
        { key:'dispo_mi_temps',    label:'Mi-temps',    icon:'fa-moon' },
        { key:'dispo_weekend',     label:'Week-end',    icon:'fa-calendar-week' },
        { key:'dispo_soirs',       label:'Soirs',       icon:'fa-moon' },
        { key:'dispo_vacances',    label:'Vacances',    icon:'fa-umbrella-beach' },
      ];
      dispoGrid.innerHTML = items.map(d => `
        <div class="dispo-badge${profil[d.key] ? ' active' : ''}">
          <i class="fa-solid ${d.icon}"></i> ${d.label}
        </div>`).join('');
    }
    const dispoDate = document.getElementById('dash-dispo-date');
    if (dispoDate && profil.date_dispo_debut) {
      const fmt = new Date(profil.date_dispo_debut).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
      dispoDate.innerHTML = `<i class="fa-solid fa-calendar-check" style="color:var(--secondary)"></i> Disponible à partir du <strong>${fmt}</strong>`;
    }

  } catch (err) {
    if (err.status === 401) { SJ.clearSession(); window.location.href = 'auth.html'; }
    else {
      showToast('Impossible de charger le tableau de bord.', 'error');
      console.error(err);
    }
  }
});
