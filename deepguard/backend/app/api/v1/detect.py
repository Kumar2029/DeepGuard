from fastapi import APIRouter, File, UploadFile
from typing import Dict, Any
import uuid
import random

router = APIRouter()

# In-memory dictionary to mock database job state tracking for prototyping
MOCK_JOBS_DB: Dict[str, Dict[str, Any]] = {}

@router.post("/upload")
async def process_analysis(file: UploadFile = File(...)):
    """
    Mock endpoint to simulate receiving a media file and triggering a Celery ML pipeline.
    """
    job_id = f"JOB-{uuid.uuid4().hex[:6].upper()}"
    
    # Store initial state
    MOCK_JOBS_DB[job_id] = {
        "status": "processing",
        "file_name": file.filename,
        "progress": 0
    }
    
    return {"job_id": job_id, "status": "processing"}

@router.get("/status/{job_id}")
async def get_status(job_id: str):
    """
    Mock endpoint to check the analysis status and return deepfake probability scores.
    """
    job = MOCK_JOBS_DB.get(job_id)
    if not job:
        return {"error": "Job not found"}, 404
        
    # Simulate processing progression
    if job["status"] == "processing":
        job["progress"] += random.randint(10, 30)
        
        if job["progress"] >= 100:
            job["progress"] = 100
            job["status"] = "completed"
            
            # Generate random realistic mock results for UI
            is_fake = random.choice([True, False])
            job["result"] = {
                "assessment": "FAKE" if is_fake else "GENUINE",
                "overall_score": round(random.uniform(75, 99) if is_fake else random.uniform(1, 15), 1),
                "visual_score": round(random.uniform(80, 99) if is_fake else random.uniform(1, 10), 1),
                "audio_score": round(random.uniform(70, 99) if is_fake else random.uniform(1, 12), 1),
            }
            
    return job
