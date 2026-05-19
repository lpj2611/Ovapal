import { useMemo, useState, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Edit, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import Footer from '@/components/Footer';
import { toast } from '@/hooks/use-toast';

interface PeriodSaveResponse {
  ok?: boolean;
  message?: string;
  entry?: {
    _id?: string;
    startDate?: string;
    endDate?: string;
    flow?: string;
    symptoms?: string[];
  };
}

interface PeriodPrediction {
  next: string[];
  cycleLengths: number[];
  confidenceIntervals: [number, number][];
  notes?: string;
}

interface PeriodUpdateResponse {
  ok?: boolean;
  message?: string;
  entry?: {
    _id?: string;
    startDate?: string;
    endDate?: string;
  };
}

interface PeriodHistoryEntry {
  _id?: string;
  startDate: string;
  endDate: string;
  flow?: string;
  symptoms?: string[];
}

interface PeriodPredictApiResponse {
  ok?: boolean;
  message?: string;
  prediction?: PeriodPrediction;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// ---- helpers ---------------------------------------------------------
const toKey = (d: Date) => {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const isSameDayKey = (a: string, b: string) => a === b;

type Category = 'period' | 'predicted' | 'ovulation' | 'none';

// ---- component -------------------------------------------------------
const PeriodTracker = () => {
  const [currentDate, setCurrentDate] = useState(new Date());

  // CONFIG (front-end only; pretend these come from profile/settings)
  const [avgCycleLength, setAvgCycleLength] = useState<number>(32); // 👈 used for predictions
  const [defaultPeriodLength, setDefaultPeriodLength] = useState<number>(5);

  // STATE: store as string keys for easy compare
  const [periodDays, setPeriodDays] = useState<string[]>([]);
  const [predictedDays, setPredictedDays] = useState<string[]>([]);
  const [ovulationDays, setOvulationDays] = useState<string[]>([]);

  // Track the latest DB entry so Edit Period Dates can update it
  const [latestEntryId, setLatestEntryId] = useState<string | null>(null);

  // Prediction state from AI model
  const [predictions, setPredictions] = useState<PeriodPrediction | null>(null);
  const [loadingPredictions, setLoadingPredictions] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);

  // ---- Load period history and predictions on mount ----------------
  useEffect(() => {
    const loadPeriodData = async () => {
      try {
        const accessToken = localStorage.getItem('accessToken');
        if (!accessToken) return;

        setLoadingPredictions(true);
        setPredictionError(null);

        // 1) Fetch period history from backend
        const historyRes = await fetch(`${API_BASE}/api/periods`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          credentials: 'include',
        });

        if (!historyRes.ok) {
          throw new Error('Failed to load period history');
        }

        const historyData = await historyRes.json();
        const entries = (historyData.entries || []) as PeriodHistoryEntry[];

        if (entries.length > 0) {
          // Assuming backend sends newest first
          setLatestEntryId(entries[0]._id || null);
        }

        // Build calendar period days from DB entries
        const days: string[] = [];
        entries.forEach((entry) => {
          const start = new Date(entry.startDate);
          const end = new Date(entry.endDate);
          const current = new Date(start);
          while (current <= end) {
            days.push(toKey(current));
            current.setDate(current.getDate() + 1);
          }
        });
        setPeriodDays(days.sort());

        // 2) Always attempt to fetch predictions; let backend decide if there is enough data
        try {
          const predRes = await fetch(`${API_BASE}/api/periods/predict`, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            credentials: 'include',
          });

          let predJson: PeriodPredictApiResponse | null = null;
          try {
            predJson = (await predRes.json()) as PeriodPredictApiResponse;
          } catch {
            predJson = null;
          }

          if (!predRes.ok || !predJson?.ok) {
            const msg =
              predJson?.message ||
              (predRes.status === 400
                ? 'Not enough data to generate AI predictions yet. Please log at least two periods.'
                : 'Could not load AI predictions.');

            setPredictionError(msg);
            setPredictions(null);
            setPredictedDays([]);
            setOvulationDays([]);
          } else {
            const pred = predJson.prediction as PeriodPrediction;
            setPredictions(pred);
            setPredictionError(null);

            // Update cycle length from predictions
            if (pred.cycleLengths && pred.cycleLengths.length > 0) {
              const avgLength = Math.round(
                pred.cycleLengths.reduce((a, b) => a + b, 0) / pred.cycleLengths.length
              );
              setAvgCycleLength(avgLength);
            }

            // Convert predicted dates to calendar format (5-day periods assumed)
            const predictedDaysArray: string[] = [];
            const predDates = pred.next || [];
            predDates.forEach((dateStr: string) => {
              const date = new Date(dateStr);
              for (let i = 0; i < 5; i++) {
                const d = new Date(date);
                d.setDate(d.getDate() + i);
                predictedDaysArray.push(toKey(d));
              }
            });
            setPredictedDays(predictedDaysArray);

            // Calculate ovulation dates (14 days before first predicted period)
            if (predDates.length > 0) {
              const firstPred = new Date(predDates[0]);
              const ovuStart = new Date(firstPred);
              ovuStart.setDate(ovuStart.getDate() - 14);
              const ovuDays: string[] = [];
              for (let i = 0; i < 2; i++) {
                const d = new Date(ovuStart);
                d.setDate(d.getDate() + i);
                ovuDays.push(toKey(d));
              }
              setOvulationDays(ovuDays);
            }
          }
        } catch (predErr) {
          console.warn('Could not fetch predictions:', predErr);
          setPredictionError('Could not reach prediction service.');
          setPredictions(null);
          setPredictedDays([]);
          setOvulationDays([]);
        }

        setLoadingPredictions(false);
      } catch (err) {
        console.error('Error loading period data:', err);
        setPredictionError(
          err instanceof Error ? err.message : 'Failed to load period data / predictions'
        );
        setLoadingPredictions(false);
      }
    };

    loadPeriodData();
  }, []);

  // ---- derived: period history (group contiguous) -------------------
  const periodRanges = useMemo(() => {
    if (!periodDays.length) return [];
    const sorted = [...periodDays].sort();
    const ranges: Array<{ start: string; end: string }> = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      const curr = sorted[i];
      const prevDate = fromKey(prev);
      const nextDay = toKey(addDays(prevDate, 1));
      if (curr !== nextDay) {
        ranges.push({ start, end: prev });
        start = curr;
      }
      prev = curr;
    }
    ranges.push({ start, end: prev });
    return ranges;
  }, [periodDays]);

  // ---- calendar builders --------------------------------------------
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const generateCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay()); // back to Sunday
    const calendar: Date[][] = [];
    const cursor = new Date(startDate);
    for (let week = 0; week < 6; week++) {
      const weekDays: Date[] = [];
      for (let day = 0; day < 7; day++) {
        weekDays.push(new Date(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
      calendar.push(weekDays);
    }
    return calendar;
  };

  const getCategoryForDate = (key: string): Category => {
    if (periodDays.some((d) => isSameDayKey(d, key))) return 'period';
    if (predictedDays.some((d) => isSameDayKey(d, key))) return 'predicted';
    if (ovulationDays.some((d) => isSameDayKey(d, key))) return 'ovulation';
    return 'none';
  };

  const getDayClass = (date: Date) => {
    const key = toKey(date);

    // exact legend colors you used:
    // Period -> bg-red-400 text-white
    // Predicted -> bg-pink-200 text-pink-800 border-2 border-pink-400
    // Ovulation -> bg-purple-400 text-white
    const cat = getCategoryForDate(key);
    if (cat === 'period') return 'bg-red-400 text-white';
    if (cat === 'predicted') return 'bg-pink-200 text-pink-800 border-2 border-pink-400';
    if (cat === 'ovulation') return 'bg-purple-400 text-white';
    return 'bg-white hover:bg-pink-50 text-gray-700';
  };

  const changeMonth = (direction: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setCurrentDate(newDate);
  };

  // ---- predictions & ovulation (front-end heuristic) ----------------
  const recomputePredictions = (lastStartKey?: string, periodLen?: number) => {
    // Use the latest known period start as anchor
    const lastStart =
      lastStartKey ?? (periodRanges.length ? periodRanges[periodRanges.length - 1].start : undefined);
    if (!lastStart) return;

    const startDate = fromKey(lastStart);
    const pLen = periodLen ?? defaultPeriodLength;

    // next 3 periods
    const p1Start = addDays(startDate, avgCycleLength);
    const p2Start = addDays(p1Start, avgCycleLength);
    const p3Start = addDays(p2Start, avgCycleLength);

    const windows: string[] = [];
    const pushWindow = (s: Date) => {
      for (let i = 0; i < pLen; i++) {
        windows.push(toKey(addDays(s, i)));
      }
    };
    windows.length = 0;
    pushWindow(p1Start);
    pushWindow(p2Start);
    pushWindow(p3Start);
    setPredictedDays(windows);

    // simple ovulation estimate near mid-cycle (~ 14 days before next period)
    const ovu: string[] = [];
    const o1 = addDays(p1Start, -14);
    ovu.push(toKey(addDays(o1, 0)), toKey(addDays(o1, 1)));
    setOvulationDays(ovu);
  };

  // ---- Quick Actions: state -----------------------------------------
  const [markOpen, setMarkOpen] = useState(false);
  const [markDate, setMarkDate] = useState<string>('');
  const [markLength, setMarkLength] = useState<number>(defaultPeriodLength);

  const [editOpen, setEditOpen] = useState(false);
  const [editMode, setEditMode] = useState<Category>('period'); // brush category during edit

  const [historyOpen, setHistoryOpen] = useState(false);

  // calendar click behavior (changes when "Edit Period Dates" modal is open)
  const handleCalendarClick = (date: Date) => {
    if (!editOpen) return; // clicks edit only when editing
    const key = toKey(date);
    const removeFrom = (arr: string[]) => arr.filter((d) => d !== key);
    // clear from all first
    let p = removeFrom(periodDays);
    let pr = removeFrom(predictedDays);
    let o = removeFrom(ovulationDays);
    if (editMode === 'period') p = [...p, key];
    else if (editMode === 'predicted') pr = [...pr, key];
    else if (editMode === 'ovulation') o = [...o, key];
    // if editMode === 'none', it's a clear
    setPeriodDays(p.sort());
    setPredictedDays(pr.sort());
    setOvulationDays(o.sort());
  };

  // ---- Quick Action: Mark Period Start -------------------------------
  const handleMarkSave = async () => {
    if (!markDate) return;

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      alert('Session expired. Please sign in again.');
      return;
    }

    // build start / end dates using chosen duration
    const start = fromKey(markDate);
    const end = addDays(start, markLength - 1);

    const payload = {
      startDate: markDate, // "YYYY-MM-DD"
      endDate: toKey(end), // "YYYY-MM-DD"
    };

    try {
      const res = await fetch(`${API_BASE}/api/periods`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      let data: PeriodSaveResponse = {};
      try {
        data = (await res.json()) as PeriodSaveResponse;
      } catch {
        data = {};
      }

      if (!res.ok || !data.ok) {
        console.error('Save period failed:', data);
        alert(data.message || `Could not save period entry (status ${res.status})`);
        return;
      }

      const entry = data.entry;
      if (!entry || !entry.startDate || !entry.endDate) {
        alert('Server did not return a valid period entry.');
        return;
      }

      // rebuild the list of period day-keys from the saved entry
      const savedDays: string[] = [];
      const s = new Date(entry.startDate);
      const e = new Date(entry.endDate);

      const d = new Date(s);
      while (d <= e) {
        savedDays.push(toKey(d));
        d.setDate(d.getDate() + 1);
      }

      // Update period days: merge new days with any existing ones
      setPeriodDays((prev) => {
        const merged = new Set<string>([...prev, ...savedDays]);
        return Array.from(merged).sort();
      });
      setDefaultPeriodLength(savedDays.length);

      // Remember this as the latest DB entry
      if (entry._id) {
        setLatestEntryId(entry._id);
      }

      // Refetch predictions from AI model
      try {
        const predRes = await fetch(`${API_BASE}/api/periods/predict`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          credentials: 'include',
        });

        if (predRes.ok) {
          const predData = await predRes.json();
          const pred = predData.prediction as PeriodPrediction;
          setPredictions(pred);
          setPredictionError(null);

          // Update cycle length from predictions
          if (pred.cycleLengths && pred.cycleLengths.length > 0) {
            const avgLength = Math.round(
              pred.cycleLengths.reduce((a: number, b: number) => a + b, 0) /
                pred.cycleLengths.length
            );
            setAvgCycleLength(avgLength);
          }

          // Convert predicted dates to calendar format (5-day periods assumed)
          const predictedDaysArray: string[] = [];
          const predDates = pred.next || [];
          predDates.forEach((dateStr: string) => {
            const date = new Date(dateStr);
            for (let i = 0; i < 5; i++) {
              const d2 = new Date(date);
              d2.setDate(d2.getDate() + i);
              predictedDaysArray.push(toKey(d2));
            }
          });
          setPredictedDays(predictedDaysArray);

          // Calculate ovulation dates (14 days before first predicted period)
          if (predDates.length > 0) {
            const firstPred = new Date(predDates[0]);
            const ovuStart = new Date(firstPred);
            ovuStart.setDate(ovuStart.getDate() - 14);
            const ovuDays: string[] = [];
            for (let i = 0; i < 2; i++) {
              const d2 = new Date(ovuStart);
              d2.setDate(d2.getDate() + i);
              ovuDays.push(toKey(d2));
            }
            setOvulationDays(ovuDays);
          }
        } else {
          setPredictionError('Could not refresh predictions.');
        }
      } catch (predErr) {
        console.warn('Could not refetch predictions:', predErr);
        setPredictionError('Could not refresh predictions.');
      }

      setMarkOpen(false);
    } catch (err) {
      console.error('MarkPeriodStart error:', err);
      alert('Network error while saving period.');
    }
  };

  // ---- Quick Action: Edit Period Dates -> persist latest entry -------
  const handleEditDone = async () => {
    setEditOpen(false);

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      alert('Session expired. Please sign in again.');
      return;
    }

    if (!latestEntryId) {
      console.warn('No existing period entry to update.');
      return;
    }

    if (!periodRanges.length) {
      console.warn('No period ranges on calendar to save.');
      return;
    }

    // Take the last range on the calendar as the "current" period
    const lastRange = periodRanges[periodRanges.length - 1];

    const payload = {
      startDate: lastRange.start,
      endDate: lastRange.end,
    };

    try {
      const res = await fetch(`${API_BASE}/api/periods/${latestEntryId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      let data: PeriodUpdateResponse = {};
      try {
        data = (await res.json()) as PeriodUpdateResponse;
      } catch {
        data = {};
      }

      if (!res.ok || !data.ok) {
        console.error('Update period failed:', data);
        alert(data.message || 'Could not save edited period dates.');
        return;
      }

      // UI state (periodDays) already reflects the edits
    } catch (err) {
      console.error('EditPeriodDates error:', err);
      alert('Network error while saving edited dates.');
    }
  };

  // Example insights (static text but could be driven by state)
  const insights = [
    {
      title: 'Cycle Length',
      value: `${avgCycleLength} days`,
      description: 'Average cycle length',
      icon: '📅',
      color: 'bg-pink-900/30 text-pink-300 border border-pink-700/30',
    },
    {
      title: 'Period Length',
      value: `${defaultPeriodLength} days`,
      description: 'Typical flow duration',
      icon: '🩸',
      color: 'bg-red-900/30 text-red-300 border border-red-700/30',
    },
    {
      title: 'Fertile Window',
      value: (() => {
        if (!predictedDays.length) return '—';
        const firstPred = fromKey(predictedDays[0]);
        const ovuStart = addDays(firstPred, -14);
        const end = addDays(ovuStart, 5); // rough 6-day fertile window
        const fmt = (d: Date) =>
          `${monthNames[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
        return `${fmt(ovuStart)}–${fmt(end)}`;
      })(),
      description: 'Ovulation period (estimated)',
      icon: '🌸',
      color: 'bg-green-900/30 text-green-300 border border-green-700/30',
    },
  ];

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">📅</span>
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Period Tracker
            </span>
          </h1>

          <p className="text-lg text-gray-300">
            Track your cycles and get personalized predictions
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <div className="pcos-card p-6 animate-fade-in-up">
              {/* Calendar Header */}
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-semibold text-white">
                  {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                </h2>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => changeMonth(-1)}
                    className="rounded-full p-2"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => changeMonth(1)}
                    className="rounded-full p-2"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Calendar Grid */}
              {editOpen && (
                <div className="mb-3 text-sm text-pink-200">
                  Edit mode: Click dates to set as{' '}
                  <span className="font-semibold">
                    {editMode === 'period'
                      ? 'Period'
                      : editMode === 'predicted'
                      ? 'Predicted'
                      : editMode === 'ovulation'
                      ? 'Ovulation'
                      : 'Clear'}
                  </span>
                  .
                </div>
              )}

              <div className="grid grid-cols-7 gap-2 mb-4">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day} className="text-center text-sm font-medium text-gray-400 py-2">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {generateCalendar().map((week, weekIndex) =>
                  week.map((date, dayIndex) => (
                    <button
                      type="button"
                      onClick={() => handleCalendarClick(date)}
                      key={`${weekIndex}-${dayIndex}`}
                      className={`aspect-square flex items-center justify-center text-sm font-medium rounded-lg cursor-pointer transition-all duration-300 ${getDayClass(
                        date
                      )} ${
                        date.getMonth() !== currentDate.getMonth() ? 'opacity-40' : ''
                      }`}
                      title={toKey(date)}
                    >
                      {date.getDate()}
                    </button>
                  ))
                )}
              </div>

              {/* Legend */}
              <div className="mt-6 flex flex-wrap gap-4 justify-center">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-red-400 rounded"></div>
                  <span className="text-sm text-gray-300">Period Days</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-pink-200 border-2 border-pink-400 rounded"></div>
                  <span className="text-sm text-gray-300">Predicted Period</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-purple-400 rounded"></div>
                  <span className="text-sm text-gray-300">Ovulation</span>
                </div>
              </div>
            </div>
          </div>

          {/* Insights + Quick Actions */}
          <div className="space-y-6">
            {insights.map((insight, index) => (
              <div
                key={index}
                className={`pcos-card p-6 animate-fade-in-up stagger-${index + 1}`}
              >
                <div className="flex items-start space-x-4">
                  <div className="text-3xl">{insight.icon}</div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-white mb-1">{insight.title}</h3>
                    <div className="text-2xl font-bold text-white mb-2">
                      {insight.value}
                    </div>
                    <p className="text-sm text-gray-300">{insight.description}</p>
                  </div>
                </div>
              </div>
            ))}

            {/* Enhanced Quick Actions */}
            <div className="pcos-card p-6 animate-fade-in-up stagger-5">
              <h3 className="font-semibold text-white mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <Button
                  onClick={() => {
                    setMarkDate('');
                    setMarkLength(defaultPeriodLength);
                    setMarkOpen(true);
                  }}
                  className="w-full bg-gradient-to-r from-red-400 to-pink-400 hover:from-red-500 hover:to-pink-500"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Mark Period Start
                </Button>
                <Button
                  onClick={() => setEditOpen(true)}
                  className="w-full bg-gradient-to-r from-purple-400 to-pink-400 hover:from-purple-500 hover:to-pink-500"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Period Dates
                </Button>
                <Button
                  onClick={() => setHistoryOpen(true)}
                  className="w-full bg-gradient-to-r from-green-400 to-blue-400 hover:from-green-500 hover:to-blue-500"
                >
                  <History className="w-4 h-4 mr-2" />
                  View History
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Period Prediction Section - Shows AI predictions */}
        <div className="mt-8 pcos-card p-8 animate-fade-in-up stagger-6">
          <h2 className="text-2xl font-semibold mb-6 text-white text-center">
            <span className="text-2xl">🔮</span> Next Three Period Predictions
          </h2>

          {loadingPredictions && (
            <div className="text-center py-8">
              <p className="text-gray-300">Loading predictions...</p>
            </div>
          )}

          {predictionError && (
            <div className="text-center py-8 text-red-300">
              <p>{predictionError}</p>
            </div>
          )}

          {predictions && predictions.next && predictions.next.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-6">
              {predictions.next.slice(0, 3).map((dateStr: string, idx: number) => {
                const date = new Date(dateStr);
                const monthNamesShort = [
                  'Jan',
                  'Feb',
                  'Mar',
                  'Apr',
                  'May',
                  'Jun',
                  'Jul',
                  'Aug',
                  'Sep',
                  'Oct',
                  'Nov',
                  'Dec',
                ];
                const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
                const formattedDate = `${monthNamesShort[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
                const cycleLength = predictions.cycleLengths[idx] || avgCycleLength;
                const ci = predictions.confidenceIntervals[idx] || [0, 0];

                return (
                  <div
                    key={idx}
                    className="text-center p-4 bg-gray-800/40 border border-pink-700/30 rounded-xl"
                  >
                    <div className="text-3xl mb-2">📅</div>
                    <div className="text-lg font-bold text-pink-300">{formattedDate}</div>
                    <div className="text-sm text-gray-300">{dayName}</div>
                    <div className="text-sm text-gray-400 mt-2">
                      Cycle: {cycleLength} days
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      ±{Math.abs(ci[1])} days confidence
                    </div>
                    <div className="text-sm text-pink-300 mt-2 font-medium">
                      {idx === 0
                        ? 'Next Period'
                        : idx === 1
                        ? '2nd Period'
                        : '3rd Period'}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : !loadingPredictions && !predictionError ? (
            <div className="text-center py-8">
              <p className="text-gray-400">Log at least 2 periods to see AI predictions</p>
            </div>
          ) : null}

          {predictions && predictions.notes && (
            <div className="mt-4 text-center text-xs text-gray-500">
              {predictions.notes}
            </div>
          )}
        </div>
      </div>
      <Footer />

      {/* MARK PERIOD START MODAL */}
      <Dialog open={markOpen} onOpenChange={setMarkOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Period Start</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="period-start">Start date</Label>
              <div className="mt-1 flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-pink-400" />
                <Input
                  id="period-start"
                  type="date"
                  value={markDate}
                  onChange={(e) => setMarkDate(e.target.value)}
                  className="bg-gray-900/40"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="period-length">Duration (days)</Label>
              <Input
                id="period-length"
                type="number"
                min={1}
                max={10}
                value={markLength}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') return;
                  const num = Number(val);
                  if (Number.isNaN(num)) return;
                  setMarkLength(Math.max(1, Math.min(10, num)));
                }}
                className="bg-gray-900/40"
              />
            </div>
            <p className="text-sm text-gray-400">
              This will color the selected range as{' '}
              <span className="text-red-300 font-medium">Period Days</span> (red) and
              refresh <span className="text-pink-300 font-medium">Predicted</span> and{' '}
              <span className="text-purple-300 font-medium">Ovulation</span> days.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-gradient-to-r from-red-400 to-pink-400 hover:from-red-500 hover:to-pink-500"
              onClick={handleMarkSave}
              disabled={!markDate}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT DATES MODAL */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit Period / Predicted / Ovulation</DialogTitle>
          </DialogHeader>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2">
              <div className="rounded-xl border border-pink-700/30 p-4">
                <div className="grid grid-cols-7 gap-2 mb-3">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="text-center text-xs text-gray-400">
                      {d}
                    </div>
                  ))}
                </div>
                <ScrollArea className="h-[320px] pr-2">
                  <div className="grid grid-cols-7 gap-2">
                    {generateCalendar().map((week, w) =>
                      week.map((date, i) => (
                        <button
                          key={`${w}-${i}`}
                          type="button"
                          onClick={() => handleCalendarClick(date)}
                          className={`aspect-square flex items-center justify-center text-sm font-medium rounded-lg transition-all duration-300 ${getDayClass(
                            date
                          )} ${
                            date.getMonth() !== currentDate.getMonth() ? 'opacity-40' : ''
                          }`}
                          title={toKey(date)}
                        >
                          {date.getDate()}
                        </button>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="mb-2 block">Brush</Label>
                <RadioGroup
                  value={editMode}
                  onValueChange={(v) => setEditMode(v as Category)}
                  className="space-y-3"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="period" id="r-period" />
                    <Label htmlFor="r-period" className="flex items-center gap-2">
                      <span className="inline-block w-4 h-4 rounded bg-red-400"></span>{' '}
                      Period
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="predicted" id="r-pred" />
                    <Label htmlFor="r-pred" className="flex items-center gap-2">
                      <span className="inline-block w-4 h-4 rounded bg-pink-200 border-2 border-pink-400"></span>{' '}
                      Predicted
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="ovulation" id="r-ovu" />
                    <Label htmlFor="r-ovu" className="flex items-center gap-2">
                      <span className="inline-block w-4 h-4 rounded bg-purple-400"></span>{' '}
                      Ovulation
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="none" id="r-clear" />
                    <Label htmlFor="r-clear">Clear</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Cycle Settings</Label>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <Label htmlFor="avg-cycle" className="text-xs text-gray-400">
                      Avg. cycle length
                    </Label>
                    <Input
                      id="avg-cycle"
                      type="number"
                      min={20}
                      max={60}
                      value={avgCycleLength}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') return;
                        const num = Number(val);
                        if (Number.isNaN(num)) return;
                        setAvgCycleLength(Math.max(20, Math.min(60, num)));
                      }}
                      className="bg-gray-900/40"
                    />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="def-len" className="text-xs text-gray-400">
                      Default period length
                    </Label>
                    <Input
                      id="def-len"
                      type="number"
                      min={1}
                      max={10}
                      value={defaultPeriodLength}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') return;
                        const num = Number(val);
                        if (Number.isNaN(num)) return;
                        setDefaultPeriodLength(Math.max(1, Math.min(10, num)));
                      }}
                      className="bg-gray-900/40"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-400">
                  Tip: after edits, click “Recompute Predictions” to refresh pink & purple days.
                </p>
                <Button
                  variant="outline"
                  onClick={() => recomputePredictions()}
                  className="w-full mt-2"
                >
                  Recompute Predictions
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleEditDone}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* HISTORY MODAL */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Period History</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[50vh] pr-2">
            {periodRanges.length === 0 ? (
              <p className="text-sm text-gray-400">No periods logged yet.</p>
            ) : (
              <ul className="space-y-3">
                {periodRanges.map((r, idx) => {
                  const s = fromKey(r.start);
                  const e = fromKey(r.end);
                  const label = `${monthNames[s.getMonth()].slice(0, 3)} ${s.getDate()}, ${s.getFullYear()} – ${
                    monthNames[e.getMonth()].slice(0, 3)
                  } ${e.getDate()}, ${e.getFullYear()}`;
                  const days =
                    Math.round(
                      (fromKey(r.end).getTime() - fromKey(r.start).getTime()) /
                        (1000 * 60 * 60 * 24)
                    ) + 1;
                  return (
                    <li
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-lg bg-gray-800/40 border border-pink-700/30"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-3 h-3 rounded bg-red-400"></span>
                        <span className="text-sm text-white">{label}</span>
                      </div>
                      <span className="text-xs text-gray-300">
                        {days} day{days > 1 ? 's' : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PeriodTracker;
