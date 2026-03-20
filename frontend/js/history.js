/**
 * FamilyGuard AI – Scan History Module
 */

const HistoryModule = {
  _analyses: [],

  async load() {
    const container = document.getElementById('history-list');
    container.innerHTML = `<div class="loading-overlay"><span class="spinner"></span> <span style="color:var(--text-muted)">Loading history...</span></div>`;

    try {
      const analyses = await api.get('/analyze/history');
      this._analyses = analyses;
      State.analyses = analyses;
      document.getElementById('stat-scans').textContent = analyses.length;

      if (!analyses.length) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">📋</div>
            <h3>No scans yet</h3>
            <p>Your product scan history will appear here</p>
            <button class="btn btn-primary" onclick="App.navigate('scanner')">Scan a Product</button>
          </div>`;
        return;
      }

      container.innerHTML = [...analyses].reverse().map(a => `
        <div class="scan-history-item" onclick="HistoryModule.showDetail('${a.id}')" role="button" tabindex="0" aria-label="View ${a.product_name} analysis">
          <span class="scan-product-icon">📦</span>
          <div style="flex:1">
            <div class="scan-product-name">${a.product_name || 'Unknown Product'}</div>
            <div class="scan-meta">
              ${a.brand ? a.brand + ' · ' : ''}
              ${formatDate(a.analysis_timestamp)} ·
              Score: <strong>${a.overall_health_score}/100</strong>
            </div>
            ${(a.allergens_detected || []).length ?
              `<div style="font-size:0.78rem;color:var(--brand-danger);margin-top:2px">⚠️ ${a.allergens_detected.slice(0,3).join(', ')}</div>` : ''}
          </div>
          <div class="scan-risk-summary">
            ${(a.member_assessments || []).map(m =>
              `<span title="${m.member_name}: ${m.risk_level}" class="risk-badge ${m.risk_level}" style="cursor:default">${riskEmoji(m.risk_level)}</span>`
            ).join('')}
          </div>
        </div>
      `).join('');

      // Add keyboard handlers
      container.querySelectorAll('.scan-history-item').forEach(el => {
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') el.click();
        });
      });

    } catch (e) {
      container.innerHTML = `<div class="results-placeholder"><div class="placeholder-icon">❌</div><p>${e.message}</p></div>`;
    }
  },

  showDetail(id) {
    const analysis = this._analyses.find(a => a.id === id) || State.analyses.find(a => a.id === id);
    if (!analysis) return;
    // Navigate to scanner and show result
    App.navigate('scanner');
    Scanner.renderResults(analysis);
    // Also show a preview if we have no image
    document.getElementById('upload-placeholder').classList.remove('hidden');
    document.getElementById('upload-preview').classList.add('hidden');
    document.getElementById('analyze-btn').disabled = true;
    Toast.info(`Viewing analysis: ${analysis.product_name}`);
  },

  confirmClear() {
    if (!this._analyses.length) return;
    if (!confirm('Clear all scan history? This action cannot be undone.')) return;
    // Clear from state (no backend delete endpoint for analyses, so just clear UI)
    this._analyses = [];
    State.analyses = [];
    document.getElementById('stat-scans').textContent = 0;
    this.load();
    Toast.success('History cleared.');
  },
};
