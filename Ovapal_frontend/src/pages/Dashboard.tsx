import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import Footer from '@/components/Footer';

interface WeeklyStat {
  title: string;
  value: string;
  change: string;
  positive: boolean;
}

interface CycleSummary {
  averageCycleLength: number | null;
  lastPeriodDaysAgo: number | null;
  nextPredictionInDays: number | null;
  regularityLabel: string;
  regularityTrend: string;
}

interface WellnessBreakdown {
  sleep: number;
  exercise: number;
  hydration: number;
  mood: number;
  cycle: number;
}

interface DashboardSummary {
  ok: boolean;
  weeklyStats: WeeklyStat[];
  moodTrends: any[];
  symptoms: { name: string; value: number }[];
  cycle: CycleSummary | null;
  journal?: {
    entriesWritten: number;
    streak: number;
    mostCommonMood: string | null;
  };
  wellnessScore: number | null;
  wellnessBreakdown?: WellnessBreakdown;
}

const SYMPTOM_COLORS = [
  '#FF6B9D',
  '#C7CEEA',
  '#B4A7D6',
  '#F67280',
  '#F8B195',
  '#6C5B7B',
  '#355C7D',
  '#99B898',
  '#FF847C',
  '#E84A5F',
];

const Dashboard = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [weeklyStats, setWeeklyStats] = useState<WeeklyStat[]>([
    { title: 'Average Weight', value: '—', change: '—', positive: true },
    { title: 'Sleep Quality', value: '—', change: '—', positive: true },
    { title: 'Exercise Days (7d)', value: '—', change: '—', positive: true },
    { title: 'Water Intake', value: '—', change: '—', positive: true },
  ]);
  const [moodData, setMoodData] = useState<any[]>([]);
  const [symptomsData, setSymptomsData] = useState<any[]>([]);
  const [cycleData, setCycleData] = useState<CycleSummary | null>(null);
  const [wellnessScore, setWellnessScore] = useState<number | null>(null);
  const [wellnessBreakdown, setWellnessBreakdown] =
    useState<WellnessBreakdown | null>(null);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        const token = localStorage.getItem('accessToken');
        if (!token) {
          setError('Please log in to view your personalised dashboard.');
          setLoading(false);
          return;
        }

        const res = await fetch('http://localhost:5000/api/dashboard', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include',
        });

        if (!res.ok) {
          setError('Could not load dashboard data from server.');
          setLoading(false);
          return;
        }

        const json = (await res.json()) as DashboardSummary;

        if (!json.ok) {
          setError('Dashboard data not available yet. Start logging your data!');
          setLoading(false);
          return;
        }

        if (json.weeklyStats && json.weeklyStats.length > 0) {
          setWeeklyStats(json.weeklyStats);
        }

        setMoodData(json.moodTrends || []);

        const symptomWithColors =
          json.symptoms && json.symptoms.length > 0
            ? json.symptoms.map((s, idx) => ({
                ...s,
                color: SYMPTOM_COLORS[idx % SYMPTOM_COLORS.length],
              }))
            : [];
        setSymptomsData(symptomWithColors);

        setCycleData(json.cycle || null);
        setWellnessScore(
          typeof json.wellnessScore === 'number' ? json.wellnessScore : null
        );
        setWellnessBreakdown(json.wellnessBreakdown ?? null);
      } catch (err) {
        console.error('Dashboard load error:', err);
        setError('Something went wrong while loading your dashboard.');
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">📊</span>
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Your PCOS Dashboard
            </span>
          </h1>

          <p className="text-lg text-gray-300">
            Insights and trends from your health journey
          </p>
          {error && (
            <p className="mt-2 text-sm text-red-300">
              {error}
            </p>
          )}
          {loading && (
            <p className="mt-2 text-sm text-gray-300">
              Loading your latest data…
            </p>
          )}
        </div>

        {/* Weekly Stats Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {weeklyStats.map((stat, index) => (
            <div
              key={index}
              className={`pcos-card p-6 text-center animate-fade-in-up stagger-${index + 1}`}
            >
              <div className="text-sm text-gray-300 mb-2">{stat.title}</div>
              <div className="text-2xl font-bold text-white mb-1">
                {stat.value}
              </div>
              <div
                className={`text-sm ${
                  stat.positive ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {stat.change !== '—' ? (
                  <>
                    {stat.positive ? '▲' : '▼'} {stat.change}{' '}
                    <span className="text-gray-400">vs last week</span>
                  </>
                ) : (
                  <span className="text-gray-400">No comparison yet</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Mood Trends */}
          <div className="pcos-card p-8 animate-fade-in-up stagger-2">
            <h2 className="text-2xl font-semibold mb-6 text-white flex items-center">
              <span className="text-2xl mr-2">😊</span> Mood Trends
            </h2>
            {moodData.length === 0 ? (
              <p className="text-gray-400 text-sm">
                No mood data yet. Log your daily moods on the Daily Log page to
                see trends here.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={moodData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="happy"
                    stroke="#FF6B9D"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    name="Happy"
                  />
                  <Line
                    type="monotone"
                    dataKey="anxious"
                    stroke="#C7CEEA"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    name="Anxious"
                  />
                  <Line
                    type="monotone"
                    dataKey="energetic"
                    stroke="#B4A7D6"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    name="Energetic"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Symptoms Overview */}
          <div className="pcos-card p-8 animate-fade-in-up stagger-3">
            <h2 className="text-2xl font-semibold mb-6 text-white flex items-center">
              <span className="text-2xl mr-2">💊</span> Symptoms Overview
            </h2>
            {symptomsData.length === 0 ? (
              <p className="text-gray-400 text-sm">
                No symptom data yet. Log your symptoms in the Daily Log to see
                them summarised here.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={symptomsData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {symptomsData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 mt-8">
          {/* Cycle Insights */}
          <div className="pcos-card p-8 animate-fade-in-up stagger-4">
            <h2 className="text-2xl font-semibold mb-6 text-white flex items-center">
              <span className="text-2xl mr-2">📅</span> Cycle Insights
            </h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-4 bg-pink-900/20 border border-pink-700/30 rounded-xl">
                <span className="text-gray-300">Average Cycle Length</span>
                <span className="font-semibold text-pink-400">
                  {cycleData?.averageCycleLength != null
                    ? `${cycleData.averageCycleLength} days`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <span className="text-gray-300">Last Period</span>
                <span className="font-semibold text-purple-400">
                  {typeof cycleData?.lastPeriodDaysAgo === 'number'
                    ? `${cycleData.lastPeriodDaysAgo} days ago`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <span className="text-gray-300">Next Prediction</span>
                <span className="font-semibold text-blue-400">
                  {typeof cycleData?.nextPredictionInDays === 'number'
                    ? `in ${cycleData.nextPredictionInDays} days`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center p-4 bg-emerald-900/20 border border-emerald-700/30 rounded-xl">
                <span className="text-gray-300">Cycle Regularity</span>
                <span className="font-semibold text-emerald-400">
                  {cycleData
                    ? `${cycleData.regularityLabel}${
                        cycleData.regularityTrend
                          ? ` — ${cycleData.regularityTrend}`
                          : ''
                      }`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Wellness Score */}
          <div className="pcos-card p-8 animate-fade-in-up stagger-5">
            <h2 className="text-2xl font-semibold mb-6 text-white flex items-center">
              <span className="text-2xl mr-2">⭐</span> Wellness Score
            </h2>
            <div className="text-center">
              <div className="text-6xl font-bold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent mb-4">
                {wellnessScore != null ? wellnessScore : '—'}
              </div>
              <div className="text-lg text-gray-300 mb-6">
                {wellnessScore != null
                  ? 'This reflects your recent sleep, movement, hydration, mood and cycle patterns.'
                  : 'Log your daily data to unlock your personalised wellness score.'}
              </div>
            </div>

            {wellnessBreakdown && (
              <div className="mt-4 space-y-3 max-w-md mx-auto text-sm">
                {[
                  { label: 'Sleep', key: 'sleep' as const, color: 'bg-purple-400' },
                  {
                    label: 'Exercise',
                    key: 'exercise' as const,
                    color: 'bg-emerald-400',
                  },
                  {
                    label: 'Hydration',
                    key: 'hydration' as const,
                    color: 'bg-sky-400',
                  },
                  {
                    label: 'Mood balance',
                    key: 'mood' as const,
                    color: 'bg-pink-400',
                  },
                  {
                    label: 'Cycle regularity',
                    key: 'cycle' as const,
                    color: 'bg-indigo-400',
                  },
                ].map((item) => (
                  <div key={item.key} className="flex items-center gap-3">
                    <span className="w-32 text-gray-300 text-left">
                      {item.label}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${item.color}`}
                        style={{
                          width: `${wellnessBreakdown[item.key]}%`,
                        }}
                      />
                    </div>
                    <span className="w-10 text-right text-gray-300">
                      {wellnessBreakdown[item.key]}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard;
