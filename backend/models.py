"""
FamilyGuard AI – Pydantic Models
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import uuid


def gen_id() -> str:
    return str(uuid.uuid4())


# ── Family Member ─────────────────────────────────────────────────────────────

class Allergy(BaseModel):
    name: str
    severity: str = "moderate"  # mild | moderate | severe | life-threatening
    notes: Optional[str] = None


class MedicalCondition(BaseModel):
    name: str
    diagnosed_year: Optional[int] = None
    medications: List[str] = []
    notes: Optional[str] = None


class EmergencyContact(BaseModel):
    name: str
    phone: str
    relationship: str


class FamilyMemberCreate(BaseModel):
    name: str
    age: int
    relationship: str  # self | spouse | child | parent | sibling | other
    blood_group: Optional[str] = None
    allergies: List[Allergy] = []
    medical_conditions: List[MedicalCondition] = []
    dietary_restrictions: List[str] = []   # vegetarian | vegan | gluten-free | halal | kosher
    medications: List[str] = []
    emergency_contact: Optional[EmergencyContact] = None
    avatar_emoji: Optional[str] = "👤"
    notes: Optional[str] = None


class FamilyMember(FamilyMemberCreate):
    id: str = Field(default_factory=gen_id)
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


class FamilyMemberUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    relationship: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[List[Allergy]] = None
    medical_conditions: Optional[List[MedicalCondition]] = None
    dietary_restrictions: Optional[List[str]] = None
    medications: Optional[List[str]] = None
    emergency_contact: Optional[EmergencyContact] = None
    avatar_emoji: Optional[str] = None
    notes: Optional[str] = None


# ── Analysis ──────────────────────────────────────────────────────────────────

class MemberRiskAssessment(BaseModel):
    member_id: str
    member_name: str
    risk_level: str           # safe | caution | danger | critical
    risk_score: int           # 0-100
    triggered_allergies: List[str] = []
    triggered_conditions: List[str] = []
    dietary_conflicts: List[str] = []
    recommendations: List[str] = []
    emergency_actions: List[str] = []
    detailed_explanation: str


class ProductNutrition(BaseModel):
    calories: Optional[str] = None
    protein: Optional[str] = None
    carbohydrates: Optional[str] = None
    fat: Optional[str] = None
    sugar: Optional[str] = None
    sodium: Optional[str] = None
    fiber: Optional[str] = None


class ProductAnalysisResult(BaseModel):
    product_name: str
    brand: Optional[str] = None
    ingredients: List[str] = []
    allergens_detected: List[str] = []
    nutrition: Optional[ProductNutrition] = None
    additives: List[str] = []
    health_claims: List[str] = []
    overall_health_score: int  # 0-100
    member_assessments: List[MemberRiskAssessment] = []
    general_warnings: List[str] = []
    safe_for_general_public: bool = True
    image_url: Optional[str] = None
    analysis_timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ── Voice / Text Query ────────────────────────────────────────────────────────

class VoiceQueryRequest(BaseModel):
    transcript: str
    target_member_ids: Optional[List[str]] = None  # empty = all members


class VoiceQueryResponse(BaseModel):
    transcript: str
    response: str
    relevant_members: List[str] = []
    action_items: List[str] = []
    urgency: str = "normal"  # normal | high | emergency


# ── Health Insights ───────────────────────────────────────────────────────────

class HealthInsight(BaseModel):
    member_id: str
    member_name: str
    weekly_tips: List[str] = []
    foods_to_avoid: List[str] = []
    foods_to_include: List[str] = []
    supplements_suggested: List[str] = []
    lifestyle_recommendations: List[str] = []
    generated_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ── Emergency ─────────────────────────────────────────────────────────────────

class EmergencyRequest(BaseModel):
    member_id: str
    exposure_type: str   # e.g., "ingested peanuts", "bee sting"
    symptoms: List[str] = []


class EmergencyResponse(BaseModel):
    member_id: str
    member_name: str
    severity: str        # low | moderate | high | life-threatening
    immediate_actions: List[str]
    call_ambulance: bool
    epipen_required: bool
    medications_to_administer: List[str]
    hospital_info: str
    do_not_do: List[str]
