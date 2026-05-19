# services/diet/main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Tuple
from datetime import date
import pandas as pd
import numpy as np
import os, json, re, statistics, random, hashlib
from fastapi.responses import FileResponse

SERVICE_ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.environ.get(
    "DIET_XLSX",
    os.path.join(SERVICE_ROOT, "data", "PCOS_Diet.xlsx"),
)

PLAN_DIR = os.path.join(SERVICE_ROOT, "plans")

app = FastAPI(title="Ovapal Diet Planner", version="2.0.0")

# ---------- Request/Response Models ----------
class Prefs(BaseModel):
    userId: str = Field(..., description="App user ID (used for filename & deterministic seed)")
    dietChoice: str = Field(..., description="Veg | Non-Veg | Combined")
    mealsPerDay: int = Field(ge=3, le=6)
    calorieTarget: int = Field(ge=1000, le=4000)
    allergies: List[str] = []
    avoidList: List[str] = []
    goal: Optional[str] = None         # e.g., 'Hormonal Balance', 'Weight Management'
    phase: Optional[str] = None        # optional menstrual phase, not enforced here but preserved in header
    fileName: Optional[str] = None
class DayPlan(BaseModel):
    day: str
    meals: List[Dict]
    targetKcal: int
    dayKcal: int
    deviation: int

class PlanResp(BaseModel):
    week: List[DayPlan]
    savedTxtPath: str
    summary: Dict

class DietPlanRequest(BaseModel):
    age: int = Field(..., gt=0, description="User age in years")
    weight: float = Field(..., gt=0, description="Weight in kilograms")
    height: float = Field(..., gt=0, description="Height in centimeters")
    activityLevel: str = Field(..., min_length=3)
    dietChoice: str
    allergies: List[str] = Field(default_factory=list)
    medicalConditions: List[str] = Field(default_factory=list)
    goal: Optional[str] = None
    mealsPerDay: int = Field(ge=3, le=6)
    userId: Optional[str] = Field(default=None, description="Optional override for file naming")

class PlanFileResp(BaseModel):
    fileName: str

# ---------- Constants & Helpers ----------
NONVEG_TERMS = {
    "chicken","fish","egg","prawn","shrimp","mutton","beef","pork","bacon",
    "lamb","turkey","anchovy","tuna","salmon","sardine","ham","meat","keema"
}

SLOT_ORDER = ["Breakfast","Lunch","Snack","Dinner"]

def _norm_string(s: str) -> str:
    return (s or "").strip()

def _norm_lower(s: str) -> str:
    return (s or "").strip().lower()

def _seed_from(user_id: str, day_str: str) -> int:
    # Deterministic seed per (user, date) so plans are stable through the day
    h = hashlib.sha256(f"{user_id}:{day_str}".encode("utf-8")).hexdigest()
    return int(h[:12], 16)

def _coerce_int(v, default=None) -> Optional[int]:
    try:
        x = int(round(float(v)))
        return x
    except Exception:
        return default

def _normalize_diet_type(val: str) -> str:
    v = _norm_lower(val)
    if not v:
        return ""
    if "veg" in v and ("non" not in v and "non-" not in v and "nonv" not in v):
        return "Veg"
    if "non" in v or "egg" in v or any(term in v for term in ["chicken","fish","meat"]):
        return "Non-Veg"
    # fallback: unknown
    return v.title()

def _is_nonveg_dish(row: pd.Series) -> bool:
    # check Diet Type if present
    dt = _normalize_diet_type(row.get("Diet Type", ""))
    if dt == "Non-Veg":
        return True
    # also scan Dish/Ingredients/Tags for animal proteins to avoid Veg leaks
    hay = " ".join([
        str(row.get("Dish","")),
        str(row.get("Primary Ingredients","")),
        str(row.get("Tags",""))
    ]).lower()
    return any(term in hay for term in NONVEG_TERMS)

