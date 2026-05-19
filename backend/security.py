from datetime import datetime, timedelta
from jose import jwt
from passlib.context import CryptContext
import os

# Compatibility shim: passlib 1.7.4 reads bcrypt.__about__.__version__ to
# decide which bcrypt API to use. bcrypt 4.x removed __about__, causing an
# AttributeError warning in Render logs. Restore it before passlib loads.
import bcrypt as _bcrypt
if not hasattr(_bcrypt, '__about__'):
    _bcrypt.__about__ = type('_about', (), {'__version__': getattr(_bcrypt, '__version__', '4.0.1')})()

SECRET_KEY = os.getenv("SECRET_KEY", "edupredict-super-secret-key-2024")
ALGORITHM = "HS256"

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=12)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    # bcrypt hard-limits passwords to 72 bytes; truncate silently so callers
    # never hit a ValueError regardless of input length.
    safe = password.encode("utf-8")[:72].decode("utf-8", errors="ignore")
    return pwd_context.hash(safe)

def create_access_token(data: dict, expires_delta: timedelta = None):
    """
    # WHY: Creates a secure token containing the user's ID and Role.
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta if expires_delta else timedelta(hours=24))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt