# OxiqAI Speech-to-Text - Transcription Only App

A lightweight, serverless real-time shared transcription workspace.

## 🚀 Key Features
* **Built-in Speech-to-Text (STT):** Uses the browser's native Web Speech API (`SpeechRecognition` interface).
* **Accent Optimization:** Localized for Indian English (`en-IN`) speech patterns.
* **Instant Collaboration:** Converts spoken voice into text and synchronizes the transcripts globally in real-time.
* **Database Backend:** Synced securely via Supabase.

---

## 🛠️ Tech Stack & Architecture
* **Frontend:** Vanilla HTML, CSS, JavaScript (using `@supabase/supabase-js` SDK).
* **Backend:** Serverless (Supabase / Postgres + PostgREST).
* **Operation Cost:** **$0** (uses native browser-based STT, bypassing costly API gateways like Whisper or Google Cloud Speech).

---

## 📂 Code Walkthrough (For Developers)
* **Frontend Entry:** `index.html` (UI and layouts)
* **Style System:** `style.css` (Glassmorphic dark-theme styling)
* **Speech & Sync Controller:** `app.js` 
  * Look at `recognition = new SpeechRecognition()` for transcription setup.
  * Look at `supabase.from('meeting_transcripts_live').insert(...)` to see how text is committed to the database backend.
  * Look at `syncTranscripts()` to see how text lines are polled in real-time to sync across other user sessions.
