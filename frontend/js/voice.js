/**
 * FamilyGuard AI – Voice & Text Query Module
 * Web Speech API, voice recording, AI response rendering.
 */

const VoiceModule = {
  _isRecording: false,
  _recognition: null,
  _mediaRecorder: null,
  _audioChunks: [],

  init() {
    const orbBtn = document.getElementById('voice-orb-btn');
    const sendBtn = document.getElementById('send-query-btn');

    orbBtn.addEventListener('click', () => this.toggleRecording());
    sendBtn.addEventListener('click', () => this.submitTextQuery());

    document.getElementById('text-query-input').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.submitTextQuery();
      }
    });

    // Check browser speech support
    if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
      document.getElementById('orb-hint').textContent = 'Speech not supported – type below';
    }
  },

  setPrompt(el) {
    document.getElementById('text-query-input').value = el.textContent;
    document.getElementById('text-query-input').focus();
  },

  toggleRecording() {
    if (this._isRecording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  },

  startRecording() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      Toast.warning('Voice recording not supported in your browser. Please type your question.');
      return;
    }

    this._recognition = new SpeechRecognition();
    this._recognition.continuous = false;
    this._recognition.interimResults = true;
    this._recognition.lang = 'en-IN';

    this._recognition.onstart = () => {
      this._isRecording = true;
      document.getElementById('voice-orb-btn').classList.add('recording');
      document.getElementById('orb-icon').textContent = '⏹️';
      document.getElementById('orb-hint').textContent = 'Listening...';
      const rings = document.querySelectorAll('.orb-ring');
      rings.forEach(r => r.style.animationPlayState = 'running');
    };

    this._recognition.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map(r => r[0].transcript)
        .join('');

      const bubble = document.getElementById('transcript-bubble');
      const text = document.getElementById('transcript-text');
      bubble.classList.remove('hidden');
      text.textContent = transcript;

      if (e.results[0].isFinal) {
        document.getElementById('text-query-input').value = transcript;
      }
    };

    this._recognition.onend = () => {
      this.stopRecording();
      // Auto-submit if we got a transcript
      const input = document.getElementById('text-query-input').value.trim();
      if (input) {
        setTimeout(() => this.submitTextQuery(), 300);
      }
    };

    this._recognition.onerror = (e) => {
      Toast.warning(`Speech recognition error: ${e.error}`);
      this.stopRecording();
    };

    this._recognition.start();
  },

  stopRecording() {
    this._isRecording = false;
    if (this._recognition) {
      this._recognition.stop();
      this._recognition = null;
    }
    document.getElementById('voice-orb-btn').classList.remove('recording');
    document.getElementById('orb-icon').textContent = '🎙️';
    document.getElementById('orb-hint').textContent = 'Tap to speak';
    document.querySelectorAll('.orb-ring').forEach(r => r.style.animationPlayState = 'paused');
  },

  async submitTextQuery() {
    const input = document.getElementById('text-query-input').value.trim();
    if (!input) {
      Toast.warning('Please enter a question first.');
      return;
    }

    const btn = document.getElementById('send-query-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>';

    const responsePanel = document.getElementById('ai-response-panel');
    responsePanel.innerHTML = `
      <div class="loading-overlay">
        <span class="spinner" style="width:48px;height:48px;border-width:4px"></span>
        <p style="color:var(--text-secondary)">🤖 FamilyGuard AI is thinking...</p>
      </div>`;

    // Show transcript
    document.getElementById('transcript-bubble').classList.remove('hidden');
    document.getElementById('transcript-text').textContent = input;

    try {
      const result = await api.post('/analyze/text', { transcript: input });
      this.renderResponse(result);
      // TTS auto-play
      this._speakResponse(result.response);
    } catch (e) {
      responsePanel.innerHTML = `
        <div class="results-placeholder">
          <div class="placeholder-icon">❌</div>
          <p style="color:var(--brand-danger)">${e.message}</p>
          <p style="font-size:0.8rem;color:var(--text-muted)">Ensure GEMINI_API_KEY is configured.</p>
        </div>`;
      Toast.error('Query failed: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>Send →</span>';
    }
  },

  renderResponse(data) {
    const urgencyClass = `urgency-${data.urgency || 'normal'}`;
    const urgencyLabel = { normal: '✅ Normal priority', high: '⚠️ High priority', emergency: '🚨 EMERGENCY' }[data.urgency || 'normal'];

    const panel = document.getElementById('ai-response-panel');
    panel.innerHTML = `
      <div class="ai-response-content">
        <div class="urgency-banner ${urgencyClass}">${urgencyLabel}</div>
        <div class="ai-response-text">${data.response}</div>
        ${data.relevant_members.length ? `
          <div style="font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:0.5rem">
            Relevant for: ${data.relevant_members.join(', ')}
          </div>` : ''}
        ${data.action_items.length ? `
          <div>
            <div style="font-size:0.85rem;font-weight:700;color:var(--brand-primary);margin-bottom:0.5rem">Action Items</div>
            <ul class="ai-action-items">
              ${data.action_items.map(a => `<li>${a}</li>`).join('')}
            </ul>
          </div>` : ''}
        <div style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid var(--border-subtle)">
          <button class="btn btn-ghost btn-sm" onclick="VoiceModule._speakResponse('${data.response.replace(/'/g, "\\'").substring(0, 200)}...')">
            🔊 Read Aloud
          </button>
        </div>
      </div>`;
  },

  async _speakResponse(text) {
    if (!text) return;
    // Use gTTS via backend
    try {
      const r = await fetch('/api/analyze/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.substring(0, 400) }),
      });
      if (r.ok) {
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.play().catch(() => {}); // Ignore autoplay restrictions
      }
    } catch (_) {
      // TTS is optional
    }
  },
};

document.addEventListener('DOMContentLoaded', () => VoiceModule.init());
