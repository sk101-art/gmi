import re
import json
import hashlib
import httpx
import asyncio
from typing import Dict, Any, List, Optional
from datetime import datetime
from schemas import ResumeSchema, ExperienceSchema, EducationSchema

class ExtractionEngine:
    """
    Optimized for SPEED:
    - Single LLM call instead of 5
    - Hybrid regex + LLM (fast path first)
    - Reduced context (1024 vs 4096)
    - No JSON mode (faster generation)
    - Response caching
    """

    def __init__(self, model_name: str = "qwen2.5:3b"):
        self.model_name = model_name
        self.ollama_url = "http://localhost:11434/api/chat"
        self.cache = {}
        self._setup_regex_patterns()

    def _setup_regex_patterns(self):
        """Precompiled regex for ultra-fast extraction"""
        self.patterns = {
            'email': re.compile(r'[\w.-]+@[\w.-]+\.\w+'),
            'phone': re.compile(r'(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}'),
            'linkedin': re.compile(r'linkedin\.com/in/[\w-]+'),
            'github': re.compile(r'github\.com/[\w-]+'),
            'year': re.compile(r'(19|20)\d{2}'),
            'degree': re.compile(r'(B\.S\.|M\.S\.|Ph\.D\.|Bachelor|Master|Doctorate)'),
        }

    def segment_sections(self, content: List[Dict[str, Any]]) -> Dict[str, str]:
        """Identifies boundaries using metadata + keyword matching."""
        sections = {
            "contact_info": "",
            "summary": "",
            "skills": "",
            "experience": "",
            "education": "",
            "misc": ""
        }
        current_section = "contact_info"
        patterns = {
            "summary": re.compile(r"summary|objective|profile|about me", re.I),
            "skills": re.compile(r"skills|competencies|technologies|stack|expertise", re.I),
            "experience": re.compile(r"experience|employment|work history|professional background", re.I),
            "education": re.compile(r"education|academic|certification", re.I)
        }
        for item in content:
            text = item['text']
            is_header = item.get('is_heading', False) or item.get('is_bold', False)
            if is_header:
                for sec, regex in patterns.items():
                    if regex.search(text):
                        current_section = sec
                        break
            sections[current_section] += text + "\n"
        return sections

    def _regex_extract_contact(self, text: str) -> Dict[str, Any]:
        """Fast path: regex-only contact extraction"""
        email_match = self.patterns['email'].search(text)
        phone_match = self.patterns['phone'].search(text)
        linkedin_match = self.patterns['linkedin'].search(text)
        github_match = self.patterns['github'].search(text)

        # Try to extract name (first non-email line)
        lines = [l.strip() for l in text.split('\n') if l.strip()]
        name = "Unknown"
        for line in lines:
            if not self.patterns['email'].search(line) and not self.patterns['phone'].search(line) and len(line) < 50:
                name = line
                break

        links = {}
        if linkedin_match: links['linkedin'] = linkedin_match.group()
        if github_match: links['github'] = github_match.group()

        return {
            'full_name': name,
            'email': email_match.group() if email_match else "",
            'phone': phone_match.group() if phone_match else "",
            'links': links
        }

    def _regex_extract_skills(self, text: str) -> List[str]:
        """Fast path: simple skill extraction"""
        if not text:
            return []

        # Split by common delimiters
        skills = re.split(r'[,;\n•·]', text)

        # Clean and filter
        cleaned = []
        for skill in skills:
            skill = skill.strip()
            # Filter: 2-30 chars, alphanumeric
            if 2 <= len(skill) <= 30 and re.match(r'^[\w\s+-]+$', skill):
                cleaned.append(skill)

        return list(set(cleaned))[:30]  # Dedupe and limit

    async def _call_llm(self, prompt: str, max_tokens: int = 1000) -> Dict[str, Any]:
        """Optimized LLM call - no JSON mode, reduced context"""

        # Check cache first
        cache_key = hashlib.md5(prompt.encode()).hexdigest()
        if cache_key in self.cache:
            return self.cache[cache_key]

        payload = {
            "model": self.model_name,
            "messages": [
                {"role": "system", "content": "You are a resume parser. Return ONLY valid JSON."},
                {"role": "user", "content": prompt}
            ],
            "stream": False,
            # REMOVED: "format": "json" - this was slowing us down!
            "options": {
                "temperature": 0.1,
                "num_ctx": 2048,  # Optimized for speed
                "max_tokens": max_tokens
            }
        }

        async with httpx.AsyncClient(timeout=60.0) as client:
            try:
                response = await client.post(self.ollama_url, json=payload)
                response.raise_for_status()
                content = response.json()['message']['content']

                # Clean up content if model adds markdown blocks
                if "```json" in content:
                    content = content.split("```json")[1].split("```")[0].strip()
                elif "```" in content:
                    content = content.split("```")[1].split("```")[0].strip()

                # Parse JSON manually (faster than forcing JSON mode)
                result = json.loads(content)

                # Cache result
                self.cache[cache_key] = result
                return result

            except Exception as e:
                print(f"LLM Error: {e}")
                return {}

    async def extract_structured_data(self, sections: Dict[str, str]) -> ResumeSchema:
        """
        HYBRID EXTRACTION:
        1. Try fast regex extraction first
        2. If incomplete, use single LLM call
        """

        # FAST PATH: Regex extraction
        contact = self._regex_extract_contact(sections.get('contact_info', ''))
        skills = self._regex_extract_skills(sections.get('skills', ''))

        # Check if we have enough from regex (placeholder logic, usually we want LLM for experience/education)
        # But we'll still call LLM for full extraction as requested in Phase 2.1
        
        # SINGLE-PASS Extraction logic from Phase 2.1
        combined = self._combine_sections(sections)

        llm_result = await self._call_llm(f"""You are a resume parser. Extract structured data from this resume.

Return JSON with this exact structure:
{{
    "full_name": "string",
    "email": "string",
    "phone": "string",
    "links": {{"linkedin": "url", "github": "url"}},
    "summary": "string",
    "skills": ["skill1", "skill2"],
    "experience": [
        {{
            "company": "string",
            "role": "string",
            "start_date": "YYYY-MM",
            "end_date": "YYYY-MM or Present",
            "description": ["bullet1", "bullet2"],
            "technologies": ["tech1"]
        }}
    ],
    "education": [
        {{
            "institution": "string",
            "degree": "string",
            "field_of_study": "string",
            "graduation_year": "YYYY"
        }}
    ]
}}

Resume Text:
{combined}

Return ONLY valid JSON.""", max_tokens=1500)

        # Merge regex results with LLM if LLM failed some basic fields
        full_name = llm_result.get('full_name') or contact.get('full_name', 'Unknown')
        email = llm_result.get('email') or contact.get('email', '')
        phone = llm_result.get('phone') or contact.get('phone', '')
        llm_skills = llm_result.get('skills', [])
        final_skills = list(set(llm_skills + skills))[:40]

        return ResumeSchema(
            full_name=full_name,
            email=email,
            phone=phone,
            links=llm_result.get('links', contact.get('links', {})),
            summary=llm_result.get('summary', sections.get('summary', '')),
            skills=final_skills,
            experience=[ExperienceSchema(**e) for e in llm_result.get('experience', []) if isinstance(e, dict)],
            education=[EducationSchema(**e) for e in llm_result.get('education', []) if isinstance(e, dict)],
            detected_language="en"
        )

    def _combine_sections(self, sections: Dict) -> str:
        """Combine sections with clear delimiters"""
        return f"""
CONTACT: {sections.get('contact_info', '')}
SUMMARY: {sections.get('summary', '')}
SKILLS: {sections.get('skills', '')}
EXPERIENCE: {sections.get('experience', '')}
EDUCATION: {sections.get('education', '')}
"""
