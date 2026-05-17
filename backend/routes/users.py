# backend/routes/users.py
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from database import models, database
from sqlalchemy import func
from pydantic import BaseModel
import pandas as pd
import io

router = APIRouter(prefix="/users", tags=["Users Directory"])

class UserUpdate(BaseModel):
    full_name: str
    department: str

# UPDATE MY PROFILE
@router.put("/me")
def update_user_profile(
    update_data: UserUpdate, 
    db: Session = Depends(database.get_db)
):
    return {
        "status": "success",
        "message": "Profile update received."
    }

@router.get("/students")
def get_all_students(db: Session = Depends(database.get_db)):
    students = db.query(models.User).filter(
        models.User.role == "student"
    ).order_by(models.User.created_at.desc()).limit(200).all()
    
    results = []
    
    for user in students:
        profile = db.query(models.Student).filter(models.Student.user_id == user.id).first()
        
        if profile:
            latest_pred = db.query(models.Prediction).filter(models.Prediction.student_id == profile.id).order_by(models.Prediction.predicted_at.desc()).first()
            latest_rec = db.query(models.PerformanceSnapshot).filter(models.PerformanceSnapshot.student_id == profile.id).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()
            
            results.append({
                "enrollment_no": user.enrollment_no,
                "full_name": user.full_name,
                "department": user.department,
                "latest_attendance": latest_rec.attendance_pct if latest_rec else 0,
                "latest_risk": latest_pred.risk_level if latest_pred else "LOW",
                "latest_grade": latest_pred.predicted_grade if latest_pred else "-"
            })
        else:
            results.append({
                "enrollment_no": user.enrollment_no,
                "full_name": user.full_name,
                "department": user.department,
                "latest_attendance": 0, "latest_risk": "LOW", "latest_grade": "-"
            })
            
    return results

@router.get("/all")
def get_every_system_user(db: Session = Depends(database.get_db)):
    all_users = db.query(models.User).order_by(models.User.created_at.desc()).limit(200).all()
    
    results = []
    for u in all_users:
        results.append({
            "id": u.enrollment_no if u.enrollment_no else u.email,
            "name": u.full_name,
            "role": u.role,
            "dept": u.department if u.department else "System",
            "status": "Active"
        })
        
    return results

@router.get("/download-report")
def download_student_report(db: Session = Depends(database.get_db)):
    students = db.query(models.User).filter(
        models.User.role == "student"
    ).order_by(models.User.created_at.desc()).limit(1000).all()

    rows = []
    for user in students:
        profile = db.query(models.Student).filter(
            models.Student.user_id == user.id
        ).first()

        latest_snap = None
        latest_pred = None
        if profile:
            latest_snap = db.query(models.PerformanceSnapshot).filter(
                models.PerformanceSnapshot.student_id == profile.id
            ).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()

            latest_pred = db.query(models.Prediction).filter(
                models.Prediction.student_id == profile.id
            ).order_by(models.Prediction.predicted_at.desc()).first()

        if latest_snap and latest_snap.recorded_at:
            last_updated = latest_snap.recorded_at.strftime("%Y-%m-%d %H:%M")
        elif latest_pred and latest_pred.predicted_at:
            last_updated = latest_pred.predicted_at.strftime("%Y-%m-%d %H:%M")
        else:
            last_updated = ""

        rows.append({
            "Student Name":    user.full_name,
            "Enrollment No":   user.enrollment_no or "",
            "Attendance %":    latest_snap.attendance_pct if latest_snap else "",
            "Internal 1":      latest_snap.internal_1    if latest_snap else "",
            "Internal 2":      latest_snap.internal_2    if latest_snap else "",
            "Internal 3":      latest_snap.internal_3    if latest_snap else "",
            "CGPA":            latest_snap.past_cgpa     if latest_snap else "",
            "Predicted Grade": latest_pred.predicted_grade if latest_pred else "",
            "Risk Level":      latest_pred.risk_level    if latest_pred else "",
            "Trend":           latest_pred.trend         if latest_pred else "",
            "Last Updated":    last_updated,
        })

    df = pd.DataFrame(rows, columns=[
        "Student Name", "Enrollment No", "Attendance %",
        "Internal 1", "Internal 2", "Internal 3", "CGPA",
        "Predicted Grade", "Risk Level", "Trend", "Last Updated",
    ])

    buf = io.StringIO()
    df.to_csv(buf, index=False)
    buf.seek(0)

    return StreamingResponse(
        io.BytesIO(buf.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=\"students_report.csv\""},
    )


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(database.get_db)):
    total_students = db.query(models.User).filter(models.User.role == "student").count()
    total_faculty = db.query(models.User).filter(models.User.role == "teacher").count()

    high_risk = db.query(models.Prediction).filter(models.Prediction.risk_level == "HIGH").count()
    medium_risk = db.query(models.Prediction).filter(models.Prediction.risk_level == "MEDIUM").count()
    low_risk = db.query(models.Prediction).filter(models.Prediction.risk_level == "LOW").count()

    avg_attendance = db.query(func.avg(models.PerformanceSnapshot.attendance_pct)).scalar()
    safe_attendance = round(avg_attendance, 1) if avg_attendance else 0.0

    return {
        "kpis": {
            "total_students": total_students,
            "total_faculty": total_faculty,
            "average_attendance": safe_attendance,
            "system_health": 99.9
        },
        "risk_distribution": [
            {"name": "High Risk", "value": high_risk},
            {"name": "Medium Risk", "value": medium_risk},
            {"name": "Low Risk", "value": low_risk}
        ]
    }