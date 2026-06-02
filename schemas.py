from pydantic import BaseModel, Field, validator
from typing import List, Optional, Dict, Any
import dateparser

class ConfidenceModel(BaseModel):
    confidence: Optional[float] = 1.0
    extraction_method: Optional[str] = "llm"

class ExperienceSchema(ConfidenceModel):
    company: Optional[str] = "Unknown Company"
    role: Optional[str] = "Unknown Role"
    start_date: Optional[str] = "Unknown"
    end_date: Optional[str] = "Present"
    description: List[str] = Field(default_factory=list)
    technologies: List[str] = Field(default_factory=list)

    @validator('*', pre=True)
    def allow_none(cls, v):
        return v if v is not None else ""

    @validator('start_date', 'end_date', pre=True)
    def normalize_dates(cls, v):
        if not v or (isinstance(v, str) and v.lower() in ["present", "current", "now"]):
            return "Present"
        if not isinstance(v, str):
            return str(v)
        parsed = dateparser.parse(v)
        if parsed:
            return parsed.strftime("%Y-%m-%d")
        return v

class EducationSchema(ConfidenceModel):
    institution: Optional[str] = "Unknown Institution"
    degree: Optional[str] = "Unknown Degree"
    field_of_study: Optional[str] = "Unknown Field"
    graduation_year: Optional[str] = "Unknown"

    @validator('*', pre=True)
    def allow_none(cls, v):
        if v is None:
            return "Unknown"
        return v

class ResumeSchema(BaseModel):
    full_name: Optional[str] = "Unknown Candidate"
    email: Optional[str] = "Not Found"
    phone: Optional[str] = None
    links: Dict[str, str] = Field(default_factory=dict)
    summary: Optional[str] = "No summary provided"
    skills: List[str] = Field(default_factory=list)
    experience: List[ExperienceSchema] = Field(default_factory=list)
    education: List[EducationSchema] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    detected_language: Optional[str] = "en"

    @validator('*', pre=True)
    def allow_none(cls, v):
        return v if v is not None else ""

class JobDescriptionSchema(BaseModel):
    title: Optional[str] = "Unknown Job"
    company: Optional[str] = "Confidential"
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    responsibilities: List[str] = Field(default_factory=list)
    experience_level: Optional[str] = None

class ScoreCardSchema(BaseModel):
    overall_match_score: Optional[int] = 50
    technical_score: Optional[int] = 50
    experience_score: Optional[int] = 50
    cultural_fit_score: Optional[int] = 50
    justification: Optional[str] = "Analysis completed."
    gaps: List[Dict[str, Any]] = Field(default_factory=list)

class RewriteSuggestion(BaseModel):
    section: Optional[str] = "General"
    original_text: Optional[str] = ""
    suggested_rewrite: Optional[str] = ""
    impact_explanation: Optional[str] = ""

class ATSAuditSchema(BaseModel):
    missing_keywords: List[str] = Field(default_factory=list)
    formatting_issues: List[str] = Field(default_factory=list)
    keyword_density_check: Dict[str, Any] = Field(default_factory=dict)

class AnalysisResponseSchema(BaseModel):
    resume_id: Optional[str] = None
    resume_data: ResumeSchema = Field(default_factory=ResumeSchema)
    score_card: ScoreCardSchema = Field(default_factory=ScoreCardSchema)
    suggestions: List[RewriteSuggestion] = Field(default_factory=list)
    ats_audit: ATSAuditSchema = Field(default_factory=ATSAuditSchema)
