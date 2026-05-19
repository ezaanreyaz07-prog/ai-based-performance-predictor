# backend/routes/admin.py
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse, FileResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from pydantic import BaseModel
from database import models, database
from security import get_password_hash
import io, csv, secrets, string, os

router = APIRouter(prefix="/admin", tags=["Administration"])

STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'static')

# ── Existing single-admit endpoint (unchanged) ─────────────────────────────

class UserCreate(BaseModel):
    id_string: str
    full_name: str
    role: str
    department: str
    password: str

@router.post("/admit")
def admit_new_user(user_data: UserCreate, db: Session = Depends(database.get_db)):
    try:
        existing_user = db.query(models.User).filter(
            (models.User.email == user_data.id_string) |
            (models.User.enrollment_no == user_data.id_string)
        ).first()
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database unavailable. Please try again.")

    if existing_user:
        raise HTTPException(status_code=400, detail="Entity ID already exists in the system.")

    hashed_pass = get_password_hash(user_data.password)
    new_user = models.User(
        full_name=user_data.full_name,
        role=user_data.role,
        department=user_data.department,
        password_hash=hashed_pass,
        email=user_data.id_string if user_data.role == "teacher" else None,
        enrollment_no=user_data.id_string if user_data.role == "student" else None,
    )
    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Entity ID already exists in the system.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database error. Please try again.")
    return {"message": "User successfully admitted to the network.", "user_id": user_data.id_string}


# ── Password generator ─────────────────────────────────────────────────────

def _generate_password() -> str:
    pool = string.ascii_letters + string.digits
    # Always starts with an uppercase letter; total length = 8
    return secrets.choice(string.ascii_uppercase) + "".join(
        secrets.choice(pool) for _ in range(7)
    )


# ── CSV template downloads ─────────────────────────────────────────────────

@router.get("/template/students")
def download_student_template():
    path = os.path.join(STATIC_DIR, "student_bulk_template.csv")
    return FileResponse(path, media_type="text/csv", filename="student_bulk_template.csv")


@router.get("/template/teachers")
def download_teacher_template():
    path = os.path.join(STATIC_DIR, "teacher_bulk_template.csv")
    return FileResponse(path, media_type="text/csv", filename="teacher_bulk_template.csv")


# ── Bulk admit students ────────────────────────────────────────────────────

@router.post("/bulk-admit-students")
async def bulk_admit_students(
    file: UploadFile = File(...),
    db: Session = Depends(database.get_db)
):
    content = await file.read()
    try:
        reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode CSV. Ensure the file is UTF-8 encoded.")

    results = []

    for row in reader:
        name           = (row.get("name") or "").strip()
        enrollment_no  = (row.get("enrollment_number") or "").strip()
        email          = (row.get("email") or "").strip()
        course         = (row.get("course") or "").strip()
        semester_raw   = (row.get("semester") or "1").strip()
        section        = (row.get("section") or "").strip()

        if not all([name, enrollment_no, email]):
            results.append({
                "name": name, "enrollment_number": enrollment_no,
                "email": email, "password": "", "status": "Failed: missing name, enrollment_number, or email"
            })
            continue

        duplicate = db.query(models.User).filter(
            (models.User.enrollment_no == enrollment_no) |
            (models.User.email == email)
        ).first()
        if duplicate:
            results.append({
                "name": name, "enrollment_number": enrollment_no,
                "email": email, "password": "", "status": "Failed: enrollment_number or email already exists"
            })
            continue

        try:
            password = _generate_password()
            new_user = models.User(
                full_name=name,
                email=email,
                enrollment_no=enrollment_no,
                role="student",
                department=course,
                password_hash=get_password_hash(password),
            )
            db.add(new_user)
            db.commit()
            db.refresh(new_user)

            semester = int(semester_raw) if semester_raw.isdigit() else 1
            new_student = models.Student(
                user_id=new_user.id,
                roll_number=enrollment_no,
                semester=semester,
                section=section,
            )
            db.add(new_student)
            db.commit()
            db.refresh(new_student)

            # CGPA history: columns cgpa_sem1 … cgpa_sem6
            cgpa_cols = {
                "cgpa_sem1": 1, "cgpa_sem2": 2, "cgpa_sem3": 3,
                "cgpa_sem4": 4, "cgpa_sem5": 5, "cgpa_sem6": 6,
            }
            cgpa_added = 0
            for col, sem_num in cgpa_cols.items():
                raw_val = (row.get(col) or "").strip()
                if raw_val:
                    try:
                        db.add(models.CGPAHistory(
                            student_id=new_student.id,
                            semester_number=sem_num,
                            cgpa=float(raw_val),
                        ))
                        cgpa_added += 1
                    except ValueError:
                        pass  # skip non-numeric cells silently
            if cgpa_added:
                db.commit()

            results.append({
                "name": name, "enrollment_number": enrollment_no,
                "email": email, "password": password, "status": "Success"
            })
        except Exception as exc:
            db.rollback()
            results.append({
                "name": name, "enrollment_number": enrollment_no,
                "email": email, "password": "", "status": f"Failed: {str(exc)}"
            })

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["name", "enrollment_number", "email", "password", "status"])
    writer.writeheader()
    writer.writerows(results)

    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=\"student_credentials.csv\""},
    )


# ── Bulk admit teachers ────────────────────────────────────────────────────

@router.post("/bulk-admit-teachers")
async def bulk_admit_teachers(
    file: UploadFile = File(...),
    db: Session = Depends(database.get_db)
):
    content = await file.read()
    try:
        reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode CSV. Ensure the file is UTF-8 encoded.")

    results = []

    for row in reader:
        name       = (row.get("name") or "").strip()
        email      = (row.get("email") or "").strip()
        department = (row.get("department") or "").strip()

        if not all([name, email]):
            results.append({
                "name": name, "email": email,
                "password": "", "status": "Failed: missing name or email"
            })
            continue

        duplicate = db.query(models.User).filter(models.User.email == email).first()
        if duplicate:
            results.append({
                "name": name, "email": email,
                "password": "", "status": "Failed: email already exists"
            })
            continue

        try:
            password = _generate_password()
            new_user = models.User(
                full_name=name,
                email=email,
                role="teacher",
                department=department,
                password_hash=get_password_hash(password),
            )
            db.add(new_user)
            db.commit()

            results.append({
                "name": name, "email": email,
                "password": password, "status": "Success"
            })
        except Exception as exc:
            db.rollback()
            results.append({
                "name": name, "email": email,
                "password": "", "status": f"Failed: {str(exc)}"
            })

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["name", "email", "password", "status"])
    writer.writeheader()
    writer.writerows(results)

    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=\"teacher_credentials.csv\""},
    )
