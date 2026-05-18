# routes/ai_assist.py
from fastapi import APIRouter
from pydantic import BaseModel
from vector_store import get_study_context

router = APIRouter(prefix="/ai", tags=["AI Assistance"])

class Query(BaseModel):
    topic: str

@router.post("/recommend-study")
async def recommend_study(data: Query):
    results = get_study_context(data.topic)
    if results['documents']:
        return {
            "subject": results['metadatas'][0][0]['subject'],
            "context": results['documents'][0][0]
        }
    return {"message": "No specific context found."}