"""
FamilyGuard AI – Gemini AI Service
Uses google-genai (new SDK, Python 3.14 compatible) for Vision & Text.
"""
import os
import json
import logging
import re
from typing import List, Optional
from PIL import Image
import io

logger = logging.getLogger(__name__)


def _get_client():
    """Create a google-genai client."""
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise ValueError("GEMINI_API_KEY is not set. Please add it to your .env file.")
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        return client
    except Exception as e:
        raise ValueError(f"Failed to initialize Gemini client: {e}")


def _generate(prompt: str, image_bytes: Optional[bytes] = None) -> str:
    """Generate a response from Gemini, optionally with an image."""
    client = _get_client()
    from google import genai
    from google.genai import types

    contents = []
    if image_bytes:
        pil_image = Image.open(io.BytesIO(image_bytes))
        contents.append(pil_image)
    contents.append(prompt)

    response = client.models.generate_content(
        model="gemini-2.0-flash",
        contents=contents,
    )
    return response.text


def _safe_json(text: str) -> dict:
    """Extract JSON from Gemini's markdown-wrapped responses."""
    text = re.sub(r"```(?:json)?", "", text).strip().rstrip("`").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group())
            except Exception:
                pass
        logger.warning("Could not parse JSON from Gemini; returning raw text.")
        return {"raw_response": text}


def analyze_product_image(image_bytes: bytes, family_members: list) -> dict:
    """Analyze a product image and return a complete safety report."""
    family_context = _build_family_context(family_members)

    prompt = f"""
You are FamilyGuard AI, a medical-grade food safety expert. Analyze this product image.

FAMILY CONTEXT:
{family_context}

Perform a comprehensive analysis and return ONLY valid JSON (no markdown, no extra text):
{{
  "product_name": "string",
  "brand": "string or null",
  "ingredients": ["list of identified ingredients"],
  "allergens_detected": ["nuts, dairy, gluten, soy, eggs, shellfish, fish, sesame, etc."],
  "nutrition": {{
    "calories": "string or null",
    "protein": "string or null",
    "carbohydrates": "string or null",
    "fat": "string or null",
    "sugar": "string or null",
    "sodium": "string or null",
    "fiber": "string or null"
  }},
  "additives": ["preservatives, food dyes, artificial sweeteners, etc."],
  "health_claims": ["e.g. low fat, no added sugar"],
  "overall_health_score": 0,
  "general_warnings": ["any general health warnings"],
  "safe_for_general_public": true,
  "member_assessments": [
    {{
      "member_id": "member id",
      "member_name": "member name",
      "risk_level": "safe",
      "risk_score": 0,
      "triggered_allergies": [],
      "triggered_conditions": [],
      "dietary_conflicts": [],
      "recommendations": [],
      "emergency_actions": [],
      "detailed_explanation": "2-3 sentence personalized explanation"
    }}
  ]
}}

For EVERY family member in the context, generate one member_assessment. Be medically accurate.
risk_level must be one of: safe, caution, danger, critical.
overall_health_score and risk_score are integers 0-100.
"""

    text = _generate(prompt, image_bytes)
    return _safe_json(text)


def process_voice_query(transcript: str, family_members: list) -> dict:
    """Answer a health question with family context."""
    family_context = _build_family_context(family_members)

    prompt = f"""
You are FamilyGuard AI, a caring family health assistant.

FAMILY CONTEXT:
{family_context}

USER QUERY: "{transcript}"

Respond with ONLY valid JSON:
{{
  "transcript": "{transcript.replace('"', '')}",
  "response": "Your helpful, warm response here.",
  "relevant_members": ["member names this is most relevant to"],
  "action_items": ["concrete actions the family should take"],
  "urgency": "normal"
}}

urgency must be one of: normal, high, emergency.
If the query mentions an emergency (reaction, poisoning, chest pain), set urgency to emergency.
"""

    text = _generate(prompt)
    result = _safe_json(text)
    result["transcript"] = transcript
    return result


def generate_health_insights(member: dict) -> dict:
    """Generate personalized weekly health tips for a family member."""
    prompt = f"""
You are FamilyGuard AI, a preventive health specialist. Generate insights for this family member.

MEMBER PROFILE:
{json.dumps(member, indent=2, default=str)}

Return ONLY valid JSON:
{{
  "member_id": "{member.get('id', '')}",
  "member_name": "{member.get('name', '')}",
  "weekly_tips": ["5 personalized, actionable health tips"],
  "foods_to_avoid": ["specific foods to avoid given their conditions"],
  "foods_to_include": ["beneficial foods for their health profile"],
  "supplements_suggested": ["supplements with disclaimer to consult doctor"],
  "lifestyle_recommendations": ["exercise, sleep, stress management tips"]
}}
"""

    text = _generate(prompt)
    result = _safe_json(text)
    result["member_id"] = member.get("id", "")
    result["member_name"] = member.get("name", "")
    return result


def generate_emergency_plan(member: dict, exposure_type: str, symptoms: list) -> dict:
    """Generate emergency action plan."""
    prompt = f"""
You are a medical emergency AI. Generate an action plan.

PATIENT: {member.get('name')}, Age: {member.get('age')}
ALLERGIES: {[a.get('name', '') for a in member.get('allergies', [])]}
CONDITIONS: {[c.get('name', '') for c in member.get('medical_conditions', [])]}
MEDICATIONS: {member.get('medications', [])}
BLOOD_GROUP: {member.get('blood_group', 'Unknown')}
EXPOSURE: {exposure_type}
SYMPTOMS: {symptoms}

Return ONLY valid JSON:
{{
  "member_id": "{member.get('id', '')}",
  "member_name": "{member.get('name', '')}",
  "severity": "moderate",
  "immediate_actions": ["ordered list of actions RIGHT NOW"],
  "call_ambulance": false,
  "epipen_required": false,
  "medications_to_administer": ["specific medications if known"],
  "hospital_info": "What to tell the hospital",
  "do_not_do": ["things to AVOID"]
}}

severity must be one of: low, moderate, high, life-threatening.
call_ambulance and epipen_required must be true or false (boolean).
Be medically precise. Always recommend professional help for serious situations.
"""

    text = _generate(prompt)
    return _safe_json(text)


def _build_family_context(family_members: list) -> str:
    if not family_members:
        return "No family members registered yet."
    lines = []
    for m in family_members:
        allergies = ", ".join(
            [f"{a.get('name')} ({a.get('severity')})" for a in m.get("allergies", [])]
        )
        conditions = ", ".join([c.get("name") for c in m.get("medical_conditions", [])])
        meds = ", ".join(m.get("medications", []))
        diet = ", ".join(m.get("dietary_restrictions", []))
        lines.append(
            f"- {m.get('name')} (ID:{m.get('id','')}, Age:{m.get('age')}, {m.get('relationship')})\n"
            f"  Allergies: {allergies or 'None'}\n"
            f"  Conditions: {conditions or 'None'}\n"
            f"  Medications: {meds or 'None'}\n"
            f"  Diet restrictions: {diet or 'None'}\n"
            f"  Blood: {m.get('blood_group', 'Unknown')}"
        )
    return "\n".join(lines)
