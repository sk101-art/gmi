from database import SessionLocal, engine
import models
from auth import get_password_hash

def seed():
    models.Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    # 1. Create Recruiter
    if not db.query(models.User).filter(models.User.email == "recruiter@hireability.ai").first():
        recruiter = models.User(
            email="recruiter@hireability.ai",
            hashed_password=get_password_hash("password123"),
            full_name="Alex Recruiter",
            role="recruiter"
        )
        db.add(recruiter)

    # 2. Create Applicant
    if not db.query(models.User).filter(models.User.email == "applicant@hireability.ai").first():
        applicant = models.User(
            email="applicant@hireability.ai",
            hashed_password=get_password_hash("password123"),
            full_name="Sam Applicant",
            role="applicant"
        )
        db.add(applicant)
    
    # 2. Create Jobs
    jobs = [
        {
            "title": "Senior Backend Engineer",
            "company": "TechFlow",
            "location": "Remote",
            "job_type": "Full-time",
            "description": "We are looking for a Python expert with FastAPI and Distributed Systems experience.",
            "required_skills": "Python,FastAPI,PostgreSQL,Docker,Redis"
        },
        {
            "title": "AI Research Scientist",
            "company": "Nexus AI",
            "location": "San Francisco, CA",
            "job_type": "Full-time",
            "description": "Focus on LLM fine-tuning and retrieval-augmented generation.",
            "required_skills": "PyTorch,NLP,LLM,LangChain,VectorDB"
        }
    ]
    
    for job_data in jobs:
        if not db.query(models.Job).filter(models.Job.title == job_data["title"]).first():
            job = models.Job(**job_data)
            db.add(job)
            
    db.commit()
    db.close()
    print("Database seeded successfully.")

if __name__ == "__main__":
    seed()
