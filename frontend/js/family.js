/**
 * FamilyGuard AI – Family Manager Module
 * CRUD for family members, modal forms, member detail view with health insights.
 */

const FamilyManager = {
  _editingId: null,

  // ── Load & Render ─────────────────────────────────────────────────────────

  async loadMembers() {
    try {
      const members = await api.get('/family/');
      State.members = members;
      this.renderGrid(members);
      document.getElementById('family-count-badge').textContent = members.length;
    } catch (e) {
      Toast.error('Failed to load family members: ' + e.message);
    }
  },

  renderGrid(members) {
    const grid = document.getElementById('family-members-grid');
    const empty = document.getElementById('family-empty');

    if (members.length === 0) {
      empty.style.display = '';
      Array.from(grid.children).forEach(c => {
        if (c.id !== 'family-empty') c.remove();
      });
      return;
    }

    empty.style.display = 'none';
    Array.from(grid.children).forEach(c => {
      if (c.id !== 'family-empty') c.remove();
    });
    members.forEach(m => grid.appendChild(this.createMemberCard(m, true)));
  },

  createMemberCard(member, showActions = false) {
    const div = document.createElement('div');
    div.className = 'member-card';
    div.setAttribute('role', 'button');
    div.setAttribute('tabindex', '0');
    div.setAttribute('aria-label', `View ${member.name}'s profile`);

    const allergies = (member.allergies || []).slice(0, 3);
    const conditions = (member.medical_conditions || []).slice(0, 2);
    const diets = (member.dietary_restrictions || []).slice(0, 2);

    const criticalAllergy = (member.allergies || []).find(
      a => a.severity === 'severe' || a.severity === 'life-threatening'
    );

    div.innerHTML = `
      <span class="member-avatar">${member.avatar_emoji || '👤'}</span>
      <div class="member-name">${member.name}</div>
      <div class="member-meta">
        ${member.age} yrs · ${capitalize(member.relationship)}
        ${member.blood_group ? `· <strong>${member.blood_group}</strong>` : ''}
      </div>
      ${criticalAllergy ? `<div style="margin-top:0.5rem;font-size:0.78rem;color:#ff6b7a;font-weight:600;">⚠️ Critical: ${criticalAllergy.name}</div>` : ''}
      <div class="member-tags">
        ${allergies.map(a => `<span class="tag tag-allergy">⚠️ ${a.name}</span>`).join('')}
        ${conditions.map(c => `<span class="tag tag-condition">🩺 ${c.name}</span>`).join('')}
        ${diets.map(d => `<span class="tag tag-diet">🥗 ${d}</span>`).join('')}
      </div>
      ${showActions ? `
      <div class="member-card-actions">
        <button class="btn btn-glass btn-sm" onclick="event.stopPropagation(); FamilyManager.viewDetail('${member.id}')">View →</button>
        <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); FamilyManager.openEditModal('${member.id}')">✏️</button>
        <button class="btn btn-ghost btn-sm" style="color:var(--brand-danger);" onclick="event.stopPropagation(); FamilyManager.deleteMember('${member.id}','${member.name}')">🗑️</button>
      </div>` : ''}
    `;

    div.addEventListener('click', () => this.viewDetail(member.id));
    div.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') this.viewDetail(member.id);
    });

    return div;
  },

  // ── Modal ─────────────────────────────────────────────────────────────────

  openAddModal() {
    this._editingId = null;
    document.getElementById('modal-title').textContent = 'Add Family Member';
    document.getElementById('member-form').reset();
    document.getElementById('member-id').value = '';
    document.getElementById('member-emoji').value = '👤';
    document.querySelectorAll('#emoji-picker .emoji-option').forEach(e => e.classList.remove('active'));
    document.querySelector('#emoji-picker .emoji-option[data-emoji="👤"]').classList.add('active');
    document.getElementById('allergies-container').innerHTML = '';
    document.getElementById('conditions-container').innerHTML = '';
    document.querySelectorAll('#dietary-grid input[type="checkbox"]').forEach(cb => cb.checked = false);
    this._showModal('member-modal-overlay');
  },

  openEditModal(memberId) {
    const member = State.members.find(m => m.id === memberId);
    if (!member) return;
    this._editingId = memberId;
    document.getElementById('modal-title').textContent = 'Edit Family Member';
    document.getElementById('member-id').value = memberId;

    // Fill basic fields
    document.getElementById('member-name').value = member.name || '';
    document.getElementById('member-age').value = member.age || '';
    document.getElementById('member-relationship').value = member.relationship || '';
    document.getElementById('member-blood-group').value = member.blood_group || '';
    document.getElementById('member-notes').value = member.notes || '';
    document.getElementById('member-medications').value = (member.medications || []).join(', ');

    // Emoji
    const emoji = member.avatar_emoji || '👤';
    document.getElementById('member-emoji').value = emoji;
    document.querySelectorAll('#emoji-picker .emoji-option').forEach(e => {
      e.classList.toggle('active', e.dataset.emoji === emoji);
    });

    // Dietary
    const dietSet = new Set(member.dietary_restrictions || []);
    document.querySelectorAll('#dietary-grid input[type="checkbox"]').forEach(cb => {
      cb.checked = dietSet.has(cb.value);
    });

    // Allergies
    const allergyContainer = document.getElementById('allergies-container');
    allergyContainer.innerHTML = '';
    (member.allergies || []).forEach(a => this.addAllergyRow(a));

    // Conditions
    const condSection = document.getElementById('conditions-container');
    condSection.innerHTML = '';
    (member.medical_conditions || []).forEach(c => this.addConditionRow(c));

    this._showModal('member-modal-overlay');
  },

  closeModal() {
    document.getElementById('member-modal-overlay').classList.add('hidden');
  },

  closeDetailModal() {
    document.getElementById('detail-modal-overlay').classList.add('hidden');
  },

  _showModal(id) {
    document.getElementById(id).classList.remove('hidden');
  },

  // ── Form rows ─────────────────────────────────────────────────────────────

  addAllergyRow(allergy = {}) {
    const row = document.createElement('div');
    row.className = 'allergy-row';
    row.innerHTML = `
      <input class="form-input" placeholder="Allergen name" value="${allergy.name || ''}" data-field="name" aria-label="Allergen name" />
      <select class="form-select" data-field="severity" aria-label="Severity">
        <option value="mild" ${allergy.severity === 'mild' ? 'selected' : ''}>Mild</option>
        <option value="moderate" ${allergy.severity === 'moderate' || !allergy.severity ? 'selected' : ''}>Moderate</option>
        <option value="severe" ${allergy.severity === 'severe' ? 'selected' : ''}>Severe</option>
        <option value="life-threatening" ${allergy.severity === 'life-threatening' ? 'selected' : ''}>Life-threatening</option>
      </select>
      <button type="button" class="remove-row-btn" onclick="this.parentElement.remove()" aria-label="Remove allergy">✕</button>
    `;
    document.getElementById('allergies-container').appendChild(row);
  },

  addConditionRow(cond = {}) {
    const row = document.createElement('div');
    row.className = 'condition-row';
    row.innerHTML = `
      <input class="form-input" placeholder="Condition name" value="${cond.name || ''}" data-field="name" aria-label="Condition name" />
      <input class="form-input" placeholder="Year diagnosed (optional)" value="${cond.diagnosed_year || ''}" type="number" min="1900" max="2030" data-field="year" aria-label="Year diagnosed" />
      <button type="button" class="remove-row-btn" onclick="this.parentElement.remove()" aria-label="Remove condition">✕</button>
    `;
    document.getElementById('conditions-container').appendChild(row);
  },

  // ── Save ─────────────────────────────────────────────────────────────────

  async saveMember(event) {
    event.preventDefault();

    const btn = document.getElementById('save-member-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';

    const allergies = Array.from(
      document.querySelectorAll('#allergies-container .allergy-row')
    ).map(row => ({
      name: row.querySelector('[data-field="name"]').value.trim(),
      severity: row.querySelector('[data-field="severity"]').value,
    })).filter(a => a.name);

    const conditions = Array.from(
      document.querySelectorAll('#conditions-container .condition-row')
    ).map(row => ({
      name: row.querySelector('[data-field="name"]').value.trim(),
      diagnosed_year: parseInt(row.querySelector('[data-field="year"]').value) || null,
      medications: [],
      notes: null,
    })).filter(c => c.name);

    const dietary = Array.from(
      document.querySelectorAll('#dietary-grid input[type="checkbox"]:checked')
    ).map(cb => cb.value);

    const medsRaw = document.getElementById('member-medications').value;
    const medications = medsRaw ? medsRaw.split(',').map(m => m.trim()).filter(Boolean) : [];

    const payload = {
      name: document.getElementById('member-name').value.trim(),
      age: parseInt(document.getElementById('member-age').value),
      relationship: document.getElementById('member-relationship').value,
      blood_group: document.getElementById('member-blood-group').value || null,
      avatar_emoji: document.getElementById('member-emoji').value || '👤',
      notes: document.getElementById('member-notes').value.trim() || null,
      allergies,
      medical_conditions: conditions,
      dietary_restrictions: dietary,
      medications,
    };

    try {
      const id = document.getElementById('member-id').value;
      if (id) {
        await api.put(`/family/${id}`, payload);
        Toast.success(`${payload.name}'s profile updated ✨`);
      } else {
        await api.post('/family/', payload);
        Toast.success(`${payload.name} added to your family! 👨‍👩‍👧`);
      }
      this.closeModal();
      await this.loadMembers();
      App.loadDashboard();
    } catch (e) {
      Toast.error('Failed to save: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = 'Save Member';
    }
  },

  // ── Delete ────────────────────────────────────────────────────────────────

  async deleteMember(id, name) {
    if (!confirm(`Remove ${name} from your family? This cannot be undone.`)) return;
    try {
      await api.delete(`/family/${id}`);
      Toast.success(`${name} removed.`);
      State.members = State.members.filter(m => m.id !== id);
      this.renderGrid(State.members);
      App.loadDashboard();
    } catch (e) {
      Toast.error('Failed to delete: ' + e.message);
    }
  },

  // ── Detail view ───────────────────────────────────────────────────────────

  async viewDetail(memberId) {
    const member = State.members.find(m => m.id === memberId)
      || await api.get(`/family/${memberId}`);
    if (!member) return;

    document.getElementById('detail-modal-title').textContent = `${member.avatar_emoji || '👤'} ${member.name}`;

    const body = document.getElementById('detail-modal-body');
    body.innerHTML = `
      <div class="detail-header">
        <div class="detail-avatar">${member.avatar_emoji || '👤'}</div>
        <div>
          <div class="detail-name">${member.name}</div>
          <div class="detail-meta">${member.age} years · ${capitalize(member.relationship)}
            ${member.blood_group ? `· Blood group: <strong>${member.blood_group}</strong>` : ''}
          </div>
        </div>
        <div class="detail-actions">
          <button class="btn btn-ghost btn-sm" onclick="FamilyManager.openEditModal('${member.id}')">✏️ Edit</button>
        </div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">Allergies</div>
        ${(member.allergies || []).length > 0 ? `
          <div class="member-tags">
            ${(member.allergies).map(a =>
              `<span class="tag tag-allergy">⚠️ ${a.name} (${a.severity})</span>`
            ).join('')}
          </div>` : '<p style="color:var(--text-muted);font-size:0.875rem">No allergies recorded.</p>'
        }
      </div>

      <div class="detail-section">
        <div class="detail-section-title">Medical Conditions</div>
        ${(member.medical_conditions || []).length > 0 ? `
          <div class="member-tags">
            ${(member.medical_conditions).map(c =>
              `<span class="tag tag-condition">🩺 ${c.name}${c.diagnosed_year ? ` (${c.diagnosed_year})` : ''}</span>`
            ).join('')}
          </div>` : '<p style="color:var(--text-muted);font-size:0.875rem">No conditions recorded.</p>'
        }
      </div>

      ${(member.medications || []).length ? `
        <div class="detail-section">
          <div class="detail-section-title">Current Medications</div>
          <div class="member-tags">
            ${member.medications.map(m => `<span class="tag" style="background:rgba(108,99,255,0.1);border:1px solid rgba(108,99,255,0.2);color:#a8a0ff">💊 ${m}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(member.dietary_restrictions || []).length ? `
        <div class="detail-section">
          <div class="detail-section-title">Dietary Restrictions</div>
          <div class="member-tags">
            ${member.dietary_restrictions.map(d => `<span class="tag tag-diet">🥗 ${d}</span>`).join('')}
          </div>
        </div>` : ''
      }

      <div class="detail-section">
        <div class="detail-section-title">AI Health Insights</div>
        <div id="member-insights-${member.id}">
          <div class="insights-loading">
            <span class="spinner"></span>
            <span style="margin-left:0.75rem;color:var(--text-muted)">Generating personalized insights...</span>
          </div>
        </div>
      </div>

      ${member.notes ? `
        <div class="detail-section">
          <div class="detail-section-title">Notes</div>
          <p style="font-size:0.875rem;color:var(--text-secondary)">${member.notes}</p>
        </div>` : ''
      }
    `;

    document.getElementById('detail-modal-overlay').classList.remove('hidden');

    // Load insights async
    try {
      const insights = await api.get(`/health/insights/${member.id}`);
      const insightsEl = document.getElementById(`member-insights-${member.id}`);
      if (insightsEl) insightsEl.innerHTML = FamilyManager._renderInsights(insights);
    } catch (e) {
      const insightsEl = document.getElementById(`member-insights-${member.id}`);
      if (insightsEl) insightsEl.innerHTML =
        `<p style="color:var(--text-muted);font-size:0.875rem">Could not load insights. Make sure your GEMINI_API_KEY is set.</p>`;
    }
  },

  _renderInsights(insights) {
    const section = (title, items) => {
      if (!items || !items.length) return '';
      return `
        <div class="insight-card">
          <div class="insight-section-title">${title}</div>
          <ul class="insight-list">
            ${items.map(i => `<li>${i}</li>`).join('')}
          </ul>
        </div>`;
    };

    return `
      ${section('💡 Weekly Health Tips', insights.weekly_tips)}
      ${section('🚫 Foods to Avoid', insights.foods_to_avoid)}
      ${section('✅ Foods to Include', insights.foods_to_include)}
      ${section('💊 Supplements (Consult Doctor)', insights.supplements_suggested)}
      ${section('🏃 Lifestyle Recommendations', insights.lifestyle_recommendations)}
    ` || '<p style="color:var(--text-muted);font-size:0.875rem">No insights available.</p>';
  },
};

// ── Emoji picker init ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#emoji-picker .emoji-option').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('#emoji-picker .emoji-option').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      document.getElementById('member-emoji').value = el.dataset.emoji;
    });
  });
});
