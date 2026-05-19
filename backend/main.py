# backend/main.py
import sys
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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
    
    # Patch layers whose saved configs contain keys unsupported by the deployed TF version.
    class _CompatInputLayer(tf.keras.layers.InputLayer):
        @classmethod
        def from_config(cls, config):
            config.pop('optional', None)
            if 'batch_shape' in config:
                bs = config.pop('batch_shape')
                config['input_shape'] = tuple(bs[1:]) if bs and len(bs) > 1 else None
            return super().from_config(config)

    class _CompatDense(tf.keras.layers.Dense):
        @classmethod
        def from_config(cls, config):
            config.pop('quantization_config', None)
            return super().from_config(config)

    _compat_objects = {'InputLayer': _CompatInputLayer, 'Dense': _CompatDense}

    try:
        app.state.ann_model = tf.keras.models.load_model(os.path.join(model_dir, 'ann_model.h5'), custom_objects=_compat_objects, compile=False)
        app.state.lstm_model = tf.keras.models.load_model(os.path.join(model_dir, 'lstm_model.h5'), custom_objects=_compat_objects, compile=False)
        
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