def _load_df() -> pd.DataFrame:
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Missing dataset: {DATA_PATH}")
    df = pd.read_excel(DATA_PATH)

    # Keep only the expected columns; fill if missing
    expected = ['Recipe ID','Dish','Meal Type','Diet Type','Goals','Avoidables',
                'Primary Ingredients','Preparation Time','Calories','Glycemic Index',
                'Anti-Inflammatory','Instructions','Source','Tags','Macronutrients']
    for col in expected:
        if col not in df.columns:
            df[col] = ""

    # Normalize important textual columns
    df['Dish'] = df['Dish'].astype(str).apply(_norm_string)
    df['Meal Type'] = df['Meal Type'].astype(str).apply(lambda s: s.title().strip())
    df['Diet Type'] = df['Diet Type'].astype(str).apply(_normalize_diet_type)
    df['Goals'] = df['Goals'].astype(str).apply(_norm_string)
    df['Avoidables'] = df['Avoidables'].astype(str).apply(_norm_string)
    df['Primary Ingredients'] = df['Primary Ingredients'].astype(str).apply(_norm_string)
    df['Tags'] = df['Tags'].astype(str).apply(_norm_string)
    df['Instructions'] = df['Instructions'].astype(str).apply(_norm_string)

    # Calories numeric
    df['Calories'] = pd.to_numeric(df['Calories'], errors="coerce")

    return df

def _filter_base(df: pd.DataFrame, prefs: Prefs) -> pd.DataFrame:
    d = df.copy()

    # Strict Veg filter
    choice = _norm_lower(prefs.dietChoice)
    if choice == "veg":
        mask_nonveg = d.apply(_is_nonveg_dish, axis=1)
        d = d[~mask_nonveg]
        d['Diet Type'] = d['Diet Type'].where(d['Diet Type'] != "", "Veg")
    elif choice == "non-veg":
        # keep items that are clearly non-veg
        mask_nonveg = d.apply(_is_nonveg_dish, axis=1)
        d = d[mask_nonveg]
        d['Diet Type'] = "Non-Veg"
    else:
        # Combined: keep all, but normalize diet type text
        pass

    # Avoid & Allergies across several text fields
    terms = [t for t in (prefs.avoidList or []) + (prefs.allergies or []) if str(t).strip()]
    if terms:
        tl = [t.lower().strip() for t in terms]
        def avoid_row(row) -> bool:
            blob = " ".join([
                str(row.get("Dish","")),
                str(row.get("Avoidables","")),
                str(row.get("Primary Ingredients","")),
                str(row.get("Tags",""))
            ]).lower()
            return any(t in blob for t in tl)
        mask_avoid = d.apply(avoid_row, axis=1)
        d = d[~mask_avoid]

    # If goal given, keep but don't strictly filter—just add a score boost later
    return d

def _score_row_for_goal(row: pd.Series, goal: Optional[str]) -> float:
    if not goal:
        return 0.0
    g = _norm_lower(goal)
    hay = " ".join([str(row.get("Goals","")), str(row.get("Tags",""))]).lower()
    # simple scoring: contains whole word / substring
    return 1.0 if g in hay else 0.0

def _pick_for_slot(pool: pd.DataFrame, slot: str, prefs: Prefs, rng: random.Random) -> pd.Series:
    # Prefer rows whose Meal Type matches the slot; fallback to any
    if "Meal Type" in pool.columns:
        slot_pool = pool[pool["Meal Type"].str.contains(slot, case=False, na=False)]
        if slot_pool.empty:
            slot_pool = pool
    else:
        slot_pool = pool

    # Build scores to weight selection: goal match gets +1
    if prefs.goal:
        scores = slot_pool.apply(lambda r: _score_row_for_goal(r, prefs.goal), axis=1).to_numpy()
        # convert to weights (avoid all zeros)
        weights = (scores + 1.0).astype(float)
        probs = weights / weights.sum()
        idx = rng.choices(slot_pool.index.tolist(), weights=probs, k=1)[0]
    else:
        idx = rng.choice(slot_pool.index.tolist())

    return slot_pool.loc[idx]

