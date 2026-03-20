/**
 * FamilyGuard AI – Core App Module
 * SPA routing, API client, toast system, app initialization.
 */

const API_BASE = '/api';

// ── API Client ─────────────────────────────────────────────────────────────

const api = {
  async get(path) {
    const r = await fetch(API_BASE + path);
    if (!r.ok) throw new Error(`API Error ${r.status}: ${await r.text()}`);
    return r.json();
  },

  async post(path, body, isFormData = false) {
    const opts = {
      method: 'POST',
      body: isFormData ? body : JSON.stringify(body),
    };
    if (!isFormData) opts.headers = { 'Content-Type': 'application/json' };
    const r = await fetch(API_BASE + path, opts);
    if (!r.ok) {
      const err = await r.json().catch(() => ({ detail: r.statusText }));
      throw new Error(err.detail || `API Error ${r.status}`);
    }
    return r.json();
  },

  async put(path, body) {
    const r = await fetch(API_BASE + path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({ detail: r.statusText }));
      throw new Error(err.detail || `API Error ${r.status}`);
    }
    return r.json();
  },

  async delete(path) {
    const r = await fetch(API_BASE + path, { method: 'DELETE' });
    if (!r.ok) throw new Error(`API Error ${r.status}`);
    return true;
  },
};

// ── State ──────────────────────────────────────────────────────────────────

const State = {
  members: [],
  analyses: [],
  currentPage: 'dashboard',
};

// ── Toast ──────────────────────────────────────────────────────────────────

const Toast = {
  show(message, type = 'info', duration = 4000) {
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  success: (msg) => Toast.show(msg, 'success'),
  error: (msg) => Toast.show(msg, 'error', 6000),
  info: (msg) => Toast.show(msg, 'info'),
  warning: (msg) => Toast.show(msg, 'warning', 5000),
};

// ── Router / Navigation ────────────────────────────────────────────────────

const App = {
  navigate(page) {
    // Deactivate all pages and nav items
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // Activate target
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');
    const navEl = document.getElementById(`nav-${page}`);
    if (navEl) navEl.classList.add('active');

    State.currentPage = page;
    this.closeSidebar();

    // Trigger page-specific load
    switch (page) {
      case 'dashboard': App.loadDashboard(); break;
      case 'family':    FamilyManager.loadMembers(); break;
      case 'scanner':   Scanner.refreshMemberChips(); break;
      case 'history':   HistoryModule.load(); break;
      case 'emergency': EmergencyModule.populateMemberSelect(); break;
    }
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('visible');
  },

  async loadDashboard() {
    try {
      const [members, summary] = await Promise.all([
        api.get('/family/'),
        api.get('/health/summary'),
      ]);
      State.members = members;

      // Stats
      const totalAllergies = members.reduce((s, m) => s + (m.allergies || []).length, 0);
      const totalConditions = members.reduce((s, m) => s + (m.medical_conditions || []).length, 0);

      document.getElementById('stat-members').textContent = members.length;
      document.getElementById('stat-allergies').textContent = totalAllergies;
      document.getElementById('stat-conditions').textContent = totalConditions;

      // Analyses count
      try {
        const analyses = await api.get('/analyze/history');
        State.analyses = analyses;
        document.getElementById('stat-scans').textContent = analyses.length;
        App._renderRecentScans(analyses.slice(-3).reverse());
      } catch (_) {}

      // Member badge
      document.getElementById('family-count-badge').textContent = members.length;

      // Member cards
      const grid = document.getElementById('dashboard-members');
      const empty = document.getElementById('dashboard-empty');
      if (members.length === 0) {
        empty.style.display = '';
      } else {
        empty.style.display = 'none';
        // Remove previous member cards but keep empty state
        Array.from(grid.children).forEach(c => {
          if (!c.id.startsWith('dashboard-empty')) c.remove();
        });
        members.slice(0, 6).forEach(m => {
          grid.appendChild(FamilyManager.createMemberCard(m, false));
        });
      }
    } catch (e) {
      Toast.error('Failed to load dashboard: ' + e.message);
    }
  },

  _renderRecentScans(analyses) {
    const list = document.getElementById('recent-scans-list');
    if (!analyses.length) {
      list.innerHTML = '<div class="empty-state-sm">No scans yet. Scan a product to get started.</div>';
      return;
    }
    list.innerHTML = analyses.map(a => `
      <div class="scan-history-item" onclick="HistoryModule.showDetail('${a.id}')">
        <span class="scan-product-icon">📦</span>
        <div>
          <div class="scan-product-name">${a.product_name || 'Unknown Product'}</div>
          <div class="scan-meta">${a.brand || ''} · ${formatDate(a.analysis_timestamp)}</div>
        </div>
        <div class="scan-risk-summary">
          ${(a.member_assessments || []).map(m =>
            `<span class="risk-badge ${m.risk_level}">${m.risk_level === 'safe' ? '✅' : m.risk_level === 'caution' ? '⚠️' : '🚨'}</span>`
          ).join('')}
        </div>
      </div>
    `).join('');
  },

  async checkApiStatus() {
    const dot = document.getElementById('api-status-dot');
    const text = document.getElementById('api-status-text');
    try {
      await api.get('/ping');
      dot.classList.add('online');
      text.textContent = 'System Online';
    } catch (_) {
      dot.classList.remove('online');
      dot.classList.add('offline');
      text.textContent = 'Offline';
    }
  },

  async init() {
    // Wiring up navigation
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.addEventListener('click', e => {
        e.preventDefault();
        App.navigate(el.dataset.page);
      });
    });

    // Hamburger
    const hamburger = document.getElementById('hamburger-btn');
    if (hamburger) {
      hamburger.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
        const overlay = document.querySelector('.sidebar-overlay');
        if (overlay) overlay.classList.toggle('visible');
      });
    }

    // Emergency FAB
    const emergencyFab = document.getElementById('emergency-fab');
    if (emergencyFab) emergencyFab.addEventListener('click', () => App.navigate('emergency'));

    // Sidebar overlay (mobile)
    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.addEventListener('click', () => App.closeSidebar());
    document.body.appendChild(overlay);

    // Check API status
    await App.checkApiStatus();

    // Load initial data
    await App.loadDashboard();

    // Hide loading screen, show app
    document.getElementById('loading-screen').style.display = 'none';
    document.getElementById('app').classList.remove('hidden');
  },
};

// ── Utilities ──────────────────────────────────────────────────────────────

function formatDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch (_) { return isoString; }
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function riskEmoji(level) {
  return { safe: '✅', caution: '⚠️', danger: '🚫', critical: '🚨' }[level] || '❓';
}
