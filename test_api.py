from docx import Document
import requests
import json

def create_test_resume(path):
    doc = Document()
    doc.add_heading('John Doe', 0)
    doc.add_paragraph('john.doe@email.com | 123-456-7890 | LinkedIn: johndoe')
    
    doc.add_heading('Summary', level=1)
    doc.add_paragraph('Experienced Software Engineer specializing in Python and AI development.')
    
    doc.add_heading('Skills', level=1)
    doc.add_paragraph('Python, FastAPI, Docker, SQL, Machine Learning, Git')
    
    doc.add_heading('Experience', level=1)
    para = doc.add_paragraph()
    run = para.add_run('Senior Developer at Tech Corp (2020 - Present)')
    run.bold = True
    doc.add_paragraph('Developed high-performance APIs using FastAPI. Managed local AI deployments with Ollama.')
    
    doc.add_heading('Education', level=1)
    doc.add_paragraph('B.S. in Computer Science, University of Technology, 2019')
    
    doc.save(path)
    print(f"Test resume created at {path}")

def test_api():
    url = "http://localhost:8000/analyze"
    resume_path = "test_resume.docx"
    create_test_resume(resume_path)
    
    files = {'file': open(resume_path, 'rb')}
    data = {
        'jd_text': "Looking for a Senior Python Developer with experience in FastAPI, Docker, and AI. Must know Kubernetes.",
        'job_title': "Senior Python Developer"
    }
    
    print("Sending request to /analyze...")
    response = requests.post(url, files=files, data=data)
    
    if response.status_code == 200:
        print("✅ Analysis Successful!")
        report = response.json()
        print("\n--- SCORE CARD ---")
        print(json.dumps(report['score_card'], indent=2))
        
        print("\n--- ATS AUDIT ---")
        print(f"Missing Keywords: {report['ats_audit']['missing_keywords']}")
        
        print("\n--- SUGGESTIONS ---")
        for sug in report['suggestions']:
            print(f"- {sug['impact_explanation']}")
            
        return True
    else:
        print(f"❌ Analysis Failed: {response.status_code}")
        print(response.text)
        return False

if __name__ == "__main__":
    test_api()
