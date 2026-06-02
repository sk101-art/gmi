import fitz  # PyMuPDF
from docx import Document
from typing import List, Dict, Any, Optional
import os
import pytesseract
from pdf2image import convert_from_path
import numpy as np

class IngestionEngine:
    """
    Stage 1: Ingestion Layer
    Enhanced with font-based heading detection, table extraction, and OCR fallback.
    """

    def __init__(self, tesseract_path: Optional[str] = None):
        if tesseract_path:
            pytesseract.pytesseract.tesseract_cmd = tesseract_path

    @staticmethod
    def _is_probably_scanned(page: fitz.Page) -> bool:
        """Heuristic to check if a page is scanned (mostly image, no text)."""
        text = page.get_text().strip()
        return len(text) < 50 and len(page.get_images()) > 0

    def extract_from_pdf(self, file_path: str) -> List[Dict[str, Any]]:
        """Extracts text, headings, and tables from PDF with OCR fallback."""
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        doc = fitz.open(file_path)
        content = []
        
        # 1. First pass: Regular text and Table extraction
        for page_num, page in enumerate(doc):
            # Check for scanned content
            if self._is_probably_scanned(page):
                content.extend(self._ocr_page(file_path, page_num))
                continue

            # Table extraction (PyMuPDF 1.21.0+)
            tabs = page.find_tables()
            table_rects = []
            for tab in tabs:
                table_rects.append(tab.bbox)
                table_data = tab.extract()
                if table_data:
                    content.append({
                        "text": f"TABLE DATA: {str(table_data)}",
                        "is_heading": False,
                        "is_table": True,
                        "source": "pdf"
                    })

            # Text block extraction with font metadata
            blocks = page.get_text("dict")["blocks"]
            for b in blocks:
                if "lines" not in b: continue
                
                # Skip blocks that are inside tables
                block_rect = fitz.Rect(b["bbox"])
                if any(block_rect.intersects(r) for r in table_rects):
                    continue

                block_text = ""
                max_font_size = 0
                is_bold = False
                
                for line in b["lines"]:
                    for span in line["spans"]:
                        span_text = span["text"].strip()
                        if span_text:
                            block_text += span_text + " "
                            max_font_size = max(max_font_size, span["size"])
                            if "bold" in span["font"].lower():
                                is_bold = True
                
                block_text = block_text.strip()
                if block_text:
                    # Heuristic: Header if font size > 12 or bold and short
                    is_heading = max_font_size > 12.5 or (is_bold and len(block_text) < 60)
                    
                    content.append({
                        "text": block_text,
                        "is_heading": is_heading,
                        "is_bold": is_bold,
                        "font_size": max_font_size,
                        "source": "pdf"
                    })
                    
        return content

    def _ocr_page(self, file_path: str, page_num: int) -> List[Dict[str, Any]]:
        """Performs OCR on a specific page of a PDF."""
        # Note: poppler must be installed for pdf2image on Windows
        images = convert_from_path(file_path, first_page=page_num+1, last_page=page_num+1)
        content = []
        for img in images:
            text = pytesseract.image_to_string(img)
            if text.strip():
                content.append({
                    "text": text.strip(),
                    "is_heading": False,
                    "is_ocr": True,
                    "source": "pdf_ocr"
                })
        return content

    def extract_from_docx(self, file_path: str) -> List[Dict[str, Any]]:
        """Extracts text from DOCX preserving structural metadata."""
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        doc = Document(file_path)
        content = []
        
        for para in doc.paragraphs:
            text = para.text.strip()
            if not text:
                continue
                
            is_heading = para.style.name.startswith('Heading')
            is_bold = False
            if para.runs:
                real_runs = [run for run in para.runs if run.text.strip()]
                if real_runs:
                    is_bold = all(run.bold for run in real_runs)
            
            content.append({
                "text": text,
                "is_heading": is_heading,
                "is_bold": is_bold,
                "style": para.style.name,
                "source": "docx"
            })
            
        return content

    def parse(self, file_path: str) -> List[Dict[str, Any]]:
        """Orchestrates ingestion with multi-format support."""
        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".pdf":
            return self.extract_from_pdf(file_path)
        elif ext in [".docx", ".doc"]:
            return self.extract_from_docx(file_path)
        elif ext == ".txt":
            with open(file_path, 'r', encoding='utf-8') as f:
                return [{"text": f.read(), "source": "txt", "is_heading": False}]
        else:
            raise ValueError(f"Unsupported file extension: {ext}")

if __name__ == "__main__":
    pass
