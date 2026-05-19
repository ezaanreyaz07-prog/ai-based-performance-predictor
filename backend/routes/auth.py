# backend/routes/auth.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from database import models, database
from security import verify_password, create_access_token
from pydantic import BaseModel, field_validator
from passlib.context import CryptContext
import traceback

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
router = APIRouter(prefix="/auth", tags=["Authentication"])

# --- PERMANENT MASTER CREDENTIALS ---
MASTER_KEYS = {
    "admin.system": {
        "password": "MasterAdmin786",
        "user_data": {"id": 0, "full_name": "System Administrator", "role": "admin", "department": "IT Operations", "identifier": "admin.system"}
    },
    "admin.prof": {
        "password": "MasterProfessor786",
        "user_data": {"id": 0, "full_name": "Lead Professor (System)", "role": "teacher", "department": "BCA Department", "identifier": "admin.prof"}
    },
    "admin.student": {
        "password": "MasterStudent786",
        "user_data": {"id": 0, "full_name": "Lead Student (System)", "role": "student", "department": "BCA Semester 5", "identifier": "admin.student"}
    }
}

class LoginRequest(BaseModel):
    identifier: str 
    password: str

class RegisterUser(BaseModel):
    email: str
    password: str
    full_name: str
    role: str
    enrollment_no: str
    department: str

    @field_validator("password")
    @classmethod
    def password_max_bytes(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password must be 72 bytes or fewer (bcrypt limit).")
        return v

class PasswordChange(BaseModel):
    identifier: str
    old_password: str
    new_password: str

@router.post("/login")
def login(login_data: LoginRequest, db: Session = Depends(database.get_db)):
    # 1. CHECK MASTER KEYS
    if login_data.identifier in MASTER_KEYS:
        master_user = MASTER_KEYS[login_data.identifier]
        if login_data.password == master_user["password"]:
            access_token = create_access_token(data={"sub": login_data.identifier, "role": master_user["user_data"]["role"]})
            return {"access_token": access_token, "token_type": "bearer", "user": master_user["user_data"]}
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Master Passkey")

    # 2. DATABASE CREDENTIALS
    try:
        user = db.query(models.User).filter(models.User.email == login_data.identifier).first()
        if not user:
            user = db.query(models.User).filter(models.User.enrollment_no == login_data.identifier).first()
    except SQLAlchemyError:
        traceback.print_exc()
        raise HTTPException(status_code=503, detail="Database unavailable. Please try again.")

    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email/enrollment number or password")

    identifier = user.email if user.email else user.enrollment_no
    access_token = create_access_token(data={"sub": identifier, "role": user.role})

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "role": user.role,
            "department": user.department,
            "identifier": identifier,
            "enrollment_no": user.enrollment_no
        }
    }

@router.post("/register")
def register_new_user(user: RegisterUser, db: Session = Depends(database.get_db)):
    try:
        existing = db.query(models.User).filter(
            (models.User.email == user.email) | (models.User.enrollment_no == user.enrollment_no)
        ).first()
    except SQLAlchemyError:
        traceback.print_exc()
        raise HTTPException(status_code=503, detail="Database unavailable. Please try again.")

    if existing:
        raise HTTPException(status_code=400, detail="User with this email or enrollment number already exists.")

    hashed_pwd = pwd_context.hash(user.password)
    new_user = models.User(
        email=user.email or None,
        password_hash=hashed_pwd,
        full_name=user.full_name,
        role=user.role,
        enrollment_no=user.enrollment_no or None,
        department=user.department,
    )
    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        traceback.print_exc()
        db.rollback()
        raise HTTPException(status_code=409, detail="A user with this email or enrollment number already exists.")
    except SQLAlchemyError:
        traceback.print_exc()
        db.rollback()
        raise HTTPException(status_code=503, detail="Database error. Please try again.")
    return {"message": "User successfully registered", "user_id": new_user.id}

@router.post("/change-password")
def change_password(data: PasswordChange, db: Session = Depends(database.get_db)):
    try:
        user = db.query(models.User).filter(
            (models.User.email == data.identifier) | (models.User.enrollment_no == data.identifier)
        ).first()
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database unavailable. Please try again.")

    if not user or not verify_password(data.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Invalid current password.")

    try:
        user.password_hash = pwd_context.hash(data.new_password)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database error. Please try again.")
    return {"message": "Password updated successfully!"}