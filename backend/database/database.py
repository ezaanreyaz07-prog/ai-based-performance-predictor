# backend/database/database.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
import os
from dotenv import load_dotenv # <--- FIXED THIS LINE: changed load_load to load_dotenv

# Load environment variables from the .env file
load_dotenv()

# CRITICAL FIX: Pull the URL from the secure .env file, not plain text!
# Fallback added just in case the .env fails to load locally
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./edupredict.db")

# If using Neon (Postgres), we don't need connect_args={"check_same_thread": False}
# But if it falls back to SQLite, we do.
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(SQLALCHEMY_DATABASE_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()