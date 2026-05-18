# backend/database/models.py
from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from .database import Base
from datetime import datetime

class User(Base):
    """Stores all users: Students, Teachers, HODs, Admins."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    enrollment_no = Column(String, unique=True, index=True, nullable=True) 
    email = Column(String, unique=True, index=True, nullable=True) 
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False) # 'student', 'teacher', 'admin', 'hod'
    full_name = Column(String, nullable=False)
    department = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    students = relationship("Student", back_populates="user", uselist=False)
    taught_sections = relationship("Section", back_populates="teacher")

class Student(Base):
    """Academic profile linked to a User."""
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    roll_number = Column(String, unique=True, nullable=False)
    semester = Column(Integer, nullable=False)
    section = Column(String)
    current_cgpa = Column(Float)
    study_hours_week = Column(Integer, default=0)

    # Relationships
    user = relationship("User", back_populates="students")
    enrollments = relationship("Enrollment", back_populates="student")
    performance_snapshots = relationship("PerformanceSnapshot", back_populates="student")
    predictions = relationship("Prediction", back_populates="student")
    cgpa_history = relationship("CGPAHistory", back_populates="student", order_by="CGPAHistory.semester_number")

class Course(Base):
    """Represents a specific subject (e.g., 'Data Structures', 'Python Lab')."""
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    course_code = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    credits = Column(Integer, default=3) # Allows weighted GPA calculations
    department = Column(String)
    semester = Column(Integer)

    # Relationships
    sections = relationship("Section", back_populates="course")

class Section(Base):
    """A specific instance of a Course taught by a specific Teacher."""
    __tablename__ = "sections"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"))
    teacher_id = Column(Integer, ForeignKey("users.id")) # Maps to the exact professor
    section_name = Column(String) # e.g., "CS-A"
    academic_year = Column(String)

    # Relationships
    course = relationship("Course", back_populates="sections")
    teacher = relationship("User", back_populates="taught_sections")
    enrollments = relationship("Enrollment", back_populates="section")

class Enrollment(Base):
    """Maps a Student to a specific Section/Teacher."""
    __tablename__ = "enrollments"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    section_id = Column(Integer, ForeignKey("sections.id"))
    
    # Relationships
    student = relationship("Student", back_populates="enrollments")
    section = relationship("Section", back_populates="enrollments")
    grades = relationship("SubjectGrade", back_populates="enrollment")

class SubjectGrade(Base):
    """Granular grades for individual assessments within a specific class."""
    __tablename__ = "subject_grades"

    id = Column(Integer, primary_key=True, index=True)
    enrollment_id = Column(Integer, ForeignKey("enrollments.id"))
    assessment_type = Column(String) # 'Internal_1', 'Internal_2', 'Assignment', 'Attendance'
    score = Column(Float)
    max_score = Column(Float)
    recorded_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    enrollment = relationship("Enrollment", back_populates="grades")

class PerformanceSnapshot(Base):
    """
    BFF AGGREGATION TABLE: The ML model and Frontend UI expect 8 flat features. 
    Our API will crunch the granular SubjectGrades above and save the averages here 
    so the AI can run instantly without breaking the frontend.
    """
    __tablename__ = "performance_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    attendance_pct = Column(Float)
    internal_1 = Column(Float)
    internal_2 = Column(Float)
    internal_3 = Column(Float)
    past_cgpa = Column(Float)
    study_hours = Column(Integer)
    num_backlogs = Column(Integer, default=0) # Added to prevent model crash
    assignment_completion = Column(Float, default=0.0) # Added to prevent model crash
    student_notes = Column(String)
    recorded_by = Column(Integer, ForeignKey("users.id")) # Teacher who triggered it
    recorded_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    student = relationship("Student", back_populates="performance_snapshots")
    predictions = relationship("Prediction", back_populates="record")

class Prediction(Base):
    """Stores the output from the AI models."""
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    record_id = Column(Integer, ForeignKey("performance_snapshots.id"))
    predicted_grade = Column(String)
    risk_level = Column(String)
    confidence_score = Column(Float)
    xai_factors = Column(String) # Stored as JSON string
    trend = Column(String)
    sentiment = Column(String)
    study_plan = Column(String) # Stored as JSON string
    predicted_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    student = relationship("Student", back_populates="predictions")
    record = relationship("PerformanceSnapshot", back_populates="predictions")

class CGPAHistory(Base):
    """Semester-wise CGPA records for longitudinal tracking."""
    __tablename__ = "cgpa_history"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    semester_number = Column(Integer, nullable=False)
    cgpa = Column(Float, nullable=False)
    recorded_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", back_populates="cgpa_history")


class Alert(Base):
    """Notifies teachers and students of drops in performance."""
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    prediction_id = Column(Integer, ForeignKey("predictions.id"))
    alert_type = Column(String)
    message = Column(String)
    priority = Column(String) # HIGH, MEDIUM, LOW
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())