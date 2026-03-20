"""
FamilyGuard AI – Voice Processing Service
Speech-to-text and text-to-speech utilities.
"""
import os
import io
import logging
import tempfile
from typing import Optional

logger = logging.getLogger(__name__)


def transcribe_audio(audio_bytes: bytes, mime_type: str = "audio/wav") -> str:
    """
    Transcribe audio bytes to text using Google Speech Recognition.
    Falls back to Gemini multimodal if the standard SR fails.
    """
    try:
        import speech_recognition as sr

        recognizer = sr.Recognizer()
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        with sr.AudioFile(tmp_path) as source:
            audio_data = recognizer.record(source)

        # Try Google Web Speech API (free, no key needed)
        text = recognizer.recognize_google(audio_data)
        logger.info(f"Transcribed audio: {text}")
        return text

    except Exception as e:
        logger.warning(f"Standard SR failed: {e}. Attempting Gemini transcription.")
        return _transcribe_with_gemini(audio_bytes, mime_type)


def _transcribe_with_gemini(audio_bytes: bytes, mime_type: str) -> str:
    """Use Gemini to transcribe audio when standard SR is unavailable."""
    try:
        import google.generativeai as genai
        api_key = os.getenv("GEMINI_API_KEY", "")
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-1.5-flash")

        audio_part = {"mime_type": mime_type, "data": audio_bytes}
        response = model.generate_content([
            "Transcribe the following audio accurately. Return ONLY the transcription text, nothing else.",
            audio_part
        ])
        return response.text.strip()
    except Exception as e:
        logger.error(f"Gemini transcription also failed: {e}")
        return ""


def text_to_speech(text: str, lang: str = "en") -> Optional[bytes]:
    """
    Convert text to speech bytes using gTTS.
    Returns MP3 bytes or None if unavailable.
    """
    try:
        from gtts import gTTS
        tts = gTTS(text=text, lang=lang, slow=False)
        mp3_buffer = io.BytesIO()
        tts.write_to_fp(mp3_buffer)
        mp3_buffer.seek(0)
        return mp3_buffer.read()
    except Exception as e:
        logger.error(f"TTS failed: {e}")
        return None
