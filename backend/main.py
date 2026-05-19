# backend/main.py
import sys
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# bcrypt/passlib compat: MUST run before any CryptContext is instantiated anywhere.
# passlib 1.7.4 reads bcrypt.__about__.__version__; bcrypt 4.x removed __about__.
import bcrypt as _bcrypt
if not hasattr(_bcrypt, '__about__'):
    _bcrypt.__about__ = type('_about', (), {'__version__': getattr(_bcrypt, '__version__', '4.0.1')})()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import tensorflow as tf
import pickle
import os
from contextlib import asynccontextmanager

# Database imports
from database.database import engine, Base
from database import models

# Route imports
import routes.admin as admin
import routes.study_plan as study_plan
import routes.predict as predict
import routes.auth as auth
import routes.users as users
import routes.alerts as alerts

# Vector DB engine
from vector_store import init_vector_db

print("🚀 Booting up EduPredict FastAPI Server...")

# --- NEW: UNIFIED LIFESPAN HANDLER ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. Initialize Database Tables safely
    print("🗄️ Connecting to Database...")
    try:
        Base.metadata.create_all(bind=engine)
        print("✅ Database Connected and Tables Created!")
    except Exception as e:
        print(f"❌ Database Connection Failed: {e}")

    # 2. Initialize Vector DB
    print("📚 Initializing Vector DB...")
    init_vector_db()

    # 3. Load ML Models
    print("🧠 Loading AI Models into memory...")
    base_dir = os.path.dirname(os.path.abspath(__file__))
    model_dir = os.path.join(base_dir, 'ml-model', 'models')
    
    import h5py, json as _json

    def _load_compat_model(path):
        """Load an H5 Keras model, patching config keys that TF 2.15 doesn't understand."""
        def _fix(obj):
            if isinstance(obj, dict):
                # DTypePolicy dict → plain string (e.g. 'float32')
                if isinstance(obj.get('dtype'), dict):
                    obj['dtype'] = obj['dtype'].get('config', {}).get('name', 'float32')
                obj.pop('quantization_config', None)
                obj.pop('optional', None)
                # batch_shape (TF 2.13) → input_shape (TF 2.15)
                if 'batch_shape' in obj:
                    bs = obj.pop('batch_shape')
                    obj['input_shape'] = tuple(bs[1:]) if bs and len(bs) > 1 else None
                for v in list(obj.values()):
                    _fix(v)
            elif isinstance(obj, list):
                for item in obj:
                    _fix(item)

        with h5py.File(path, 'r') as f:
            cfg = _json.loads(f.attrs['model_config'])
        _fix(cfg)
        model = tf.keras.models.model_from_json(_json.dumps(cfg))
        model.load_weights(path)
        return model

    try:
        app.state.ann_model = _load_compat_model(os.path.join(model_dir, 'ann_model.h5'))
        app.state.lstm_model = _load_compat_model(os.path.join(model_dir, 'lstm_model.h5'))
        
        with open(os.path.join(model_dir, 'feature_scaler.pkl'), 'rb') as f:
            app.state.scaler = pickle.load(f)
            
        with open(os.path.join(model_dir, 'label_encoder.pkl'), 'rb') as f:
            app.state.encoder = pickle.load(f)

        sys.path.insert(0, os.path.join(base_dir, 'ml-model'))
        import shap_explainer as shap_module
        shap_module.init_explainer(app.state.ann_model, app.state.scaler)
        app.state.shap_explainer = shap_module

        print("✅ All AI Systems (ML + Vector) Online!")
    except Exception as e:
        print(f"❌ Warning: System partially loaded. Error: {e}")
    
    yield

# Initialize FastAPI
app = FastAPI(title="EduPredict API", version="1.0.0", lifespan=lifespan)

# CORS setup
_extra_origins = [o.strip() for o in os.getenv("FRONTEND_URL", "").split(",") if o.strip()]
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://ai-based-performance-predictor.vercel.app",
] + _extra_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global catch-all: ensures CORS headers are present even on unhandled 500s.
# Starlette 0.27 ServerErrorMiddleware bypasses outer middleware when sending
# raw error responses, so we add headers explicitly here as a safety net.
@app.exception_handler(Exception)
async def _global_exception_handler(request: Request, exc: Exception):
    import traceback
    traceback.print_exc()
    origin = request.headers.get("origin", "")
    extra = (
        {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true"}
        if origin in ALLOWED_ORIGINS else {}
    )
    return JSONResponse(status_code=500, content={"detail": "Internal server error. Please try again."}, headers=extra)

# Routes
app.include_router(auth.router)
app.include_router(predict.router)
app.include_router(admin.router)
app.include_router(study_plan.router)
app.include_router(users.router)
app.include_router(alerts.router)

@app.get("/")
def read_root():
    return {"message": "EduPredict API is Online"}
    
@app.get("/health")
def health_check():
    return {
        "status": "ok", 
        "database_connected": True,
        "models_loaded": hasattr(app.state, 'ann_model'),
        "vector_db_active": True
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)