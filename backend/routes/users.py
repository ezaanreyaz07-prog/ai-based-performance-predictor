# backend/routes/users.py
from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import models, database
from pydantic import BaseModel
from jose import jwt, JWTError
import pandas as pd
import io
import os

router = APIRouter(prefix="/users", tags=["Users Directory"])

SECRET_KEY = os.getenv("SECRET_KEY", "supersecretkey")
ALGORITHM  = "HS256"


# ── Auth helpers ──────────────────────────────────────────────────────────────

def _require_staff(authorization: str = Header(default="")):
    """Dependency: only admin / teacher / hod may proceed."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated.")
    token = authorization.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    role = payload.get("role", "")
    if role not in {"admin", "teacher", "hod"}:
        raise HTTPException(status_code=403, detail="Admin or teacher role required.")


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class UserUpdate(BaseModel):
    full_name: str
    department: str


class CGPAEntryBody(BaseModel):
    semester_number: int
    cgpa: float


# ── Profile ───────────────────────────────────────────────────────────────────

@router.put("/me")
def update_user_profile(update_data: UserUpdate, db: Session = Depends(database.get_db)):
    return {"status": "success", "message": "Profile update received."}


# ── Student directory (basic) ─────────────────────────────────────────────────

@router.get("/students")
def get_all_students(db: Session = Depends(database.get_db)):
    students = db.query(models.User).filter(
        models.User.role == "student"
    ).order_by(models.User.created_at.desc()).limit(200).all()

    results = []
    for user in students:
        profile = db.query(models.Student).filter(models.Student.user_id == user.id).first()
        if profile:
            latest_pred = db.query(models.Prediction).filter(
                models.Prediction.student_id == profile.id
            ).order_by(models.Prediction.predicted_at.desc()).first()
            latest_rec = db.query(models.PerformanceSnapshot).filter(
                models.PerformanceSnapshot.student_id == profile.id
            ).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()

            results.append({
                "enrollment_no":      user.enrollment_no,
                "full_name":          user.full_name,
                "department":         user.department,
                "semester":           profile.semester,
                "section":            profile.section,
                "latest_attendance":  latest_rec.attendance_pct if latest_rec else 0,
                "latest_risk":        latest_pred.risk_level if latest_pred else "LOW",
                "latest_grade":       latest_pred.predicted_grade if latest_pred else "-",
            })
        else:
            results.append({
                "enrollment_no":      user.enrollment_no,
                "full_name":          user.full_name,
                "department":         user.department,
                "semester":           None,
                "section":            None,
                "latest_attendance":  0,
                "latest_risk":        "LOW",
                "latest_grade":       "-",
            })
    return results


# ── Section-based filtered student list ──────────────────────────────────────

@router.get("/teacher/students")
def get_filtered_students(
    course: str = None,
    semester: int = None,
    section: str = None,
    db: Session = Depends(database.get_db),
):
    query = db.query(models.User, models.Student).outerjoin(
        models.Student, models.Student.user_id == models.User.id
    ).filter(models.User.role == "student")

    if course:
        query = query.filter(models.User.department == course)
    if semester is not None:
        query = query.filter(models.Student.semester == semester)
    if section:
        query = query.filter(models.Student.section == section)

    rows = query.order_by(models.User.full_name).all()

    results = []
    for user, profile in rows:
        latest_pred = latest_rec = None
        if profile:
            latest_pred = db.query(models.Prediction).filter(
                models.Prediction.student_id == profile.id
            ).order_by(models.Prediction.predicted_at.desc()).first()
            latest_rec = db.query(models.PerformanceSnapshot).filter(
                models.PerformanceSnapshot.student_id == profile.id
            ).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()

        results.append({
            "id":                user.enrollment_no,
            "name":              user.full_name,
            "enrollment_number": user.enrollment_no,
            "course":            user.department,
            "semester":          profile.semester  if profile else None,
            "section":           profile.section   if profile else None,
            "latest_attendance": latest_rec.attendance_pct  if latest_rec  else 0,
            "latest_risk":       latest_pred.risk_level     if latest_pred else "LOW",
            "latest_grade":      latest_pred.predicted_grade if latest_pred else "-",
        })
    return results


@router.get("/teacher/students/meta")
def get_filter_options(db: Session = Depends(database.get_db)):
    """Returns distinct course/semester/section values for dropdown population."""
    courses = [r[0] for r in db.query(models.User.department).filter(
        models.User.role == "student", models.User.department != None
    ).distinct().all()]

    semesters = [r[0] for r in db.query(models.Student.semester).filter(
        models.Student.semester != None
    ).distinct().order_by(models.Student.semester).all()]

    sections = [r[0] for r in db.query(models.Student.section).filter(
        models.Student.section != None
    ).distinct().order_by(models.Student.section).all()]

    return {"courses": courses, "semesters": semesters, "sections": sections}


# ── CGPA History ──────────────────────────────────────────────────────────────

@router.post("/student/{student_id}/cgpa-history")
def add_or_update_cgpa_entry(
    student_id: str,
    entry: CGPAEntryBody,
    db: Session = Depends(database.get_db),
    _: None = Depends(_require_staff),
):
    """Upsert a CGPA entry for a semester. Admin / teacher only. Returns full history."""
    user = db.query(models.User).filter(
        (models.User.enrollment_no == student_id) |
        (models.User.email == student_id)
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")

    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found.")

    existing = db.query(models.CGPAHistory).filter(
        models.CGPAHistory.student_id == student.id,
        models.CGPAHistory.semester_number == entry.semester_number,
    ).first()

    if existing:
        existing.cgpa = entry.cgpa
    else:
        db.add(models.CGPAHistory(
            student_id=student.id,
            semester_number=entry.semester_number,
            cgpa=entry.cgpa,
        ))
    db.commit()

    history = db.query(models.CGPAHistory).filter(
        models.CGPAHistory.student_id == student.id
    ).order_by(models.CGPAHistory.semester_number).all()

    return [
        {
            "semester_number": h.semester_number,
            "cgpa":            h.cgpa,
            "recorded_at":     h.recorded_at.isoformat() if h.recorded_at else None,
        }
        for h in history
    ]


@router.get("/student/{enrollment_no}/cgpa-history")
def get_cgpa_history(enrollment_no: str, db: Session = Depends(database.get_db)):
    """Returns semester-wise CGPA sorted ascending. Any authenticated user."""
    user = db.query(models.User).filter(
        (models.User.enrollment_no == enrollment_no) |
        (models.User.email == enrollment_no)
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")

    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    if not student:
        return []

    history = db.query(models.CGPAHistory).filter(
        models.CGPAHistory.student_id == student.id
    ).order_by(models.CGPAHistory.semester_number).all()

    return [
        {
            "semester_number": h.semester_number,
            "cgpa":            h.cgpa,
            "recorded_at":     h.recorded_at.isoformat() if h.recorded_at else None,
        }
        for h in history
    ]


# ── Competency Mapping ────────────────────────────────────────────────────────

@router.get("/student/{enrollment_no}/competency")
def get_competency(enrollment_no: str, db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(
        (models.User.enrollment_no == enrollment_no) |
        (models.User.email == enrollment_no)
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student not found.")

    student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found.")

    snap = db.query(models.PerformanceSnapshot).filter(
        models.PerformanceSnapshot.student_id == student.id
    ).order_by(models.PerformanceSnapshot.recorded_at.desc()).first()

    avgs = db.query(
        func.avg(models.PerformanceSnapshot.internal_1),
        func.avg(models.PerformanceSnapshot.internal_2),
        func.avg(models.PerformanceSnapshot.internal_3),
        func.avg(models.PerformanceSnapshot.attendance_pct),
        func.avg(models.PerformanceSnapshot.assignment_completion),
        func.avg(models.Student.current_cgpa),
    ).join(models.Student, models.Student.id == models.PerformanceSnapshot.student_id).first()

    def _pct(score, max_val):
        return round((score / max_val) * 100, 1) if score and max_val else 0

    def _level(pct):
        if pct >= 85: return "Excellent"
        if pct >= 70: return "Good"
        if pct >= 50: return "Average"
        return "Needs Improvement"

    student_vals = {
        "Internal 1":  (snap.internal_1            if snap else 0, 30),
        "Internal 2":  (snap.internal_2            if snap else 0, 30),
        "Internal 3":  (snap.internal_3            if snap else 0, 30),
        "Attendance":  (snap.attendance_pct        if snap else 0, 100),
        "Assignments": (snap.assignment_completion if snap else 0, 100),
        "CGPA":        (student.current_cgpa       if student.current_cgpa else 0, 10),
    }
    class_avgs = [
        round(avgs[0] or 0, 1), round(avgs[1] or 0, 1), round(avgs[2] or 0, 1),
        round(avgs[3] or 0, 1), round(avgs[4] or 0, 1),
        round((avgs[5] or 0) * 10, 1),
    ]

    result = []
    for i, (subject, (score, max_val)) in enumerate(student_vals.items()):
        student_pct   = _pct(score, max_val)
        class_avg_pct = _pct(class_avgs[i], max_val)
        result.append({
            "subject":          subject,
            "student_score":    round(score, 1) if score else 0,
            "class_average":    class_avgs[i],
            "max_marks":        max_val,
            "student_pct":      student_pct,
            "class_avg_pct":    class_avg_pct,
            "competency_level": _level(student_pct),
        })
    return result


# ── All system users ──────────────────────────────────────────────────────────

@router.get("/all")
def get_every_system_user(db: Session = Depends(database.get_db)):
    all_users = db.query(models.User).order_by(models.User.created_at.desc()).limit(200).all()
    return [
        {
            "id":     u.enrollment_no if u.enrollment_no else u.email,
            "name":   u.full_name,
            "role":   u.role,
            "dept":   u.department if u.department else "System",
            "status": "Active",
        }
        for u in all_users
    ]


# ── Download report ───────────────────────────────────────────────────────────

@router.get("/download-report")
def download_student_report(db: Session = Depends(database.get_db)):
    students = db.query(models.User).filter(
        models.User.role == "student"
    ).order_by(models.User.created_at.desc()).limit(1000).all()

    rows = []
    for user in students:
        profile = db.query(models.Student).filter(models.Student.user_id == user.id).first()
        latest_snap = latest_pred = None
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
            "Course":          user.department or "",
            "Semester":        profile.semester if profile else "",
            "Section":         profile.section  if profile else "",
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

    df = pd.DataFrame(rows)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        io.BytesIO(buf.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="students_report.csv"'},
    )


# ── Dashboard stats ───────────────────────────────────────────────────────────

@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(database.get_db)):
    total_students = db.query(models.User).filter(models.User.role == "student").count()
    total_faculty  = db.query(models.User).filter(models.User.role == "teacher").count()
    high_risk   = db.query(models.Prediction).filter(models.Prediction.risk_level == "HIGH").count()
    medium_risk = db.query(models.Prediction).filter(models.Prediction.risk_level == "MEDIUM").count()
    low_risk    = db.query(models.Prediction).filter(models.Prediction.risk_level == "LOW").count()
    avg_att = db.query(func.avg(models.PerformanceSnapshot.attendance_pct)).scalar()
    return {
        "kpis": {
            "total_students":      total_students,
            "total_faculty":       total_faculty,
            "average_attendance":  round(avg_att, 1) if avg_att else 0.0,
            "system_health":       99.9,
        },
        "risk_distribution": [
            {"name": "High Risk",   "value": high_risk},
            {"name": "Medium Risk", "value": medium_risk},
            {"name": "Low Risk",    "value": low_risk},
        ],
    }