def _build_week(df: pd.DataFrame, prefs: Prefs) -> Tuple[List[Dict], Dict]:
    days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]
    slots = SLOT_ORDER[:max(3, min(6, prefs.mealsPerDay))]

    # Deterministic RNG per userId+date
    today = date.today().isoformat()
    rng = random.Random(_seed_from(prefs.userId, today))

    week = []
    daykcals = []
    for _day in days:
        meals, day_kcal = [], 0.0
        for s in slots:
            pick = _pick_for_slot(df, s, prefs, rng)
            kcal = _coerce_int(pick.get("Calories"), default=(prefs.calorieTarget/len(slots)))
            kcal = int(round(kcal if kcal and kcal > 0 else (prefs.calorieTarget/len(slots))))
            meals.append({
                "time": s,
                "name": str(pick.get("Dish","")).strip(),
                "calories": kcal,
                "dietType": _normalize_diet_type(pick.get("Diet Type","")),
                "instructions": str(pick.get("Instructions","")).strip()
            })
            day_kcal += kcal

        dev = int(round(day_kcal - prefs.calorieTarget))
        week.append({"day": _day, "meals": meals, "targetKcal": prefs.calorieTarget,
                     "dayKcal": int(round(day_kcal)), "deviation": dev})
        daykcals.append(day_kcal)

    avg_day = int(round(statistics.mean(daykcals)))
    sd = int(round(statistics.pstdev(daykcals))) if len(daykcals) > 1 else 0
    summary = {
        "avg_daily_kcal": avg_day,
        "avg_daily_deviation": int(round(avg_day - prefs.calorieTarget)),
        "std_kcal": sd,
        "meals_per_day": len(slots)
    }
    return week, summary

def _format_plan_text(week: List[Dict], prefs: Prefs, summary: Dict) -> str:
    header = f"PCOS-Friendly Weekly Plan ({prefs.dietChoice}, {prefs.mealsPerDay} meals/day, goal={prefs.goal or '—'}"
    if prefs.phase:
        header += f", phase={prefs.phase}"
    header += ")\n"
    header += f"Target calories: {prefs.calorieTarget} | Avg/day: {summary['avg_daily_kcal']} ± {summary['std_kcal']}\n\n"

    lines = [header]
    for i, day in enumerate(week, 1):
        lines.append(f"Day {i}:")
        for m in day["meals"]:
            lines.append(f"  • {m['time']}: {m['name']}  ({m['calories']} kcal)")
            instr = m.get("instructions","").strip()
            if instr:
                # Normalize whitespace in instructions
                instr = re.sub(r'\s+', ' ', instr).strip()
                # wrap to multiple lines
                lines.append("    Prep:")
                # soft wrap at ~90 chars
                chunk = []
                width = 90
                for word in instr.split():
                    if sum(len(x)+1 for x in chunk)+len(word) <= width:
                        chunk.append(word)
                    else:
                        lines.append("      " + " ".join(chunk))
                        chunk = [word]
                if chunk:
                    lines.append("      " + " ".join(chunk))
            else:
                lines.append("    Prep:")
                lines.append("      Simple home prep: minimal oil, balanced spices, and fresh herbs.")
        lines.append("")  # blank line between days
    return "\n".join(lines).rstrip() + "\n"

def _generate_plan_artifacts(prefs: Prefs) -> Tuple[List[Dict], Dict, str]:
    df = _load_df()
    base = _filter_base(df, prefs)

    if base.empty:
        raise HTTPException(status_code=400, detail="No meals available after filters. Try Combined and relax avoid/allergy terms.")

    week, summary = _build_week(base, prefs)

    os.makedirs(PLAN_DIR, exist_ok=True)
    today = date.today().isoformat()

    if prefs.fileName:
        base_name = re.sub(r'[^a-zA-Z0-9_-]+', '_', prefs.fileName.strip())
        base_name = base_name.strip('_') or None
    else:
        base_name = None

    if base_name:
        fname = f"{prefs.userId}_{today}_{base_name}.txt"
    else:
        fname = f"{prefs.userId}_{today}.txt"

    txt_path = os.path.join(PLAN_DIR, fname)
    with open(txt_path, "w", encoding="utf-8") as f:
        f.write(_format_plan_text(week, prefs, summary))

    return week, summary, fname

