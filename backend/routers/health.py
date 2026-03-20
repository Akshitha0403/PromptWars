"""
FamilyGuard AI – Health Insights & Emergency Router
"""
import logging
from fastapi import APIRouter, HTTPException, Depends

from backend.models import HealthInsight, EmergencyRequest, EmergencyResponse
from backend.database import get_db, Database
from backend.services import gemini_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/health", tags=["Health"])

FAMILY_COLLECTION = "family_members"


@router.get("/insights/{member_id}")
async def get_health_insights(member_id: str, db: Database = Depends(get_db)):
    """Generate personalized weekly health insights for a family member."""
    member = db.get_one(FAMILY_COLLECTION, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")

    try:
        result = gemini_service.generate_health_insights(member)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Health insights failed: {e}")
        raise HTTPException(status_code=500, detail=f"Could not generate insights: {e}")

    return result


@router.post("/emergency")
async def generate_emergency_plan(body: EmergencyRequest, db: Database = Depends(get_db)):
    """
    Generate an emergency action plan for a critical exposure event.
    E.g., if a child with a peanut allergy ingested something containing peanuts.
    """
    member = db.get_one(FAMILY_COLLECTION, body.member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")

    try:
        result = gemini_service.generate_emergency_plan(
            member, body.exposure_type, body.symptoms
        )
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Emergency plan failed: {e}")
        raise HTTPException(status_code=500, detail=f"Emergency plan failed: {e}")

    return result


@router.get("/summary")
async def get_family_summary(db: Database = Depends(get_db)):
    """Return a summary of all family members' health status."""
    members = db.get_all(FAMILY_COLLECTION)
    summary = []
    for m in members:
        total_allergies = len(m.get("allergies", []))
        critical_allergies = [
            a["name"] for a in m.get("allergies", [])
            if a.get("severity") in ("severe", "life-threatening")
        ]
        summary.append({
            "id": m.get("id"),
            "name": m.get("name"),
            "age": m.get("age"),
            "relationship": m.get("relationship"),
            "avatar_emoji": m.get("avatar_emoji", "👤"),
            "total_allergies": total_allergies,
            "critical_allergies": critical_allergies,
            "conditions_count": len(m.get("medical_conditions", [])),
            "medications_count": len(m.get("medications", [])),
        })
    return summary
