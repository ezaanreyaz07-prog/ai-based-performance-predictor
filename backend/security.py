from datetime import datetime, timedelta
from jose import jwt
import bcrypt
import os

SECRET_KEY = os.getenv("SECRET_KEY", "edupredict-super-secret-key-2024")
ALGORITHM = "HS256"
_BCRYPT_ROUNDS = 12

def get_password_hash(password: str) -> str:
    safe = password.encode("utf-8")[:72]
    return bcrypt.hashpw(safe, bcrypt.gensalt(rounds=_BCRYPT_ROUNDS)).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    safe = plain.encode("utf-8")[:72]
    try:
        return bcrypt.checkpw(safe, hashed.encode("utf-8"))
    except Exception:
        return False

def create_access_token(data: dict, expires_delta=None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta if expires_delta else timedelta(hours=24))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