def _estimate_calorie_target(age: int, weight: float, height: float,
                             activity_level: str, goal: Optional[str]) -> int:
    if age <= 0:
        raise ValueError("Age must be positive.")
    if weight <= 0 or height <= 0:
        raise ValueError("Weight and height must be positive.")

    bmr = 10 * float(weight) + 6.25 * float(height) - 5 * int(age) - 161  # female-focused baseline

    lvl = _norm_lower(activity_level)
    multiplier = 1.2
    if "light" in lvl:
        multiplier = 1.375
    elif "moderate" in lvl or "medium" in lvl:
        multiplier = 1.55
    elif "active" in lvl or "heavy" in lvl:
        multiplier = 1.725
    elif "athlete" in lvl or "very" in lvl or "intense" in lvl:
        multiplier = 1.9
    elif "sed" in lvl:
        multiplier = 1.2

    target = bmr * multiplier

    g = _norm_lower(goal) if goal else ""
    if g:
        if "loss" in g:
            target -= 300
        elif "gain" in g or "muscle" in g:
            target += 300

    return int(max(1000, min(4000, round(target))))

# ---------- Endpoints ----------
@app.get("/health")
def health():
    return {"ok": True, "version": app.version}

@app.get("/inspect")
def inspect():
    d = _load_df()
    return {
        "rows": int(len(d)),
        "columns": list(d.columns),
        "sample_meal_types": sorted(list(pd.Series(d["Meal Type"].dropna().unique()).astype(str)))[:20],
        "sample_diet_types": sorted(list(pd.Series(d["Diet Type"].dropna().unique()).astype(str)))[:20],
        "has_instructions": bool(d["Instructions"].astype(str).str.strip().replace("", np.nan).dropna().shape[0]),
        "has_calories": bool(d["Calories"].notna().sum() > 0),
        "sample_goals": sorted(list(pd.Series(d["Goals"].dropna().unique()).astype(str)))[:20]
    }

@app.post("/plan", response_model=PlanResp)
def plan(prefs: Prefs):
    try:
        week, summary, fname = _generate_plan_artifacts(prefs)
    except HTTPException as exc:
        # Things we raised intentionally (like "no meals after filters")
        raise exc
    except FileNotFoundError as exc:
        # Dataset missing or wrong path
        raise HTTPException(
            status_code=500,
            detail=f"Diet dataset not found: {exc}"
        ) from exc
    except Exception as exc:
        # Any other crash – send a clean JSON message
        raise HTTPException(
            status_code=500,
            detail=f"Diet planner internal error: {exc}"
        ) from exc

    saved_path = os.path.join("plans", fname)
    return {"week": week, "savedTxtPath": saved_path, "summary": summary}


@app.post("/diet/plan", response_model=PlanFileResp)
def create_diet_plan(payload: DietPlanRequest):
    try:
        calorie_target = _estimate_calorie_target(
            age=payload.age,
            weight=payload.weight,
            height=payload.height,
            activity_level=payload.activityLevel,
            goal=payload.goal
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    prefs = Prefs(
        userId=payload.userId or "demoUser",
        dietChoice=payload.dietChoice,
        mealsPerDay=payload.mealsPerDay,
        calorieTarget=calorie_target,
        allergies=payload.allergies or [],
        avoidList=payload.medicalConditions or [],
        goal=payload.goal
    )

    try:
        _, _, fname = _generate_plan_artifacts(prefs)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to generate diet plan") from exc

    return {"fileName": fname}

@app.get("/file")
def get_plan_file(name: str):
    """
    Download a generated meal plan by file name (relative to the 'plans' folder).
    Frontend will call this via Node proxy.
    """
    # avoid directory traversal
    safe_name = os.path.basename(name)
    path = os.path.join(PLAN_DIR, safe_name)

    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Plan file not found")

    return FileResponse(
        path,
        media_type="text/plain",
        filename=safe_name
    )
