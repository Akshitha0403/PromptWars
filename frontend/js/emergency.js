/**
 * FamilyGuard AI – Emergency Module
 */

const EmergencyModule = {
  async populateMemberSelect() {
    const select = document.getElementById('emergency-member-select');
    select.innerHTML = '<option value="">— Select member —</option>';
    const members = State.members.length ? State.members : await api.get('/family/').catch(() => []);
    members.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.avatar_emoji || '👤'} ${m.name} (${m.age} yrs)`;
      select.appendChild(opt);
    });
  },

  async generatePlan() {
    const memberId = document.getElementById('emergency-member-select').value;
    const exposure = document.getElementById('emergency-exposure').value.trim();
    const symptomsRaw = document.getElementById('emergency-symptoms').value.trim();

    if (!memberId) { Toast.warning('Please select a family member.'); return; }
    if (!exposure) { Toast.warning('Please describe what happened.'); return; }

    const btn = document.getElementById('sos-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Generating Emergency Plan...';

    const panel = document.getElementById('emergency-result-panel');
    panel.innerHTML = `
      <div class="loading-overlay">
        <span class="spinner" style="width:48px;height:48px;border-width:4px;border-top-color:var(--brand-danger)"></span>
        <p style="color:var(--brand-danger);font-weight:600">🚨 Generating emergency action plan...</p>
      </div>`;

    try {
      const symptoms = symptomsRaw ? symptomsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      const result = await api.post('/health/emergency', {
        member_id: memberId,
        exposure_type: exposure,
        symptoms,
      });
      this.renderPlan(result);

      // Auto-trigger TTS for life-threatening situations
      if (result.severity === 'life-threatening') {
        VoiceModule._speakResponse(`EMERGENCY! ${result.immediate_actions[0]}`);
      }
    } catch (e) {
      panel.innerHTML = `
        <div class="results-placeholder">
          <div class="placeholder-icon">❌</div>
          <p style="color:var(--brand-danger)">${e.message}</p>
        </div>`;
      Toast.error('Failed: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '🚨 Get Emergency Plan NOW';
    }
  },

  renderPlan(plan) {
    const panel = document.getElementById('emergency-result-panel');
    const sevClass = `severity-${plan.severity.replace('-', '-')}`;

    panel.innerHTML = `
      <div class="emergency-plan">
        <div class="severity-banner ${sevClass}">
          ${plan.severity === 'life-threatening' ? '🚨' : plan.severity === 'high' ? '⚠️' : plan.severity === 'moderate' ? '🟡' : '🟢'}
          Severity: ${capitalize(plan.severity.replace('-', ' '))}
          ${plan.call_ambulance ? ' — CALL AMBULANCE NOW' : ''}
        </div>

        ${plan.call_ambulance ? `
          <a href="tel:112" class="btn btn-danger btn-lg btn-full" id="emergency-call-btn" style="font-size:1.1rem;letter-spacing:0.02em">
            📞 CALL 112 – AMBULANCE NOW
          </a>` : ''}

        <div>
          <div style="font-weight:700;margin-bottom:0.75rem;color:var(--brand-danger)">🚑 Immediate Actions</div>
          <ol class="action-list">
            ${(plan.immediate_actions || []).map((action, i) => `
              <li>
                <span class="action-number">${i + 1}</span>
                <span>${action}</span>
              </li>`).join('')}
          </ol>
        </div>

        ${plan.epipen_required ? `
          <div style="padding:1rem;background:rgba(255,71,87,0.15);border:2px solid var(--brand-danger);border-radius:12px;text-align:center;font-weight:700;color:var(--brand-danger);font-size:1rem">
            💉 USE EPIPEN IMMEDIATELY
          </div>` : ''}

        ${(plan.medications_to_administer || []).length ? `
          <div>
            <div style="font-weight:700;margin-bottom:0.5rem;color:var(--brand-warning)">💊 Medications to Administer</div>
            <ul class="action-list">
              ${plan.medications_to_administer.map(m => `<li><span>→</span><span>${m}</span></li>`).join('')}
            </ul>
          </div>` : ''}

        ${plan.hospital_info ? `
          <div style="padding:0.875rem;background:var(--bg-glass);border:1px solid var(--border-card);border-radius:12px">
            <div style="font-weight:600;font-size:0.85rem;color:var(--text-muted);margin-bottom:0.25rem">🏥 Tell the Hospital</div>
            <div style="font-size:0.9rem;color:var(--text-secondary)">${plan.hospital_info}</div>
          </div>` : ''}

        ${(plan.do_not_do || []).length ? `
          <div>
            <div style="font-weight:700;margin-bottom:0.5rem;color:var(--text-secondary)">❌ Do NOT Do These</div>
            <ul class="action-list">
              ${plan.do_not_do.map(d => `<li><span style="color:var(--brand-danger)">✗</span><span>${d}</span></li>`).join('')}
            </ul>
          </div>` : ''}
      </div>`;

    Toast.warning('Emergency plan generated. Follow the actions above immediately.');
  },
};
