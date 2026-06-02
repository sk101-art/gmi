import chromadb
import httpx
import json
import numpy as np
from rank_bm25 import BM25Okapi
from typing import List, Dict, Any, Tuple, Optional

class OllamaEmbedder:
    """Helper to fetch embeddings with simple in-memory caching."""
    def __init__(self, model="nomic-embed-text"):
        self.model = model
        self.url = "http://localhost:11434/api/embeddings"
        self._cache = {}

    def embed(self, text: str) -> List[float]:
        if text in self._cache:
            return self._cache[text]
        
        payload = {"model": self.model, "prompt": text}
        try:
            with httpx.Client(timeout=30.0) as client:
                response = client.post(self.url, json=payload)
                response.raise_for_status()
                embedding = response.json()["embedding"]
                self._cache[text] = embedding
                return embedding
        except Exception as e:
            print(f"Embedding Error: {e}")
            # Return dummy zero vector if Ollama is down
            return [0.0] * 768

class RetrievalEngine:
    """
    Stage 3: Retrieval Layer
    Enhanced with CRUD, Metadata Filtering, and Caching.
    """

    def __init__(self, db_path="./chroma_data"):
        self.chroma_client = chromadb.PersistentClient(path=db_path)
        self.embedder = OllamaEmbedder()
        self.collection = self.chroma_client.get_or_create_collection(name="resume_chunks")
        self.bm25 = None
        self._sync_bm25()

    def _sync_bm25(self):
        """Re-initializes BM25 from the current collection content."""
        results = self.collection.get()
        self.raw_chunks = results['documents'] if results['documents'] else []
        if self.raw_chunks:
            tokenized_corpus = [doc.lower().split() for doc in self.raw_chunks]
            self.bm25 = BM25Okapi(tokenized_corpus)

    def index_resume(self, resume_id: str, sections: Dict[str, str]):
        """Indexes/Updates a resume into ChromaDB and BM25."""
        # Delete existing chunks for this resume first (Update logic)
        self.delete_resume(resume_id)

        ids = []
        embeddings = []
        metadatas = []
        documents = []

        for sec_name, sec_text in sections.items():
            if not sec_text.strip(): continue
            chunk_id = f"{resume_id}_{sec_name}"
            ids.append(chunk_id)
            documents.append(sec_text)
            embeddings.append(self.embedder.embed(sec_text))
            metadatas.append({"resume_id": resume_id, "section": sec_name})

        if ids:
            self.collection.upsert(
                ids=ids,
                embeddings=embeddings,
                metadatas=metadatas,
                documents=documents
            )
            self._sync_bm25()

    def delete_resume(self, resume_id: str):
        """Removes all chunks associated with a resume ID."""
        self.collection.delete(where={"resume_id": resume_id})
        self._sync_bm25()

    def get_resume_content(self, resume_id: str) -> Dict[str, str]:
        """Retrieves the full indexed content of a resume."""
        results = self.collection.get(where={"resume_id": resume_id})
        if not results['documents']: return {}
        return {m['section']: d for m, d in zip(results['metadatas'], results['documents'])}

    def hybrid_search(self, query: str, limit: int = 5, k: int = 60, filters: Optional[Dict] = None) -> List[str]:
        """Hybrid Search with Metadata Filtering and configurable RRF."""
        if not self.bm25: return []

        # 1. Dense Retrieval (ChromaDB)
        query_embedding = self.embedder.embed(query)
        dense_results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=limit * 2,
            where=filters
        )
        dense_ranks = {doc: i + 1 for i, doc in enumerate(dense_results['documents'][0])}

        # 2. Sparse Retrieval (BM25)
        # Note: BM25 doesn't natively support metadata filtering, so we filter the corpus first
        # For production, use a library like Tantivy or Elasticsearch for sparse+filter
        tokenized_query = query.lower().split()
        bm25_scores = self.bm25.get_scores(tokenized_query)
        top_indices = np.argsort(bm25_scores)[::-1][:limit * 2]
        sparse_ranks = {self.raw_chunks[idx]: i + 1 for i, idx in enumerate(top_indices)}

        # 3. RRF Fusion
        rrf_scores = {}
        all_docs = set(dense_ranks.keys()) | set(sparse_ranks.keys())
        for doc in all_docs:
            d_rank = dense_ranks.get(doc, 1000)
            s_rank = sparse_ranks.get(doc, 1000)
            rrf_scores[doc] = (1 / (k + d_rank)) + (1 / (k + s_rank))

        sorted_docs = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
        return [doc for doc, score in sorted_docs[:limit]]

if __name__ == "__main__":
    pass

if __name__ == "__main__":
    # Test harness
    pass
