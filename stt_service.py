import sounddevice as sd
import numpy as np
import speech_recognition as sr
from supabase import create_client
import datetime
import time
import io
import wave
import sys
import ssl

# Bypass SSL Verification block for python network requests
ssl._create_default_https_context = ssl._create_unverified_context

# Initialize Supabase
SUPABASE_URL = "https://cbbkquksmgkfvezqspul.supabase.co"
SUPABASE_KEY = "sb_publishable_LUQNefdS-HV_TNSam2TNkg_nyd48iJ6"
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

ROOM_CODE = "design-sync"
SPEAKER_NAME = "Python Terminal"
SAMPLE_RATE = 16000  # Standard 16kHz audio for speech engines
CHUNK_DURATION = 6   # Capture in 6-second segments

def record_audio_segment(duration, fs):
    """Record audio from mic using sounddevice into a numpy array."""
    print(".", end="")
    sys.stdout.flush()
    # Record 1 channel (mono) 16-bit audio
    recording = sd.rec(int(duration * fs), samplerate=fs, channels=1, dtype='int16')
    sd.wait()  # Wait until the recording is finished
    return recording

def convert_to_wav_bytes(recording, fs):
    """Convert the numpy audio array to a standard WAV byte stream in memory."""
    wav_io = io.BytesIO()
    with wave.open(wav_io, 'wb') as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)  # 16-bit is 2 bytes
        wav_file.setframerate(fs)
        wav_file.writeframes(recording.tobytes())
    return wav_io.getvalue()

def start_stt_transcriber():
    recognizer = sr.Recognizer()
    
    # Verify input device is active
    devices = sd.query_devices()
    if not devices:
        print("Error: No microphone hardware detected on this PC.")
        sys.exit(1)
        
    print(f"\n[Python STT API] Active microphone: {sd.query_devices(kind='input')['name']}")
    print(f"Listening (en-IN) in {CHUNK_DURATION}s intervals. Start speaking now...")
    sys.stdout.flush()
    
    while True:
        try:
            # 1. Record audio segment
            audio_array = record_audio_segment(CHUNK_DURATION, SAMPLE_RATE)
            
            # Simple volume threshold check (don't process absolute silence)
            volume_level = np.abs(audio_array).mean()
            if volume_level < 50:  # Noise gate threshold
                continue
                
            # 2. Convert to WAV bytes in memory
            wav_bytes = convert_to_wav_bytes(audio_array, SAMPLE_RATE)
            
            # 3. Load audio bytes into SpeechRecognition
            with sr.AudioFile(io.BytesIO(wav_bytes)) as source:
                audio_segment = recognizer.record(source)
            
            # 4. Transcribe using Google Free Web API (locale: en-IN)
            transcribed_text = recognizer.recognize_google(audio_segment, language="en-IN")
            
            final_speech = transcribed_text.strip()
            if final_speech:
                time_label = datetime.datetime.now().strftime("%H:%M:%S")
                print(f"\n[{time_label}] {SPEAKER_NAME}: {final_speech}")
                sys.stdout.flush()
                
                # 5. Insert directly into Supabase
                supabase.table("meeting_transcripts_live").insert({
                    "room_id": ROOM_CODE,
                    "speaker": SPEAKER_NAME,
                    "text": final_speech,
                    "timestamp": time_label
                }).execute()
                
        except sr.UnknownValueError:
            # Could not understand segment (mumbled or silent)
            pass
        except sr.RequestError as e:
            print(f"\nNetwork error: {e}")
            sys.stdout.flush()
            time.sleep(2)
        except KeyboardInterrupt:
            print("\nStopping transcriber.")
            break
        except Exception as err:
            print(f"\nError: {err}")
            sys.stdout.flush()
            time.sleep(1)

if __name__ == "__main__":
    start_stt_transcriber()
