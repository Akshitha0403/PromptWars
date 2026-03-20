"""
FamilyGuard AI – Family Member CRUD Router
"""
from fastapi import APIRouter, HTTPException, Depends
from typing import List
from datetime import datetime

from backend.models import FamilyMember, FamilyMemberCreate, FamilyMemberUpdate
from backend.database import get_db, Database

router = APIRouter(prefix="/api/family", tags=["Family"])

COLLECTION = "family_members"


@router.get("/", response_model=List[dict])
async def list_family_members(db: Database = Depends(get_db)):
    """Retrieve all family members."""
    return db.get_all(COLLECTION)


@router.get("/{member_id}", response_model=dict)
async def get_family_member(member_id: str, db: Database = Depends(get_db)):
    """Retrieve a specific family member by ID."""
    member = db.get_one(COLLECTION, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")
    return member


@router.post("/", response_model=dict, status_code=201)
async def create_family_member(body: FamilyMemberCreate, db: Database = Depends(get_db)):
    """Add a new family member with their medical profile."""
    member = FamilyMember(**body.model_dump())
    data = member.model_dump()
    db.create(COLLECTION, member.id, data)
    return data


@router.put("/{member_id}", response_model=dict)
async def update_family_member(
    member_id: str,
    body: FamilyMemberUpdate,
    db: Database = Depends(get_db),
):
    """Update an existing family member's information."""
    existing = db.get_one(COLLECTION, member_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Family member not found")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.utcnow().isoformat()

    # Serialize nested pydantic objects
    for key, val in updates.items():
        if isinstance(val, list):
            updates[key] = [
                v.model_dump() if hasattr(v, "model_dump") else v for v in val
            ]

    updated = db.update(COLLECTION, member_id, updates)
    return updated


@router.delete("/{member_id}", status_code=204)
async def delete_family_member(member_id: str, db: Database = Depends(get_db)):
    """Remove a family member from the system."""
    success = db.delete(COLLECTION, member_id)
    if not success:
        raise HTTPException(status_code=404, detail="Family member not found")
    return None
