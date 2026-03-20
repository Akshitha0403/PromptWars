"""
FamilyGuard AI – Local Development Server Launcher
Run with: python run.py
"""
import os
import sys

# Ensure we can import backend as a package
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

if __name__ == "__main__":
    import uvicorn
    from dotenv import load_dotenv
    load_dotenv()
    print("Starting FamilyGuard AI...")
    print("   API Docs: http://localhost:8000/api/docs")
    print("   App:      http://localhost:8000")
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", 8000)),
        reload=True,
        reload_dirs=["backend"],
    )
