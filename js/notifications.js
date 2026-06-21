/* ========================================================
   STUDENTJOBS — NOTIFICATIONS (appels API réels)
   ======================================================== */

const ICONS = {
  candidature      : { icon: 'fa-paper-plane',       bg: '#DBEAFE', color: '#1D4ED8' },
  entretien        : { icon: 'fa-calendar-check',    bg: '#D1FAE5', color: '#065F46' },
  offre            : { icon: 'fa-wand-magic-sparkles',bg: '#EDE9FE', color: '#5B21B6' },
  profil           : { icon: 'fa-user-pen',           bg: '#FEF3C7', color: '#92400E' },
  refus            : { icon: 'fa-circle-xmark',       bg: '#FEE2E2', color: '#991B1B' },
  nouvelle_candidature: { icon: 'fa-paper-plane',    bg: '#DBEAFE', color: '#1D4ED8' },
  statut_change    : { icon: 'fa-arrow-right-arrow-left', bg: '#D1FAE5', color: '#065F46' },
  default          : { icon: 'fa-bell',               bg: '#F1F5F9', color: '#475569' },
};

function relativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'À l\'instant';
  if (m < 60) return `Il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Il y a ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Hier';
  if (d < 7)  return `Il y a ${d} jours`;
  return new Date(iso).toLocaleDateString('fr-FR', { day:'numeric', month:'short' });
}

let currentFilter = 'toutes';
let allNotifs     = [];

/* ── Rendu ───────────────────────────────────────────────── */
function renderList(notifs, filter) {
  const list  = document.getElementById('notif-list');
  const empty = document.getElementById('notif-empty');
  if (!list) return;

  let visible = notifs;
  if (filter === 'non-lues') visible = notifs.filter(n => !n.est_lue);
  if (filter === 'lues')     visible = notifs.filter(n =>  n.est_lue);

  if (!visible.length) {
    list.innerHTML = '';
    if (empty) empty.style.display = 'flex';
    return;
  }
  if (empty) empty.style.display = 'none';

  list.innerHTML = visible.map(n => {
    const cfg = ICONS[n.type] || ICONS.default;
    return `
    <div class="notif-item${n.est_lue ? ' lue' : ''}" data-id="${n.id}">
      <div class="notif-icon-wrap" style="background:${cfg.bg}">
        <i class="fa-solid ${cfg.icon}" style="color:${cfg.color}"></i>
      </div>
      <div class="notif-body">
        <div class="notif-header-row">
          <span class="notif-titre">${n.titre}</span>
          <span class="notif-time">${relativeTime(n.cree_le)}</span>
        </div>
        <p class="notif-msg">${n.message || ''}</p>
        <div class="notif-actions">
          ${n.lien ? `<a href="${n.lien}" class="btn btn-sm btn-secondary notif-btn-voir">Voir</a>` : ''}
          ${!n.est_lue
            ? `<button class="btn btn-sm notif-btn-lue" onclick="markRead(${n.id})">Marquer comme lue</button>`
            : ''}
          <button class="btn btn-sm notif-btn-del" onclick="deleteNotif(${n.id})" title="Supprimer">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
      ${!n.est_lue ? '<span class="notif-dot"></span>' : ''}
    </div>`;
  }).join('');
}

function updateCounters(notifs) {
  const nb = notifs.filter(n => !n.est_lue).length;
  const badge = document.getElementById('notif-nav-badge');
  if (badge) { badge.textContent = nb; badge.style.display = nb ? 'inline' : 'none'; }
  const count = document.getElementById('notif-count');
  if (count) count.textContent = nb ? `${nb} non lue${nb > 1 ? 's' : ''}` : 'Tout à jour ✓';
  const btnAll = document.getElementById('btn-tout-lire');
  if (btnAll) btnAll.disabled = nb === 0;
}

/* ── Actions ─────────────────────────────────────────────── */
async function markRead(id) {
  try {
    await SJ.marquerLue(id);
    const n = allNotifs.find(x => x.id === id);
    if (n) n.est_lue = 1;
    renderList(allNotifs, currentFilter);
    updateCounters(allNotifs);
    showToast('Notification marquée comme lue.', 'success', 2000);
  } catch (err) { showToast(err.message, 'error'); }
}

async function markAllRead() {
  try {
    await SJ.marquerToutesLues();
    allNotifs.forEach(n => n.est_lue = 1);
    renderList(allNotifs, currentFilter);
    updateCounters(allNotifs);
    showToast('Toutes les notifications marquées comme lues ✓', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

async function deleteNotif(id) {
  try {
    await SJ.supprimerNotification(id);
    allNotifs = allNotifs.filter(x => x.id !== id);
    renderList(allNotifs, currentFilter);
    updateCounters(allNotifs);
    showToast('Notification supprimée.', 'info', 2000);
  } catch (err) { showToast(err.message, 'error'); }
}

async function clearAll() {
  if (!confirm('Supprimer toutes les notifications ?')) return;
  try {
    // Supprimer une par une (l'API ne propose pas de suppression globale)
    await Promise.all(allNotifs.map(n => SJ.supprimerNotification(n.id).catch(() => {})));
    allNotifs = [];
    renderList([], currentFilter);
    updateCounters([]);
    showToast('Toutes les notifications supprimées.', 'info');
  } catch (err) { showToast(err.message, 'error'); }
}

function setFilter(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderList(allNotifs, filter);
}

/* ── Mise à jour du badge notifications dans la navbar ───── */
async function updateNavBadge() {
  const session = SJ.getSession();
  if (!session) return;
  try {
    const res = await SJ.getNotifications();
    const nb  = res.nb_non_lues || 0;
    const badge = document.getElementById('notif-nav-badge');
    if (badge) { badge.textContent = nb; badge.style.display = nb ? 'inline' : 'none'; }
  } catch {}
}

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  const session = SJ.getSession();
  if (!session) { window.location.href = 'auth.html'; return; }

  // Adapter la navbar selon le type de compte connecté
  if (session.type === 'entreprise') {
    document.body.classList.add('entreprise-theme');
    document.getElementById('notif-brand').href      = 'entreprise-dashboard.html';
    document.getElementById('notif-nav-home').href    = 'entreprise-dashboard.html';
    document.getElementById('notif-nav-home').textContent = 'Tableau de bord';
    document.getElementById('notif-nav-offres').href  = 'entreprise-offre.html';
    document.getElementById('notif-nav-offres').textContent = 'Mes offres';
    document.getElementById('notif-nav-profil').href  = 'entreprise-profil.html';
    document.getElementById('notif-nav-profil').textContent = 'Notre profil';
    document.getElementById('notif-menu-profil').href = 'entreprise-profil.html';
    document.getElementById('notif-menu-profil').innerHTML = '<i class="fa-solid fa-building"></i> Notre profil';
  }

  // Initiales avatar navbar
  const navAvatar = document.getElementById('notif-nav-avatar');
  if (navAvatar) {
    navAvatar.textContent = session.type === 'entreprise'
      ? (session.nom || '??').slice(0, 2).toUpperCase()
      : SJ.initiales(session.prenom, session.nom);
  }

  try {
    const res  = await SJ.getNotifications();
    allNotifs  = res.notifications || [];
    renderList(allNotifs, 'toutes');
    updateCounters(allNotifs);
  } catch (err) {
    if (err.status === 401) { SJ.clearSession(); window.location.href = 'auth.html'; return; }
    document.getElementById('notif-list').innerHTML =
      `<p style="padding:2rem;text-align:center;color:var(--text-muted)">Impossible de charger les notifications.</p>`;
  }
});
