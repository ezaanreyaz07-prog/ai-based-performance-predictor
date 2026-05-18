# backend/routes/study_plan.py
import os
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import models, database
from vector_store import collection

router = APIRouter(prefix="/study-plan", tags=["Study Plan Generator"])


def _build_context(student, record, pred, cgpa_history):
    lines = [
        "Student Performance Summary:",
        f"- Internal Assessment 1: {record.internal_1 or 0}/30",
        f"- Internal Assessment 2: {record.internal_2 or 0}/30",
        f"- Internal Assessment 3: {record.internal_3 or 0}/30",
        f"- Attendance: {record.attendance_pct or 0}%",
        f"- Assignment Completion: {record.assignment_completion or 0}%",
        f"- Backlogs: {record.num_backlogs or 0}",
        f"- Study Hours per Week: {record.study_hours or 0}",
    ]
    if pred:
        lines += [
            f"- Predicted Grade: {pred.predicted_grade}",
            f"- Risk Level: {pred.risk_level}",
            f"- Academic Trend: {pred.trend or 'stable'}",
        ]
    if cgpa_history:
        vals = [str(h.cgpa) for h in cgpa_history]
        lines.append(f"- CGPA History (semester-wise): {', '.join(vals)}")
        if len(vals) >= 2:
            last, prev = float(vals[-1]), float(vals[-2])
            direction = "improving" if last > prev else "declining" if last < prev else "stable"
            lines.append(f"- CGPA Trend: {direction}")
    return "\n".join(lines)


def _identify_weaknesses(record, pred):
    weak = []
    if record.internal_1 and record.internal_1 < 15:
        weak.append("Internal Assessment 1 fundamentals")
    if record.internal_2 and record.internal_2 < 15:
        weak.append("Internal Assessment 2 core concepts")
    if record.internal_3 and record.internal_3 < 15:
        weak.append("Internal Assessment 3 advanced topics")
    if record.attendance_pct and record.attendance_pct < 75:
        weak.append("consistent class attendance")
    if record.assignment_completion and record.assignment_completion < 60:
        weak.append("assignment completion discipline")
    if not weak:
        weak = ["advanced problem solving", "exam strategy and time management"]
    return weak


def _fallback_plan(weaknesses, docs):
    labels = [
        "Week 1 — Day 1", "Week 1 — Day 2",
        "Week 2 — Day 1", "Week 2 — Day 2",
        "Week 3 — Day 1", "Week 3 — Day 2",
        "Week 4 — Day 1", "Week 4 — Day 2",
    ]
    plan = []
    for i, day_label in enumerate(labels):
        focus = weaknesses[i % len(weaknesses)]
        doc = docs[i % len(docs)]
        plan.append({
            "id": f"day-{i + 1}",
            "day": day_label,
            "focus": focus.title(),
            "tasks": [
                {"id": f"t{i * 2 + 1}", "title": f"Study: {doc[:80]}...", "time": "45 mins", "done": False},
                {"id": f"t{i * 2 + 2}", "title": f"Practice problems on {focus}", "time": "60 mins", "done": False},
            ],
        })
    return plan


@router.get("/generate/{enrollment_no}")
def generate_study_plan(enrollment_no: str, db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(
        (models.User.enrollment_no == enrollment_no) | (models.User.email == enrollment_no)
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")

    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="No student profile found for this user.")

    record = db.query(models.PerformanceSnapshot)\
        .filter(models.PerformanceSnapshot.student_id == student.id)\
        .order_by(models.PerformanceSnapshot.recorded_at.desc()).first()
    if not record:
        raise HTTPException(status_code=400, detail="No performance data available to analyze.")

    pred = db.query(models.Prediction)\
        .filter(models.Prediction.student_id == student.id)\
        .order_by(models.Prediction.predicted_at.desc()).first()

    cgpa_history = db.query(models.CGPAHistory)\
        .filter(models.CGPAHistory.student_id == student.id)\
        .order_by(models.CGPAHistory.semester_number).all()

    performance_summary = {
        "attendance": round(record.attendance_pct or 0, 1),
        "internal_1": round(record.internal_1 or 0, 1),
        "internal_2": round(record.internal_2 or 0, 1),
        "internal_3": round(record.internal_3 or 0, 1),
        "assignment_completion": round(record.assignment_completion or 0, 1),
        "backlogs": record.num_backlogs or 0,
        "predicted_grade": pred.predicted_grade if pred else "-",
        "risk_level": pred.risk_level if pred else "LOW",
        "trend": pred.trend if pred else "stable",
        "cgpa": round(student.current_cgpa or 0, 2),
    }

    weaknesses = _identify_weaknesses(record, pred)
    context_str = _build_context(student, record, pred, cgpa_history)

    # ChromaDB RAG
    try:
        rag_query = f"Study strategies and resources for: {', '.join(weaknesses)}. {context_str[:400]}"
        results = collection.query(query_texts=[rag_query], n_results=5)
        docs = results["documents"][0]
    except Exception as e:
        print(f"ChromaDB Error: {e}")
        docs = [
            "Review core data structures and algorithmic complexity.",
            "Practice normalization and SQL query optimization.",
            "Study object-oriented design patterns and SOLID principles.",
            "Work through past exam papers under timed conditions.",
            "Create concept maps linking all major syllabus topics.",
        ]

    # Groq API path
    groq_key = os.environ.get("GROQ_API_KEY", "")
    if groq_key and groq_key != "your_groq_api_key_here":
        try:
            from groq import Groq
            client = Groq(api_key=groq_key)

            rag_context = "\n\n".join(f"[Resource {i + 1}]: {d}" for i, d in enumerate(docs))
            system_prompt = (
                "You are an academic advisor. Based on the student's actual performance data and the relevant "
                "study materials provided, create a specific, actionable 4-week study plan. "
                "Return ONLY valid JSON — an array of exactly 8 objects (2 per week). Each object must have:\n"
                '{"id":"day-N","day":"Week X — Day Y","focus":"Topic","tasks":['
                '{"id":"tN","title":"Specific task","time":"X mins","done":false}]}\n'
                "Each day must have 2-3 tasks. Be specific to the student's weak areas. No prose, only JSON."
            )
            user_msg = (
                f"Student Data:\n{context_str}\n\n"
                f"Identified weak areas: {', '.join(weaknesses)}\n\n"
                f"Relevant study materials:\n{rag_context}"
            )

            chat = client.chat.completions.create(
                model="llama-3.1-8b-instant",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_msg},
                ],
                temperature=0.7,
                max_tokens=2000,
            )
            raw = chat.choices[0].message.content.strip()
            if raw.startswith("```"):
                parts = raw.split("```")
                raw = parts[1] if len(parts) > 1 else parts[0]
                if raw.startswith("json"):
                    raw = raw[4:]
            plan = json.loads(raw.strip())
            if not isinstance(plan, list):
                raise ValueError("Groq API returned non-array JSON")
            return {"performance_summary": performance_summary, "study_plan": plan}
        except Exception as e:
            print(f"Groq Error (falling back to ChromaDB plan): {e}")

    # Fallback plan
    plan = _fallback_plan(weaknesses, docs)
    return {"performance_summary": performance_summary, "study_plan": plan}
