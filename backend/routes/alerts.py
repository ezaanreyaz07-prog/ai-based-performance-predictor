# backend/routes/alerts.py
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from database import models, database
from jose import jwt, JWTError
import os

router = APIRouter(prefix="/alerts", tags=["Alerts"])

SECRET_KEY = os.getenv("SECRET_KEY", "edupredict-super-secret-key-2024")
ALGORITHM  = "HS256"

MASTER_ROLES = {
    "admin.system": "admin",
    "admin.prof":   "teacher",
    "admin.student": "student",
}


def _resolve_user(authorization: str, db: Session):
    """Decode JWT and return (User | None, role). Returns None user for master keys."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    sub  = payload.get("sub", "")
    role = payload.get("role", "")

    if sub in MASTER_ROLES:
        return None, role

    user = db.query(models.User).filter(
        (models.User.enrollment_no == sub) | (models.User.email == sub)
    ).first()
    return user, role


@router.get("")
def get_alerts(authorization: str = Header(default=None), db: Session = Depends(database.get_db)):
    user, role = _resolve_user(authorization, db)

    if role == "student":
        if user is None:
            return []
        student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
        if not student:
            return []
        alerts = db.query(models.Alert).filter(
            models.Alert.student_id == student.id
        ).order_by(models.Alert.created_at.desc()).limit(50).all()

    else:
        # Teachers and admins see all HIGH-priority alerts across all students
        alerts = db.query(models.Alert).order_by(
            models.Alert.created_at.desc()
        ).limit(100).all()

    return [
        {
            "id":         a.id,
            "alert_type": a.alert_type,
            "message":    a.message,
            "priority":   a.priority,
            "is_read":    a.is_read,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in alerts
    ]


@router.patch("/{alert_id}/read")
def mark_one_read(alert_id: int, authorization: str = Header(default=None), db: Session = Depends(database.get_db)):
    _resolve_user(authorization, db)
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.is_read = True
    db.commit()
    return {"status": "ok"}


@router.patch("/read-all")
def mark_all_read(authorization: str = Header(default=None), db: Session = Depends(database.get_db)):
    user, role = _resolve_user(authorization, db)
    if role == "student" and user:
        student = db.query(models.Student).filter(models.Student.user_id == user.id).first()
        if student:
            db.query(models.Alert).filter(
                models.Alert.student_id == student.id
            ).update({"is_read": True})
    else:
        db.query(models.Alert).update({"is_read": True})
    db.commit()
    return {"status": "ok"}
