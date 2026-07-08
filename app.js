/* ═══════════════════════════════════════════════════════════
   OxiqAI Voice Studio — Application Controller (app.js)
   ═══════════════════════════════════════════════════════════ */

// ── Supabase Configuration ──────────────────────────────────
const SUPABASE_URL = 'https://cbbkquksmgkfvezqspul.supabase.co';
const SUPABASE_KEY = 'sb_publishable_LUQNefdS-HV_TNSam2TNkg_nyd48iJ6';

let supabase = null;
if (window.supabase) {
  supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} else {
  console.error('[OxiqAI Voice] Supabase SDK is not loaded.');
}

// ── State Variables ─────────────────────────────────────────
let displayName = '';
let roomCode = '';
let isTranscribing = false;
let recognition = null;
let localTranscripts = [];
let speakingTimer = null;
let activeSpeakerName = '';

// ── Helpers ─────────────────────────────────────────────────
function formatTime() {
  const now = new Date();
  return now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ── DOM Event Listeners ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const btnJoin = document.getElementById('btn-join-room');
  const btnToggleMic = document.getElementById('btn-toggle-mic');
  const btnLeave = document.getElementById('btn-leave-studio');
  const btnCopy = document.getElementById('btn-copy-invite');

  if (btnJoin) btnJoin.addEventListener('click', joinSpeechStudio);
  if (btnToggleMic) btnToggleMic.addEventListener('click', toggleTranscription);
  if (btnLeave) btnLeave.addEventListener('click', leaveStudio);
  if (btnCopy) btnCopy.addEventListener('click', copyInviteLink);
});

// ── Enter Studio Lobby Handler ──────────────────────────────
async function joinSpeechStudio() {
  const nameInput = document.getElementById('display-name');
  const roomInput = document.getElementById('room-code');

  displayName = nameInput.value.trim();
  roomCode = roomInput.value.trim().toLowerCase();

  if (!displayName) {
    nameInput.style.borderColor = '#ef4444';
    nameInput.focus();
    setTimeout(() => nameInput.style.borderColor = '', 1500);
    return;
  }

  if (!roomCode) {
    roomInput.style.borderColor = '#ef4444';
    roomInput.focus();
    setTimeout(() => roomInput.style.borderColor = '', 1500);
    return;
  }

  // Switch screens
  document.getElementById('lobby-screen').style.display = 'none';
  document.getElementById('studio-screen').style.display = 'flex';

  // Set badges
  document.getElementById('active-room-badge').textContent = `Room: ${roomCode}`;
  document.getElementById('user-badge-name').textContent = displayName;

  // Load initial data
  await loadInitialTranscripts();

  // Set up 2-second database polling loop for instant sync across devices
  setInterval(syncTranscripts, 2000);
}

// ── Load Transcripts ────────────────────────────────────────
async function loadInitialTranscripts() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from('meeting_transcripts_live')
      .select('*')
      .eq('room_id', roomCode)
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (data) {
      localTranscripts = data;
      renderTranscripts();
      updateSpeakersList();
    }
  } catch (err) {
    console.error('Failed to load initial transcripts:', err);
  }
}

// ── Database Polling Sync Loop ─────────────────────────────
async function syncTranscripts() {
  if (!supabase || !roomCode) return;
  try {
    const { data, error } = await supabase
      .from('meeting_transcripts_live')
      .select('*')
      .eq('room_id', roomCode)
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (data && JSON.stringify(data) !== JSON.stringify(localTranscripts)) {
      localTranscripts = data;
      renderTranscripts();
      updateSpeakersList();
    }
  } catch (err) {
    console.error('Failed to sync transcripts:', err);
  }
}

