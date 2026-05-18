# backend/routes/predict.py
from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.orm import Session
from database import models, database
from pydantic import BaseModel
import numpy as np
import json
from datetime import datetime, timedelta

router = APIRouter(prefix="/predict", tags=["AI Prediction Engine"])

class StudentData(BaseModel):
    enrollment_no: str
    attendance_percentage: float
    internal_mark_1: float
    internal_mark_2: float
    internal_mark_3: float
    past_semester_cgpa: float
    study_hours_per_week: float
    num_backlogs: int
    assignment_completion: float

@router.post("/generate")
async def run_prediction(data: StudentData, request: Request, db: Session = Depends(database.get_db)):
    # 1. Fetch or Create Student Profile
    user = db.query(models.User).filter(models.User.enrollment_no == data.enrollment_no).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")

    student_profile = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    if not student_profile:
        # Create a basic profile if it doesn't exist yet
        student_profile = models.Student(
            user_id=user.id, 
            roll_number=data.enrollment_no, 
            semester=1, 
            current_cgpa=data.past_semester_cgpa
        )
        db.add(student_profile)
        db.commit()
        db.refresh(student_profile)
    else:
        # Update their global CGPA
        student_profile.current_cgpa = data.past_semester_cgpa
        db.commit()

    # 2. THE COLD START FIX (Freshmen)
    adjusted_cgpa = 7.0 if data.past_semester_cgpa <= 0.0 else data.past_semester_cgpa
    
    # 3. AI INFERENCE (ANN)
    try:
        ann_model = request.app.state.ann_model
        scaler = request.app.state.scaler
        encoder = request.app.state.encoder
        
        # The exact 8 features your model expects
        features = np.array([[
            data.attendance_percentage, data.internal_mark_1, data.internal_mark_2, 
            data.internal_mark_3, adjusted_cgpa, data.study_hours_per_week, 
            data.num_backlogs, data.assignment_completion
        ]])
        
        pred_probs = ann_model.predict(scaler.transform(features), verbose=0)
        predicted_grade = encoder.inverse_transform([np.argmax(pred_probs, axis=1)[0]])[0]
        confidence = float(np.max(pred_probs) * 100)
    except AttributeError:
         # Fallback if the model isn't loaded properly
         predicted_grade = "C"
         confidence = 75.0
         
    risk = "HIGH" if predicted_grade in ["F", "D"] else "MEDIUM" if predicted_grade == "C" else "LOW"

    # 4. CRITICAL FIX: SAVE PERFORMANCE SNAPSHOT
    # This is what the student dashboard needs to render the numbers!
    snapshot = models.PerformanceSnapshot(
        student_id=student_profile.id,
        attendance_pct=data.attendance_percentage,
        internal_1=data.internal_mark_1, 
        internal_2=data.internal_mark_2, 
        internal_3=data.internal_mark_3,
        past_cgpa=adjusted_cgpa, 
        study_hours=data.study_hours_per_week,
        num_backlogs=data.num_backlogs, 
        assignment_completion=data.assignment_completion,
        student_notes="Requires monitoring." if risk == "HIGH" else "Performing well."
    )
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)

    # 5. XAI GENERATION (SHAP DeepExplainer)
    student_features_dict = {
        'attendance_percentage': data.attendance_percentage,
        'internal_mark_1': data.internal_mark_1,
        'internal_mark_2': data.internal_mark_2,
        'internal_mark_3': data.internal_mark_3,
        'past_semester_cgpa': adjusted_cgpa,
        'study_hours_per_week': data.study_hours_per_week,
        'num_backlogs': data.num_backlogs,
        'assignment_completion': data.assignment_completion,
    }
    try:
        xai_data = request.app.state.shap_explainer.explain_prediction(student_features_dict)
    except Exception as e:
        print(f"⚠️ SHAP explanation failed: {e}")
        xai_data = []

    # 6. CRITICAL FIX: SAVE PREDICTION
    # This connects the AI output to the snapshot we just saved
    ai_prediction = models.Prediction(
        student_id=student_profile.id,
        record_id=snapshot.id,
        predicted_grade=str(predicted_grade),
        risk_level=risk,
        confidence_score=round(confidence, 2),
        trend="Declining" if risk == "HIGH" else "Stable",
        sentiment="Negative/At-Risk" if risk == "HIGH" else "Positive/On-Track",
        xai_factors=json.dumps(xai_data)
    )
    db.add(ai_prediction)
    db.commit()
    
    # 7. ALERT FATIGUE SHIELD
    if risk == "HIGH":
        seven_days_ago = datetime.now() - timedelta(days=7)
        existing_alert = db.query(models.Alert).filter(
            models.Alert.student_id == student_profile.id,
            models.Alert.priority == "HIGH",
            models.Alert.created_at >= seven_days_ago
        ).first()
        
        if not existing_alert:
            alert = models.Alert(student_id=student_profile.id, prediction_id=ai_prediction.id, alert_type="Academic Warning", message=f"Student projected to score {predicted_grade}. Immediate intervention required.", priority="HIGH")
            db.add(alert)
            db.commit()

    return {
        "student_name": user.full_name,
        "record_id": snapshot.id,
        "predicted_grade": predicted_grade,
        "confidence_score": round(confidence, 2),
        "risk_level": risk,
        "xai_factors": xai_data,
    }

@router.get("/history/{enrollment_no}")
def get_history(enrollment_no: str, db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(
        (models.User.enrollment_no == enrollment_no) |
        (models.User.email == enrollment_no)
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail="Student not found")

    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()

    if not student:
        return {"student_name": user.full_name, "latest_prediction": None, "latest_record": None, "history": []}

    latest_pred = db.query(models.Prediction).filter(
        models.Prediction.student_id == student.id
    ).order_by(models.Prediction.predicted_at.desc()).first()

    latest_rec = db.query(models.PerformanceSnapshot).filter(
        models.PerformanceSnapshot.student_id == student.id
    ).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()

    # Full chronological history for CGPA chart and XAI timeline
    all_records = db.query(models.Prediction, models.PerformanceSnapshot).join(
        models.PerformanceSnapshot, models.Prediction.record_id == models.PerformanceSnapshot.id
    ).filter(
        models.Prediction.student_id == student.id
    ).order_by(models.Prediction.predicted_at.asc()).all()

    history = [
        {
            "predicted_grade": p.predicted_grade,
            "risk_level": p.risk_level,
            "confidence_score": p.confidence_score,
            "xai_factors": p.xai_factors,
            "past_cgpa": s.past_cgpa,
            "predicted_at": p.predicted_at.isoformat() if p.predicted_at else None,
        }
        for p, s in all_records
    ]

    return {
        "student_name": user.full_name,
        "latest_prediction": {
            "predicted_grade": latest_pred.predicted_grade,
            "risk_level": latest_pred.risk_level,
            "confidence_score": latest_pred.confidence_score,
            "xai_factors": latest_pred.xai_factors,
            "trend": latest_pred.trend,
        } if latest_pred else None,
        "latest_record": {
            "attendance_pct": latest_rec.attendance_pct,
            "internal_1": latest_rec.internal_1,
            "internal_2": latest_rec.internal_2,
            "internal_3": latest_rec.internal_3,
            "past_cgpa": latest_rec.past_cgpa,
            "study_hours": latest_rec.study_hours,
        } if latest_rec else None,
        "history": history,
    }