# backend/routes/study_plan.py
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import models, database
from vector_store import collection # Your local ChromaDB collection!

router = APIRouter(prefix="/study-plan", tags=["Study Plan Generator"])

@router.get("/generate/{enrollment_no}")
def generate_study_plan(enrollment_no: str, request: Request, db: Session = Depends(database.get_db)):
    # 1. Verify Student
    user = db.query(models.User).filter(models.User.enrollment_no == enrollment_no).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")
        
    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    
    # 2. Get their latest performance record to find weaknesses
    # CRITICAL FIX: Changed PerformanceRecord to PerformanceSnapshot to match models.py
    latest_record = db.query(models.PerformanceSnapshot)\
        .filter(models.PerformanceSnapshot.student_id == student.id)\
        .order_by(models.PerformanceSnapshot.recorded_at.desc())\
        .first()
        
    if not latest_record:
        raise HTTPException(status_code=400, detail="No performance data available to analyze.")

    # 3. IDENTIFY WEAKNESSES
    weaknesses = []
    # Using 15 out of 30 as a threshold for "weak"
    if latest_record.internal_1 and latest_record.internal_1 < 15: weaknesses.append("Database Management Systems")
    if latest_record.internal_2 and latest_record.internal_2 < 15: weaknesses.append("Operating Systems")
    if latest_record.internal_3 and latest_record.internal_3 < 15: weaknesses.append("Object Oriented Programming")
    
    if not weaknesses:
        weaknesses = ["Advanced Database Optimization", "System Architecture"] # If they are perfect, give them advanced topics
        
    # 4. QUERY THE LOCAL VECTOR DATABASE (ChromaDB)
    query_text = f"Explain the core concepts and practice problems for {' and '.join(weaknesses)}."
    
    try:
        results = collection.query(
            query_texts=[query_text],
            n_results=3 # Get the top 3 most relevant textbook chunks
        )
        retrieved_documents = results['documents'][0]
    except Exception as e:
        print(f"Vector DB Error: {e}")
        retrieved_documents = [
            "Review core data structures and normal forms.",
            "Analyze deadlock avoidance algorithms.",
            "Practice polymorphism and inheritance in Java."
        ]

    # 5. FORMAT INTO THE REACT 'INITIAL_PLAN' STRUCTURE
    dynamic_plan = [
        {
            "id": "day-1",
            "day": "Today",
            "focus": weaknesses[0] if len(weaknesses) > 0 else "General Review",
            "tasks": [
                {"id": "t1", "title": f"Review textbook excerpt: {retrieved_documents[0][:60]}...", "time": "45 mins", "done": False},
                {"id": "t2", "title": f"Complete practice problems for {weaknesses[0] if len(weaknesses) > 0 else 'Core Subjects'}", "time": "60 mins", "done": False}
            ]
        },
        {
            "id": "day-2",
            "day": "Tomorrow",
            "focus": weaknesses[1] if len(weaknesses) > 1 else "Practical Implementation",
            "tasks": [
                {"id": "t3", "title": f"Read Chapter summary: {retrieved_documents[1][:60]}...", "time": "45 mins", "done": False},
                {"id": "t4", "title": f"Write code simulating {weaknesses[1] if len(weaknesses) > 1 else 'concepts'}", "time": "90 mins", "done": False}
            ]
        },
        {
            "id": "day-3",
            "day": "Wednesday",
            "focus": "Synthesis & Testing",
            "tasks": [
                {"id": "t5", "title": "Take a timed mock quiz on all weak subjects", "time": "60 mins", "done": False},
                {"id": "t6", "title": f"Review final document: {retrieved_documents[2][:60]}...", "time": "30 mins", "done": False}
            ]
        }
    ]

    return {"status": "success", "study_plan": dynamic_plan}