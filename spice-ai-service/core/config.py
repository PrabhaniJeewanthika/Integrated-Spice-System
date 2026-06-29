import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DB_NAME     = os.getenv("DB_NAME", "spice_db")
DB_USER     = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_HOST     = os.getenv("DB_HOST", "localhost")
DB_PORT     = int(os.getenv("DB_PORT", "5432"))

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
MODELS_DIR.mkdir(exist_ok=True)

MODEL_PATH    = MODELS_DIR / "best_model.pkl"
META_PATH     = MODELS_DIR / "model_info.json"
FEATURES_PATH = MODELS_DIR / "monthly_features.json"
