# services/period/main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, timedelta
import numpy as np

# statsmodels can be finicky across versions; keep import inside the fn with try/except
def _safe_holt_forecast(y: np.ndarray, alpha: float, beta: float, n: int):
    """
    Try Holt's linear trend. If anything fails, raise to let caller fallback.
    """
    try:
        from statsmodels.tsa.holtwinters import Holt
        model = Holt(y, exponential=False, damped_trend=False, initialization_method="heuristic")
        fit = model.fit(smoothing_level=alpha, smoothing_trend=beta, optimized=False)
        fc = fit.forecast(n)
        resid = y - fit.fittedvalues[: len(y)]
        sigma = float(np.nanstd(resid)) if resid.size > 1 else float(np.nanstd(y))
        return np.asarray(fc, dtype=float), sigma
    except Exception as e:
        raise RuntimeError(f"holt_failed: {e}")

app = FastAPI(title="Ovapal Period Predictor", version="1.0.0")

class PredictReq(BaseModel):
    history: List[int] = Field(..., description="Past cycle lengths in days, oldest→newest")
    lastPeriodDate: date = Field(..., description="YYYY-MM-DD of the most recent actual period start")
    alpha: Optional[float] = 0.4
    beta: Optional[float] = 0.1
    min_cycle: int = 20
    band_k: float = 1.2
    n_periods: int = 3

class PredictResp(BaseModel):
    next: List[date]
    cycle_lengths: List[int]
    ci: List[List[int]]
    notes: str

def forecast_lengths(history: List[int], alpha: float, beta: float, n: int, min_cycle: int):
    y = np.asarray(history, dtype=float)
    # guardrails
    y = y[np.isfinite(y)]
    y = y[y > 0]
    if y.size == 0:
        # nothing usable
        raise ValueError("No valid positive cycle lengths in history.")

    # If too short, simple mean
    if y.size < 3:
        mean_len = max(int(round(np.nanmean(y))), min_cycle)
        sigma = float(np.nanstd(y)) if y.size > 1 else 3.0
        return [mean_len] * n, sigma

    # Try Holt; fallback to mean if it fails
    try:
        fc, sigma = _safe_holt_forecast(y, alpha, beta, n)
        fc = [max(int(round(v)), min_cycle) for v in fc]
        sigma = float(sigma if np.isfinite(sigma) else np.nanstd(y))
        if not np.isfinite(sigma) or sigma <= 0:
            sigma = max(2.0, float(np.nanstd(y)))
        return fc, sigma
    except Exception:
        mean_len = max(int(round(np.nanmean(y))), min_cycle)
        sigma = max(2.0, float(np.nanstd(y)))
        return [mean_len] * n, sigma

@app.get("/health")
def health():
    return {"ok": True, "version": app.version}

@app.post("/predict", response_model=PredictResp)
def predict(r: PredictReq):
    try:
        preds, sigma = forecast_lengths(r.history, r.alpha, r.beta, r.n_periods, r.min_cycle)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    half = max(1, int(round(r.band_k * sigma)))
    cis = [[-half, +half] for _ in preds]

    dates: List[date] = []
    d = r.lastPeriodDate
    for L in preds:
        d = d + timedelta(days=int(L))
        dates.append(d)

    return {
        "next": dates,
        "cycle_lengths": preds,
        "ci": cis,
        "notes": f"alpha={r.alpha}, beta={r.beta}, band≈±{half} days"
    }
