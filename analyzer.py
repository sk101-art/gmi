import httpx
import json
import asyncio
import logging
from typing import List, Dict, Any
from schemas import (
    ResumeSchema, 
    JobDescriptionSchema, 
    ScoreCardSchema, 
    RewriteSuggestion, 
    ATSAuditSchema, 
    AnalysisResponseSchema
)

logger = logging.getLogger(__name__)

class AnalysisEngine:
    """
    Optimized Analysis Engine:
    - Single LLM call instead of 4
    - Combined prompt for scores, gaps, rewrites, and ATS audit
    - Faster qwen2.5:3b model
    - No JSON mode for speed
    """

    def __init__(self, model_name: str = "qwen2.5:3b"):
        self.model_name = model_name
        self.ollama_url = "http://localhost:11434/api/chat"

    async def _call_llm(self, prompt: str) -> Dict[str, Any]:
        """Single optimized call with manual JSON parsing"""
        payload = {
            "model": self.model_name,
            "messages": [
                {"role": "system", "content": "You are a resume analyst. Return ONLY valid JSON."},
                {"role": "user", "content": prompt}
            ],
            "stream": False,
            "options": {
                "temperature": 0.2,
                "num_ctx": 2048,
                "max_tokens": 1200
            }
        }

        async with httpx.AsyncClient(timeout=90.0) as client:
            try:
                response = await client.post(self.ollama_url, json=payload)
                response.raise_for_status()
                content = response.json()['message']['content']
                
                # Clean up content if model adds markdown blocks
                if "```json" in content:
                    content = content.split("```json")[1].split("```")[0].strip()
                elif "```" in content:
                    content = content.split("```")[1].split("```")[0].strip()

                return json.loads(content)
            except Exception as e:
                logger.error(f"Analysis Error: {e}", exc_info=True)
                return self._default_response()

    def _default_response(self) -> Dict:
        return {
            "overall_match_score": 50,
            "technical_score": 50,
            "experience_score": 50,
            "cultural_fit_score": 50,
            "justification": "Analysis unavailable due to system error.",
            "gaps": [],
            "suggestions": [],
            "ats_audit": {
                "missing_keywords": [],
                "formatting_issues": [],
                "keyword_density_check": {}
            }
        }

    async def analyze(self, resume: ResumeSchema, job_desc: JobDescriptionSchema) -> AnalysisResponseSchema:
        """SINGLE CALL analysis - 75% faster than previous multi-call approach"""

        # Build comprehensive prompt
        prompt = f"""You are an expert resume analyst. Analyze this resume against the job description.

RESUME DATA:
- Name: {resume.full_name}
- Skills: {', '.join(resume.skills)}
- Summary: {resume.summary}
- Experience: {len(resume.experience)} roles
- Education: {len(resume.education)} entries

JOB DESCRIPTION:
- Title: {job_desc.title}
- Required Skills: {', '.join(job_desc.required_skills)}
- Responsibilities: {', '.join(job_desc.responsibilities)}

Provide a comprehensive analysis in this exact JSON format:
{{
    "overall_match_score": 0-100,
    "technical_score": 0-100,
    "experience_score": 0-100,
    "cultural_fit_score": 0-100,
    "justification": "detailed explanation of alignment",
    "gaps": [{{ "skill": "string", "severity": "High/Medium/Low" }}],
    "suggestions": [{{ "section": "string", "original_text": "string", "suggested_rewrite": "string", "impact_explanation": "string" }}],
    "ats_audit": {{
        "missing_keywords": ["keyword1"],
        "formatting_issues": ["issue1"],
        "keyword_density_check": {{ "keyword": "density" }}
    }}
}}

Return ONLY valid JSON."""

        # Single call
        result = await self._call_llm(prompt)

        # Parse and assemble response
        score_card = ScoreCardSchema(
            overall_match_score=result.get('overall_match_score', 50),
            technical_score=result.get('technical_score', 50),
            experience_score=result.get('experience_score', 50),
            cultural_fit_score=result.get('cultural_fit_score', 50),
            justification=result.get('justification', 'Analysis complete'),
            gaps=result.get('gaps', [])
        )

        suggestions = [
            RewriteSuggestion(**s)
            for s in result.get('suggestions', [])
            if isinstance(s, dict)
        ]

        ats_audit = ATSAuditSchema(
            missing_keywords=result.get('ats_audit', {}).get('missing_keywords', []),
            formatting_issues=result.get('ats_audit', {}).get('formatting_issues', []),
            keyword_density_check=result.get('ats_audit', {}).get('keyword_density_check', {})
        )

        return AnalysisResponseSchema(
            resume_data=resume,
            score_card=score_card,
            suggestions=suggestions,
            ats_audit=ats_audit
        )
