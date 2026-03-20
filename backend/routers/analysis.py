"""
FamilyGuard AI – Product Analysis & Voice Query Router
"""
import io
import logging
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, Form
from fastapi.responses import Response

from backend.models import VoiceQueryRequest, VoiceQueryResponse, ProductAnalysisResult
from backend.database import get_db, Database
from backend.services import gemini_service, voice_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/analyze", tags=["Analysis"])

FAMILY_COLLECTION = "family_members"
ANALYSIS_COLLECTION = "product_analyses"
MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10 MB


def _get_all_members(db: Database) -> list:
    return db.get_all(FAMILY_COLLECTION)


@router.post("/image")
async def analyze_product_image(
    file: UploadFile = File(...),
    db: Database = Depends(get_db),
):
    """
    Upload a product/food image. Returns Gemini Vision's ingredient analysis
    and per-family-member safety assessment.
    """
    # Validate content type
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image (JPEG, PNG, WEBP, etc.)")

    image_bytes = await file.read()
    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=413, detail="Image too large. Max 10 MB.")

    family_members = _get_all_members(db)

    try:
        result = gemini_service.analyze_product_image(image_bytes, family_members)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Image analysis failed: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

    # Persist analysis to DB
    from datetime import datetime
    import uuid
    analysis_id = str(uuid.uuid4())
    result["id"] = analysis_id
    if "analysis_timestamp" not in result:
        result["analysis_timestamp"] = datetime.utcnow().isoformat()
    db.create(ANALYSIS_COLLECTION, analysis_id, result)

    return result


@router.post("/voice")
async def analyze_voice_query(
    audio: UploadFile = File(None),
    transcript: str = Form(None),
    db: Database = Depends(get_db),
):
    """
    Accept either an audio file (WAV/MP3/OGG) OR a pre-transcribed text string.
    Returns AI-powered family health guidance.
    """
    family_members = _get_all_members(db)

    if transcript:
        final_transcript = transcript.strip()
    elif audio:
        audio_bytes = await audio.read()
        final_transcript = voice_service.transcribe_audio(audio_bytes, audio.content_type or "audio/wav")
        if not final_transcript:
            raise HTTPException(status_code=422, detail="Could not transcribe audio. Please try again or type your question.")
    else:
        raise HTTPException(status_code=400, detail="Provide either 'audio' file or 'transcript' text.")

    try:
        result = gemini_service.process_voice_query(final_transcript, family_members)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Voice query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Query failed: {str(e)}")

    return result


@router.post("/text")
async def analyze_text_query(
    body: VoiceQueryRequest,
    db: Database = Depends(get_db),
):
    """
    Text-based health question with family context. Same as voice but no audio needed.
    """
    family_members = _get_all_members(db)
    if body.target_member_ids:
        family_members = [m for m in family_members if m.get("id") in body.target_member_ids]

    try:
        result = gemini_service.process_voice_query(body.transcript, family_members)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Text query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Query failed: {str(e)}")

    return result


@router.get("/history")
async def get_analysis_history(db: Database = Depends(get_db)):
    """Return list of all past product analyses."""
    return db.get_all(ANALYSIS_COLLECTION)


@router.post("/tts")
async def text_to_speech_endpoint(body: dict):
    """Convert text to MP3 audio and return it."""
    text = body.get("text", "")
    if not text:
        raise HTTPException(status_code=400, detail="No text provided.")
    mp3_bytes = voice_service.text_to_speech(text)
    if not mp3_bytes:
        raise HTTPException(status_code=503, detail="TTS service unavailable.")
    return Response(content=mp3_bytes, media_type="audio/mpeg")
