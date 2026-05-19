# backend/database/database.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.pool import NullPool
import os
from dotenv import load_dotenv

load_dotenv()

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", "")

# Startup sanity checks — printed to Render logs so misconfiguration is obvious.
if not SQLALCHEMY_DATABASE_URL:
    print("⚠️  WARNING: DATABASE_URL is not set. Falling back to local SQLite.")
    SQLALCHEMY_DATABASE_URL = "sqlite:///./edupredict.db"
elif SQLALCHEMY_DATABASE_URL.startswith("postgresql") and "sslmode" not in SQLALCHEMY_DATABASE_URL:
    print("⚠️  WARNING: DATABASE_URL is missing ?sslmode=require — Neon connections may fail.")

print(f"🔌 Database backend: {'SQLite (local)' if SQLALCHEMY_DATABASE_URL.startswith('sqlite') else 'PostgreSQL'}")

# SQLite needs check_same_thread=False; Postgres uses NullPool so SQLAlchemy
# doesn't maintain its own pool on top of Neon's PgBouncer (avoids "could not admit user").
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(SQLALCHEMY_DATABASE_URL, poolclass=NullPool)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()