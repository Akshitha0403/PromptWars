"""
FamilyGuard AI – Database Layer
Uses a simple JSON-file-backed database for local development.
"""
import os
import json
import logging
from pathlib import Path
from typing import List, Optional, Dict, Any

logger = logging.getLogger(__name__)


# ── SQLite JSON fallback ──────────────────────────────────────────────────────
class Database:
    """
    Simple JSON-file-backed database. Each collection is stored as a dictionary 
    inside a single JSON file.
    """
    def __init__(self):
        self.db_path = Path(os.getenv("SQLITE_DB_PATH", "./familyguard.db"))
        self.db_path = self.db_path.with_suffix(".json")
        self._data: Dict[str, Dict[str, Any]] = {}
        self._load()
        logger.info(f"📁 Using local JSON database at {self.db_path}")

    def _load(self):
        if self.db_path.exists():
            try:
                with open(self.db_path, "r") as f:
                    self._data = json.load(f)
            except Exception:
                self._data = {}
        else:
            self._data = {}

    def _save(self):
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.db_path, "w") as f:
            json.dump(self._data, f, indent=2, default=str)

    # ── Collection ops ────────────────────────────────────────────────────────

    def get_all(self, collection: str) -> List[Dict]:
        return list(self._data.get(collection, {}).values())

    def get_one(self, collection: str, doc_id: str) -> Optional[Dict]:
        return self._data.get(collection, {}).get(doc_id)

    def create(self, collection: str, doc_id: str, data: Dict) -> Dict:
        if collection not in self._data:
            self._data[collection] = {}
        self._data[collection][doc_id] = data
        self._save()
        return data

    def update(self, collection: str, doc_id: str, data: Dict) -> Optional[Dict]:
        if collection not in self._data or doc_id not in self._data[collection]:
            return None
        self._data[collection][doc_id].update(data)
        self._save()
        return self._data[collection][doc_id]

    def delete(self, collection: str, doc_id: str) -> bool:
        if collection in self._data and doc_id in self._data[collection]:
            del self._data[collection][doc_id]
            self._save()
            return True
        return False


# Singleton
_db_instance: Optional[Database] = None

def get_db() -> Database:
    global _db_instance
    if _db_instance is None:
        _db_instance = Database()
    return _db_instance
