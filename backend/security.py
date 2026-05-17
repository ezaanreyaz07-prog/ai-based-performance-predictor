from datetime import datetime, timedelta
from jose import jwt
from passlib.context import CryptContext
import os

# WHY: This is the secret key used to sign your JWT tokens. Never share this in production!
SECRET_KEY = os.getenv("SECRET_KEY", "edupredict-super-secret-key-2024")
ALGORITHM = "HS256"

# WHAT: Sets up bcrypt for hashing passwords so they are never saved as plain text in the database.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: timedelta = None):
    """
    # WHY: Creates a secure token containing the user's ID and Role.
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta if expires_delta else timedelta(hours=24))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt