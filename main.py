import os
import shutil
import uuid
import datetime
import json
import logging
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, status, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from jose import jwt, JWTError

from database import engine, Base, get_db
import models
from auth import verify_password, get_password_hash, create_access_token, SECRET_KEY, ALGORITHM
from schemas import JobDescriptionSchema, AnalysisResponseSchema, ResumeSchema
from ingestion import IngestionEngine
from extraction import ExtractionEngine
from retrieval import RetrievalEngine
from analyzer import AnalysisEngine

# Initialize Database
Base.metadata.create_all(bind=engine)

# Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Rate Limiting
limiter = Limiter(key_func=get_remote_address)
app = FastAPI(
    title="HireAbility API",
    version="1.1.0",
    description="Professional AI Recruiting Platform API"
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auth Setup
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None: raise credentials_exception
    except JWTError: raise credentials_exception
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None: raise credentials_exception
    return user

# Initialize Engines
ingestion_engine = IngestionEngine()
extraction_engine = ExtractionEngine()
retrieval_engine = RetrievalEngine()
analysis_engine = AnalysisEngine()

TEMP_DIR = "./temp_uploads"
os.environ["NEXT_PUBLIC_API_URL"] = "http://localhost:8010"
os.makedirs(TEMP_DIR, exist_ok=True)

# --- PUBLIC ROUTES ---

@app.get("/")
async def health_check():
    return {"status": "online", "version": "1.1.0", "timestamp": datetime.datetime.now().isoformat()}

@app.post("/token")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}

# --- API V1 ROUTES ---

@app.get("/api/v1/jobs")
async def get_jobs(db: Session = Depends(get_db)):
    return db.query(models.Job).all()

@app.get("/api/v1/jobs/{job_id}")
async def get_job_detail(job_id: int, db: Session = Depends(get_db)):
    job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not job: raise HTTPException(status_code=404, detail="Job not found")
    return job

