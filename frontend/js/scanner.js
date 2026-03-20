/**
 * FamilyGuard AI – Product Scanner Module
 * Image upload, camera capture, drag-drop, Gemini analysis display.
 */

const Scanner = {
  _selectedFile: null,

  init() {
    const zone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const cameraInput = document.getElementById('camera-input');
    const uploadBtn = document.getElementById('upload-file-btn');
    const cameraBtn = document.getElementById('camera-btn');
    const changeBtn = document.getElementById('change-image-btn');
    const analyzeBtn = document.getElementById('analyze-btn');

    // Click to upload
    uploadBtn.addEventListener('click', () => fileInput.click());
    cameraBtn.addEventListener('click', () => cameraInput.click());
    zone.addEventListener('click', (e) => {
      if (e.target === zone || e.target.id === 'upload-placeholder') fileInput.click();
    });
    changeBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });

    // Keyboard access
    zone.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') fileInput.click();
    });

    // File selected
    fileInput.addEventListener('change', e => {
      if (e.target.files[0]) this.setFile(e.target.files[0]);
    });
    cameraInput.addEventListener('change', e => {
      if (e.target.files[0]) this.setFile(e.target.files[0]);
    });

    // Drag and drop
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) this.setFile(file);
      else Toast.warning('Please drop an image file.');
    });

    // Analyze button
    analyzeBtn.addEventListener('click', () => this.analyze());
  },

  setFile(file) {
    this._selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      document.getElementById('preview-img').src = e.target.result;
      document.getElementById('upload-placeholder').classList.add('hidden');
      document.getElementById('upload-preview').classList.remove('hidden');
      document.getElementById('analyze-btn').disabled = false;
    };
    reader.readAsDataURL(file);
  },

  refreshMemberChips() {
    const container = document.getElementById('member-chips');
    const members = State.members;
    // Keep "All Members" chip
    const allChip = container.querySelector('.chip-all');
    container.innerHTML = '';
    if (allChip) container.appendChild(allChip);

    members.forEach(m => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.dataset.id = m.id;
      chip.textContent = `${m.avatar_emoji || '👤'} ${m.name}`;
      container.appendChild(chip);
    });

    // Chip toggle
    container.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        if (chip.dataset.id === 'all') {
          container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
        } else {
          container.querySelector('.chip-all').classList.remove('active');
          chip.classList.toggle('active');
          if (!container.querySelector('.chip:not(.chip-all).active')) {
            container.querySelector('.chip-all').classList.add('active');
          }
        }
      });
    });
  },

  async analyze() {
    if (!this._selectedFile) return;

    const btn = document.getElementById('analyze-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Analyzing...';

    const results = document.getElementById('analysis-results');
    results.innerHTML = `
      <div class="loading-overlay">
        <span class="spinner" style="width:48px;height:48px;border-width:4px"></span>
        <p style="color:var(--text-secondary);text-align:center">
          🔍 Gemini Vision is analyzing your product...<br>
          <span style="font-size:0.8rem;color:var(--text-muted)">Checking ingredients, allergens, and family safety</span>
        </p>
      </div>`;

    try {
      const formData = new FormData();
      formData.append('file', this._selectedFile);

      const response = await api.post('/analyze/image', formData, true);
      this.renderResults(response);
      Toast.success('Analysis complete!');
      State.analyses.push(response);
      document.getElementById('stat-scans').textContent = State.analyses.length;
    } catch (e) {
      results.innerHTML = `
        <div class="results-placeholder">
          <div class="placeholder-icon">❌</div>
          <p style="color:var(--brand-danger)">${e.message}</p>
          <p style="font-size:0.8rem;color:var(--text-muted)">Make sure GEMINI_API_KEY is set in your .env file.</p>
        </div>`;
      Toast.error('Analysis failed: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span class="btn-icon">🔍</span><span class="btn-text">Analyze for My Family</span>';
    }
  },

  renderResults(data) {
    const results = document.getElementById('analysis-results');
    const scoreClass = data.overall_health_score >= 70 ? 'high'
      : data.overall_health_score >= 40 ? 'medium' : 'low';

    const memberCards = (data.member_assessments || []).map(m => `
      <div class="risk-card ${m.risk_level}">
        <div class="risk-header">
          <span class="risk-member">${State.members.find(sm => sm.id === m.member_id)?.avatar_emoji || '👤'} ${m.member_name}</span>
          <span class="risk-badge ${m.risk_level}">${riskEmoji(m.risk_level)} ${capitalize(m.risk_level)}</span>
        </div>
        <p class="risk-explanation">${m.detailed_explanation}</p>
        ${m.triggered_allergies.length ? `
          <div class="risk-triggered">
            ${m.triggered_allergies.map(a => `<span class="allergen-chip">⚠️ ${a}</span>`).join('')}
          </div>` : ''}
        ${m.recommendations.length ? `
          <ul style="margin-top:0.5rem;list-style:none;">
            ${m.recommendations.map(r => `<li style="font-size:0.8rem;color:var(--text-muted);padding:2px 0">→ ${r}</li>`).join('')}
          </ul>` : ''}
        ${m.emergency_actions.length ? `
          <div style="margin-top:0.5rem;padding:0.5rem;background:rgba(255,71,87,0.1);border-radius:8px;border:1px solid rgba(255,71,87,0.25)">
            ${m.emergency_actions.map(a => `<div style="font-size:0.8rem;color:var(--brand-danger);font-weight:600">🚨 ${a}</div>`).join('')}
          </div>` : ''}
      </div>
    `).join('');

    const nutrition = data.nutrition ? `
      <div style="margin-top:1rem">
        <div style="font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:0.5rem;text-transform:uppercase;letter-spacing:0.05em">Nutrition</div>
        <div class="nutrition-grid">
          ${data.nutrition.calories ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.calories}</div><div class="nutrition-label">Calories</div></div>` : ''}
          ${data.nutrition.protein ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.protein}</div><div class="nutrition-label">Protein</div></div>` : ''}
          ${data.nutrition.carbohydrates ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.carbohydrates}</div><div class="nutrition-label">Carbs</div></div>` : ''}
          ${data.nutrition.fat ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.fat}</div><div class="nutrition-label">Fat</div></div>` : ''}
          ${data.nutrition.sugar ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.sugar}</div><div class="nutrition-label">Sugar</div></div>` : ''}
          ${data.nutrition.sodium ? `<div class="nutrition-item"><div class="nutrition-value">${data.nutrition.sodium}</div><div class="nutrition-label">Sodium</div></div>` : ''}
        </div>
      </div>` : '';

    results.innerHTML = `
      <div class="product-header">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
          <div>
            <div class="product-name">${data.product_name || 'Unknown Product'}</div>
            ${data.brand ? `<div class="product-brand">by ${data.brand}</div>` : ''}
          </div>
          <div class="health-score-ring">
            <div class="score-circle ${scoreClass}">${data.overall_health_score}</div>
            <div>
              <div style="font-size:0.75rem;font-weight:600;color:var(--text-muted)">HEALTH SCORE</div>
              <div style="font-size:0.8rem;color:var(--text-secondary)">${scoreClass === 'high' ? 'Good' : scoreClass === 'medium' ? 'Moderate' : 'Poor'}</div>
            </div>
          </div>
        </div>
      </div>

      ${data.allergens_detected.length ? `
        <div style="margin-bottom:1rem">
          <div style="font-size:0.8rem;font-weight:700;color:var(--brand-danger);margin-bottom:0.5rem;text-transform:uppercase;letter-spacing:0.05em">⚠️ Allergens Detected</div>
          <div class="ingredients-cloud">
            ${data.allergens_detected.map(a => `<span class="allergen-chip">${a}</span>`).join('')}
          </div>
        </div>` : ''}

      ${data.ingredients.length ? `
        <div style="margin-bottom:1rem">
          <div style="font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:0.5rem;text-transform:uppercase;letter-spacing:0.05em">Ingredients</div>
          <div class="ingredients-cloud">
            ${data.ingredients.slice(0, 15).map(i => `<span class="ingredient-chip">${i}</span>`).join('')}
            ${data.ingredients.length > 15 ? `<span class="ingredient-chip">+${data.ingredients.length - 15} more</span>` : ''}
          </div>
        </div>` : ''}

      ${nutrition}

      ${memberCards ? `
        <div style="margin-top:1.5rem">
          <div style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);margin-bottom:0.875rem;text-transform:uppercase;letter-spacing:0.06em">👨‍👩‍👧 Family Safety Assessment</div>
          <div class="member-risk-cards">${memberCards}</div>
        </div>` : ''}

      ${(data.general_warnings || []).length ? `
        <div style="margin-top:1rem;padding:0.875rem;background:rgba(255,165,2,0.08);border:1px solid rgba(255,165,2,0.2);border-radius:12px">
          <div style="font-size:0.8rem;font-weight:700;color:var(--brand-warning);margin-bottom:0.5rem">⚠️ General Warnings</div>
          ${data.general_warnings.map(w => `<div style="font-size:0.8rem;color:var(--text-secondary)">• ${w}</div>`).join('')}
        </div>` : ''}
    `;
  },
};

document.addEventListener('DOMContentLoaded', () => Scanner.init());
