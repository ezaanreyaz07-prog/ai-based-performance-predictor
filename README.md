<div align="center">

```
██████╗ ██████╗ ███████╗██████╗ ██╗ ██████╗████████╗     █████╗ ██╗
██╔══██╗██╔══██╗██╔════╝██╔══██╗██║██╔════╝╚══██╔══╝   ██╔══██╗██║
██████╔╝██████╔╝█████╗  ██║  ██║██║██║        ██║      ███████║██║
██╔═══╝ ██╔══██╗██╔══╝  ██║  ██║██║██║        ██║      ██╔══██║██║
██║     ██║  ██║███████╗██████╔╝██║╚██████╗   ██║      ██║  ██║██║
╚═╝     ╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝ ╚═════╝   ╚═╝      ╚═╝  ╚═╝╚═╝
```

### `AI-POWERED STUDENT PERFORMANCE PREDICTION SYSTEM`

![status](https://img.shields.io/badge/STATUS-ONLINE-00ffe0?style=flat-square&labelColor=0a0a0a)
![accuracy](https://img.shields.io/badge/MODEL_R²-0.93+-ff2d9b?style=flat-square&labelColor=0a0a0a)
![python](https://img.shields.io/badge/PYTHON-3.11-ffe600?style=flat-square&labelColor=0a0a0a&logo=python&logoColor=ffe600)
![react](https://img.shields.io/badge/REACT-18-00ffe0?style=flat-square&labelColor=0a0a0a&logo=react&logoColor=00ffe0)
![tensorflow](https://img.shields.io/badge/TENSORFLOW-2.15-ff2d9b?style=flat-square&labelColor=0a0a0a&logo=tensorflow&logoColor=ff2d9b)
![license](https://img.shields.io/badge/LICENSE-MIT-ffe600?style=flat-square&labelColor=0a0a0a)

**[`◆ LIVE SYSTEM`](https://ai-based-performance-predictor.vercel.app)** &nbsp;&nbsp; **[`◆ API DOCS`](https://ai-based-performance-predictor-1.onrender.com/docs)**

<br/>

*Mid-semester. AI-powered. Explainable.*
*Predict academic outcomes before exams happen.*

</div>

---

```
SYSTEM OVERVIEW ──────────────────────────────────────────────────────────────

  The problem:  Students silently fall behind. Warnings arrive after results.
                Intervention comes too late.

  The solution: Predict CGPA mid-semester using 8 behavioral + academic signals.
                Explain WHY with SHAP. Generate a study plan with Llama-3.
                Act before the semester ends.

──────────────────────────────────────────────────────────────────────────────
```

<br/>

## `01` &nbsp; INTELLIGENCE PIPELINE

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   GOLDEN 8      │────▶│   ANN MODEL     │────▶│  CGPA SCORE     │
│   8 features    │     │   128→64→32     │     │  0.0 – 10.0     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                                                │
         │              ┌─────────────────┐              │
         └─────────────▶│   LSTM MODEL    │──▶  ↑ improving
                        │   seq→trend     │──▶  ↓ declining
                        └─────────────────┘──▶  → stable
                                 │
                        ┌─────────────────┐
                        │  SHAP ENGINE    │──▶  why it happened
                        │  DeepExplainer  │──▶  feature weights
                        └─────────────────┘
                                 │
                        ┌─────────────────┐
                        │  GROQ LLAMA-3   │──▶  4-week study plan
                        │  + DistilBERT   │──▶  sentiment signal
                        └─────────────────┘
```

<br/>

## `02` &nbsp; THE GOLDEN 8

| ID | Feature | Range | Signal Type |
|----|---------|-------|-------------|
| `F-01` | `attendance_percentage` | 0 – 100% | behavioral |
| `F-02` | `internal_assessment_1` | 0 – 100 pts | academic |
| `F-03` | `internal_assessment_2` | 0 – 100 pts | academic |
| `F-04` | `internal_assessment_3` | 0 – 100 pts | academic |
| `F-05` | `past_cgpa` | 0.0 – 10.0 | historical |
| `F-06` | `weekly_study_hours` | 0 – 40 hrs | behavioral |
| `F-07` | `backlog_count` | integer ≥ 0 | academic debt |
| `F-08` | `assignment_completion_score` | 0 – 100% | consistency |

<br/>

## `03` &nbsp; MODEL BENCHMARKS

```
  ANN REGRESSION ───────────────────────────────────
  R² Score          >  0.93
  MAE               <  0.30  CGPA points
  RMSE              <  0.38

  TRAINING TECHNIQUES ───────────────────────────────
  ✦  SMOTE               class balance
  ✦  Batch Normalization  stable gradients
  ✦  Dropout 0.30         prevent overfit
  ✦  ReduceLROnPlateau    fine convergence
  ✦  Early Stopping       best weights

  LSTM TREND CLASSIFIER ─────────────────────────────
  Input   →  [ sem1, sem2, sem3, sem4, sem5 ]
  Output  →  improving  |  declining  |  stable
```

<br/>

## `04` &nbsp; STACK

```
  INTERFACE ─────────────────────────────────────────────────────────
  React 18          Vite 5            Tailwind CSS 3
  Three.js r160     Framer Motion 11  GSAP 3
  Recharts 2        Axios 1           React Router 6

  ENGINE ────────────────────────────────────────────────────────────
  FastAPI 0.110     Python 3.11       SQLAlchemy 2.0
  Pydantic v2       Uvicorn           bcrypt + JWT

  INTELLIGENCE ──────────────────────────────────────────────────────
  TensorFlow 2.15   scikit-learn 1.4  SHAP 0.44
  HuggingFace 4.38  Groq API          ChromaDB 0.4
  Llama-3-8b        DistilBERT SST-2  imbalanced-learn

  INFRASTRUCTURE ────────────────────────────────────────────────────
  Vercel            Render            Neon PostgreSQL
```

<br/>

## `05` &nbsp; ROLE-BASED DASHBOARDS

```
  ADMIN ─────────────────────────────────────────────────────────────
  ├── User Directory      search · filter · manage all users
  ├── Admit New Entity    auto-generate credentials on register
  └── Bulk Admit          CSV upload · batch registration · 50-100 students

  TEACHER ───────────────────────────────────────────────────────────
  ├── Class Analytics     8 charts · CGPA dist · risk donut · scatter
  ├── Student List        risk badges · performance indicators
  └── SHAP Waterfall      per-student feature contribution view

  STUDENT ───────────────────────────────────────────────────────────
  ├── Prediction Card     CGPA · risk level · trend arrow
  ├── CGPA Trend Chart    semester history · LineChart
  ├── What-If Simulator   debounced sliders · read-only inference
  ├── Study Plan          Llama-3 generated · 4-week schedule
  └── Sentiment Feedback  DistilBERT · POSITIVE / NEGATIVE
```

<br/>

## `06` &nbsp; DATABASE SCHEMA

```sql
USERS ──(1:1)── STUDENTS ──(1:N)── PREDICTIONS ──(1:1)── STUDY_PLANS
  │
  ├── id · full_name · email (UNIQUE)
  ├── enrollment_no (UNIQUE) · password_hash (bcrypt)
  └── role ENUM(admin / teacher / student) · department

  STUDENTS:
  ├── Golden 8 columns  [ attendance% · ia_1/2/3 · hrs · backlogs · assign% ]
  ├── cgpa_sem1 → cgpa_sem5  (historical)
  └── cgpa_sem6  ← NULL  ◀── PREDICTION TARGET

  PREDICTIONS:
  └── predicted_cgpa · risk_level · trend · shap_values (JSONB) · confidence

USERS ──(1:N)── SENTIMENT_LOGS
  └── feedback_text · label · confidence_score · created_at
```

<br/>

## `07` &nbsp; API SURFACE

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `POST` | `/auth/login` | `∅` | receive JWT token |
| `POST` | `/auth/register` | `admin` | new user · auto-credentials |
| `POST` | `/users/bulk-admit` | `admin` | CSV batch registration |
| `GET` | `/users/all` | `admin` | paginated user list |
| `POST` | `/predict` | `✓` | full AI pipeline |
| `POST` | `/study-plan` | `✓` | Llama-3 plan generation |
| `POST` | `/sentiment` | `✓` | DistilBERT analysis |
| `GET` | `/analytics/class` | `teacher` | aggregated class charts |

> Interactive docs at `/docs` · ReDoc at `/redoc`

<br/>

## `08` &nbsp; QUICK START

```bash
# clone
git clone https://github.com/YOUR_USERNAME/ai-based-performance-predictor
cd ai-based-performance-predictor

# frontend
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev                          # → localhost:5173

# backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# .env
DATABASE_URL = postgresql://...?sslmode=require
SECRET_KEY   = 32-char-random-string
GROQ_API_KEY = gsk_...

uvicorn main:app --reload            # → localhost:8000/docs
```

<br/>

## `09` &nbsp; INCIDENT LOG

```
BUG-001  [CRITICAL]  CORS
         Error  →  No Access-Control-Allow-Origin header present
         Fix    →  CORSMiddleware + CORS headers on exception handler

BUG-002  [CRITICAL]  bcrypt 72-byte overflow
         Error  →  ValueError: password cannot be longer than 72 bytes
         Fix    →  .encode('utf-8')[:72].decode('utf-8', errors='ignore')

BUG-003  [MEDIUM]    passlib/bcrypt version mismatch
         Error  →  module 'bcrypt' has no attribute '__about__'
         Fix    →  pin bcrypt==4.0.1 in requirements.txt

BUG-004  [MEDIUM]    WebGL context loss
         Error  →  THREE.WebGLRenderer: Context Lost
         Fix    →  useEffect cleanup · renderer.dispose() · empty deps
```

<br/>

## `10` &nbsp; TEAM C1

```
  01  Ezaan Reyaz    2300100199    Team Lead · Backend Developer
  02  Enaba Salman   2300100100    AI/ML · System Architect
  03  Ayush Kukreti  2300101972    Database · Analytics · Documentation
  04  Atiqa Taj      2300101972    Testing · Quality Assurance
  05  Bilal Jafri    2300102400    Frontend Developer
```

```
BCA 2023 – 2026  ·  Integral University  ·  Lucknow  ·  MIT License
```

---

<div align="center">

`PREDICT` &nbsp;·&nbsp; `EXPLAIN` &nbsp;·&nbsp; `INTERVENE`

</div>