// ── Render Transcripts Feed ─────────────────────────────────
function renderTranscripts() {
  const container = document.getElementById('transcript-stream-container');
  if (!container) return;

  const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 60;
  container.innerHTML = '';

  if (localTranscripts.length === 0) {
    container.innerHTML = `<div class="empty-state">No spoken records yet. Click "Start Transcribing" to speak...</div>`;
    return;
  }

  localTranscripts.forEach(item => {
    const bubble = document.createElement('div');
    bubble.className = 'transcript-bubble';

    // Different colors for different speakers
    const speakerColors = ['#60a5fa', '#34d399', '#f472b6', '#fbbf24', '#a78bfa', '#2dd4bf'];
    const speakerHash = Math.abs(item.speaker.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
    const textColor = speakerColors[speakerHash % speakerColors.length];

    bubble.innerHTML = `
      <div class="bubble-meta">
        <span class="bubble-speaker" style="color: ${textColor}">${escapeHTML(item.speaker)}</span>
        <span class="bubble-time">${escapeHTML(item.timestamp)}</span>
      </div>
      <div class="bubble-text">${escapeHTML(item.text)}</div>
    `;
    container.appendChild(bubble);
  });

  if (wasAtBottom) {
    container.scrollTop = container.scrollHeight;
  }
}

// ── Update Speaker Directory List ───────────────────────────
function updateSpeakersList() {
  const container = document.getElementById('speakers-list-container');
  if (!container) return;

  // Extract unique speaker names
  const speakers = new Set();
  speakers.add(displayName); // Always include current user
  localTranscripts.forEach(item => {
    if (item.speaker) speakers.add(item.speaker);
  });

  container.innerHTML = '';

  speakers.forEach(name => {
    const card = document.createElement('div');
    card.className = 'speaker-card';
    if (name === activeSpeakerName) {
      card.classList.add('active-speaker');
    }

    const initials = name.substring(0, 2).toUpperCase();

    card.innerHTML = `
      <div class="speaker-info">
        <div class="speaker-avatar">${escapeHTML(initials)}</div>
        <span class="speaker-name">${escapeHTML(name)}</span>
      </div>
      <div class="speaker-indicator">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>
        </svg>
      </div>
    `;
    container.appendChild(card);
  });
}

// ── Speech-to-Text Recognition Logic ───────────────────────
function toggleTranscription() {
  const btn = document.getElementById('btn-toggle-mic');
  const btnText = document.getElementById('btn-mic-text');
  const statusIndicator = document.querySelector('.status-indicator');
  const statusText = document.getElementById('transcription-status-label');

  if (isTranscribing) {
    // STOP
    isTranscribing = false;
    if (btn) btn.classList.remove('active');
    if (btnText) btnText.textContent = 'Start Transcribing';
    if (statusIndicator) statusIndicator.classList.remove('recording');
    if (statusText) statusText.textContent = 'Mic Standby';

    if (recognition) {
      recognition.stop();
      recognition = null;
    }
  } else {
    // START
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Your browser does not support Speech Recognition. Please use Google Chrome.');
      return;
    }

    isTranscribing = true;
    if (btn) btn.classList.add('active');
    if (btnText) btnText.textContent = 'Stop Transcribing';
    if (statusIndicator) statusIndicator.classList.add('recording');
    if (statusText) statusText.textContent = 'Listening...';

    // Request Mic Hardware Permission
    navigator.mediaDevices.getUserMedia({ audio: true }).then(() => {
      recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = async (event) => {
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            const finalSpeech = chunk.trim();
            if (!finalSpeech) continue;

            const timeLabel = formatTime();

            // Clear interim bubble
            const interimEl = document.getElementById('interim-transcription-bubble');
            if (interimEl) interimEl.remove();

            // 1. Save to Supabase
            try {
              if (supabase) {
                await supabase.from('meeting_transcripts_live').insert({
                  room_id: roomCode,
                  speaker: displayName,
                  text: finalSpeech,
                  timestamp: timeLabel
                });
              }
            } catch (err) {
              console.error('Error writing speech segment:', err);
            }

            // 2. Trigger instant local rendering
            await syncTranscripts();

          } else {
            interimText += chunk;
          }
        }

        // Render interim feedback (glowing speaking state preview)
        if (interimText.trim()) {
          triggerSpeakingState(displayName);
          renderInterimBubble(displayName, interimText);
        }
      };

      recognition.onend = () => {
        if (isTranscribing && recognition) {
          try { recognition.start(); } catch (_) {}
        }
      };

      recognition.start();
      console.log('[OxiqAI Voice] Web Speech Recognition engine active.');
    }).catch(err => {
      console.error('[OxiqAI Voice] Microphone access was denied:', err);
      alert('Microphone access denied. Please click the camera/mic icon in the URL bar to allow access.');
      isTranscribing = false;
      if (btn) btn.classList.remove('active');
      if (btnText) btnText.textContent = 'Start Transcribing';
      if (statusIndicator) statusIndicator.classList.remove('recording');
      if (statusText) statusText.textContent = 'Mic Standby';
    });
  }
}

// ── Glowing Active Speaker State Triggers ──────────────────
function triggerSpeakingState(speakerName) {
  activeSpeakerName = speakerName;
  updateSpeakersList();

  if (speakingTimer) clearTimeout(speakingTimer);
  speakingTimer = setTimeout(() => {
    activeSpeakerName = '';
    updateSpeakersList();
    const interimEl = document.getElementById('interim-transcription-bubble');
    if (interimEl) interimEl.remove();
  }, 4000);
}

// ── Render Typing/Speaking Preview Bubble ───────────────────
function renderInterimBubble(speaker, text) {
  const container = document.getElementById('transcript-stream-container');
  if (!container) return;

  let interimEl = document.getElementById('interim-transcription-bubble');
  if (!interimEl) {
    interimEl = document.createElement('div');
    interimEl.id = 'interim-transcription-bubble';
    interimEl.className = 'transcript-bubble';
    interimEl.style.cssText = 'border-left-color: #a78bfa; font-style: italic; background: rgba(255,255,255,0.01);';
    container.appendChild(interimEl);
  }

  interimEl.innerHTML = `
    <div class="bubble-meta">
      <span class="bubble-speaker" style="color: #c084fc;">${escapeHTML(speaker)} (Speaking...)</span>
      <span class="bubble-time">Live</span>
    </div>
    <div class="bubble-text" style="color: #e2e8f0;">${escapeHTML(text)}</div>
  `;
  container.scrollTop = container.scrollHeight;
}

// ── Copy Share Invitation link ─────────────────────────────
function copyInviteLink() {
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
  navigator.clipboard.writeText(inviteUrl).then(() => {
    const btn = document.getElementById('btn-copy-invite');
    if (btn) {
      const origHtml = btn.innerHTML;
      btn.innerHTML = '✔️ Invite Link Copied!';
      btn.style.background = '#10b981';
      btn.style.color = '#fff';
      setTimeout(() => {
        btn.innerHTML = origHtml;
        btn.style.background = '';
        btn.style.color = '';
      }, 2000);
    }
  });
}

// ── Leave Studio ──────────────────────────────────────────
function leaveStudio() {
  if (confirm('Are you sure you want to leave the Speech Studio?')) {
    window.location.reload();
  }
}