@app.post("/api/v1/jobs")
async def create_job(job: JobDescriptionSchema, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can post jobs")
    
    db_job = models.Job(
        title=job.title,
        company=job.company or "Confidential",
        location="Remote", # Default
        job_type="Full-time", # Default
        description=job.responsibilities[0] if job.responsibilities else "",
        required_skills=",".join(job.required_skills)
    )
    db.add(db_job)
    db.commit()
    db.refresh(db_job)
    return db_job

@app.post("/api/v1/apply", response_model=AnalysisResponseSchema)
@limiter.limit("5/minute")
async def apply_to_job(
    request: Request,
    file: UploadFile = File(...),
    job_id: int = Form(...),
    candidate_name: str = Form(...),
    candidate_email: str = Form(...),
    db: Session = Depends(get_db)
):
    """Apply to a job - uploads resume, analyzes, and creates application"""
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job: raise HTTPException(status_code=404, detail="Job not found")

    file_id = str(uuid.uuid4())
    temp_path = os.path.join(TEMP_DIR, f"{file_id}_{file.filename}")
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # 1. Extract and Parse
        raw_content = ingestion_engine.parse(temp_path)
        sections = extraction_engine.segment_sections(raw_content)
        resume_data = await extraction_engine.extract_structured_data(sections)

        # 2. Index for Search
        retrieval_engine.index_resume(file_id, sections)

        # 3. AI Analysis
        job_schema = JobDescriptionSchema(
            title=db_job.title,
            company=db_job.company,
            required_skills=db_job.required_skills.split(","),
            responsibilities=[db_job.description]
        )
        analysis_report = await analysis_engine.analyze(resume_data, job_schema)

        # 4. Save Application
        application = models.Application(
            job_id=job_id,
            resume_id=file_id,
            candidate_name=candidate_name,
            candidate_email=candidate_email,
            match_score=analysis_report.score_card.overall_match_score,
            analysis_json=analysis_report.model_dump_json(),
            resume_data_json=resume_data.model_dump_json()
        )
        db.add(application)
        db.commit()

        return {**analysis_report.model_dump(), "resume_id": file_id}

    except Exception as e:
        db.rollback()
        logger.error(f"Application Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(temp_path): os.remove(temp_path)

@app.get("/api/v1/jobs/{job_id}/applications")
async def get_job_applications(job_id: int, db: Session = Depends(get_db)):
    apps = db.query(models.Application).filter(
        models.Application.job_id == job_id
    ).order_by(models.Application.match_score.desc()).all()

    return [
        {
            "id": app.id,
            "job_id": app.job_id,
            "resume_id": app.resume_id,
            "candidate_name": app.candidate_name,
            "candidate_email": app.candidate_email,
            "match_score": app.match_score,
            "status": app.status,
            "created_at": app.created_at.isoformat(),
            "analysis": json.loads(app.analysis_json) if app.analysis_json else None,
            "resume_data": json.loads(app.resume_data_json) if app.resume_data_json else None
        }
        for app in apps
    ]

# --- STATUS MANAGEMENT ---

@app.put("/api/v1/applications/{application_id}/status")
async def update_application_status(
    application_id: int,
    new_status: str,
    db: Session = Depends(get_db)
):
    """Recruiter updates candidate status"""


    valid_statuses = ["applied", "under_review", "interview_scheduled", "rejected"]
    if new_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")

    app = db.query(models.Application).filter(models.Application.id == application_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    app.status = new_status
    db.commit()

    # Phase 5.1: Recruiter -> Applicant Notification (Mock email sending)
    if new_status == 'rejected':
        logger.info(f"EMAIL SENT TO {app.candidate_email}: Your application status has been updated to: Rejected.")
    elif new_status == 'interview_scheduled':
        logger.info(f"EMAIL SENT TO {app.candidate_email}: Interview Scheduled! Check your dashboard for details.")

    return {"id": app.id, "status": app.status, "message": f"Status updated to {new_status}"}

@app.post("/api/v1/analyze-only")
@limiter.limit("5/minute")
async def analyze_resume_only(
    request: Request,
    file: UploadFile = File(...),
    job_id: int = Form(...),
    db: Session = Depends(get_db)
):
    """Analyze resume for a job WITHOUT creating an application"""
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")

    file_id = str(uuid.uuid4())
    temp_path = os.path.join(TEMP_DIR, f"{file_id}_{file.filename}")
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Extract and Parse
        raw_content = ingestion_engine.parse(temp_path)
        sections = extraction_engine.segment_sections(raw_content)
        resume_data = await extraction_engine.extract_structured_data(sections)

        # AI Analysis
        job_schema = JobDescriptionSchema(
            title=db_job.title,
            company=db_job.company,
            required_skills=db_job.required_skills.split(","),
            responsibilities=[db_job.description]
        )
        analysis_report = await analysis_engine.analyze(resume_data, job_schema)

        return {
            "resume_id": file_id,
            "job_id": job_id,
            "job_title": db_job.title,
            "job_company": db_job.company,
            **analysis_report.model_dump()
        }

    except Exception as e:
        logger.error(f"Analysis Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

@app.get("/api/v1/my-applications")
async def get_my_applications(
    candidate_email: str,
    db: Session = Depends(get_db)
):
    """Get all applications for an applicant by email"""
    apps = db.query(models.Application).filter(
        models.Application.candidate_email == candidate_email
    ).order_by(models.Application.created_at.desc()).all()

    result = []
    for app in apps:
        job = db.query(models.Job).filter(models.Job.id == app.job_id).first()
        result.append({
            "id": app.id,
            "job_id": app.job_id,
            "job_title": job.title if job else "Unknown",
            "job_company": job.company if job else "Unknown",
            "resume_id": app.resume_id,
            "candidate_name": app.candidate_name,
            "candidate_email": app.candidate_email,
            "match_score": app.match_score,
            "status": app.status,
            "created_at": app.created_at.isoformat(),
            "analysis": json.loads(app.analysis_json) if app.analysis_json else None
        })

    return result

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8010)
