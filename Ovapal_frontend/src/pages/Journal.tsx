import { useState, useEffect } from 'react';
import { Calendar, Heart, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import Footer from '@/components/Footer';

type Entry = {
  id: string;
  date: string;    // YYYY-MM-DD
  moods: string[];
  text: string;
  snippet: string;
};

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const Journal = () => {
  const [currentEntry, setCurrentEntry] = useState('');
  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [pastEntries, setPastEntries] = useState<Entry[]>([]);
  const [statsLoading, setStatsLoading] = useState(false);
  const [stats, setStats] = useState({
    entriesCount: 0,
    streak: 0,
    mostCommonMood: '—',
  });

  const moods = [
    { id: 'calm', label: 'Calm', emoji: '😌', color: 'bg-blue-100 text-blue-700' },
    { id: 'happy', label: 'Happy', emoji: '😊', color: 'bg-yellow-100 text-yellow-700' },
    { id: 'motivated', label: 'Motivated', emoji: '💪', color: 'bg-orange-100 text-orange-700' },
    { id: 'energetic', label: 'Energetic', emoji: '⚡', color: 'bg-green-100 text-green-700' },
    { id: 'irritable', label: 'Irritable', emoji: '😤', color: 'bg-red-100 text-red-700' },
    { id: 'angry', label: 'Angry', emoji: '😠', color: 'bg-red-200 text-red-800' },
    { id: 'anxious', label: 'Anxious', emoji: '😰', color: 'bg-purple-100 text-purple-700' },
    { id: 'overwhelmed', label: 'Overwhelmed', emoji: '😵', color: 'bg-purple-200 text-purple-800' },
    { id: 'sad', label: 'Sad', emoji: '😢', color: 'bg-blue-200 text-blue-800' },
    { id: 'lonely', label: 'Lonely', emoji: '😔', color: 'bg-gray-100 text-gray-700' },
    { id: 'frustrated', label: 'Frustrated', emoji: '😫', color: 'bg-orange-200 text-orange-800' },
    { id: 'tired', label: 'Tired', emoji: '😴', color: 'bg-indigo-100 text-indigo-700' },
    { id: 'moody', label: 'Moody', emoji: '😑', color: 'bg-pink-100 text-pink-700' },
    { id: 'hopeless', label: 'Hopeless', emoji: '😞', color: 'bg-gray-200 text-gray-800' },
    { id: 'gloomy', label: 'Gloomy', emoji: '😶', color: 'bg-slate-100 text-slate-700' },
    { id: 'stressed', label: 'Stressed', emoji: '😣', color: 'bg-red-100 text-red-600' },
    { id: 'sensitive', label: 'Sensitive', emoji: '🥺', color: 'bg-pink-200 text-pink-800' },
    { id: 'numb', label: 'Numb', emoji: '😐', color: 'bg-gray-300 text-gray-900' },
    { id: 'confused', label: 'Confused', emoji: '😕', color: 'bg-amber-100 text-amber-700' },
    { id: 'distracted', label: 'Distracted', emoji: '🤪', color: 'bg-yellow-200 text-yellow-800' },
    { id: 'restless', label: 'Restless', emoji: '😬', color: 'bg-teal-100 text-teal-700' },
    { id: 'content', label: 'Content', emoji: '😌', color: 'bg-green-200 text-green-800' },
    { id: 'peaceful', label: 'Peaceful', emoji: '☮️', color: 'bg-cyan-100 text-cyan-700' },
    { id: 'confident', label: 'Confident', emoji: '😎', color: 'bg-violet-100 text-violet-700' },
    { id: 'relaxed', label: 'Relaxed', emoji: '😊', color: 'bg-lime-100 text-lime-700' },
  ];

  const getMoodEmojis = (ids: string[]) =>
    ids.map(id => moods.find(m => m.id === id)?.emoji || '😐').join(' ');

  const toggleMood = (moodId: string) => {
    setSelectedMoods(prev =>
      prev.includes(moodId) ? prev.filter(id => id !== moodId) : [...prev, moodId],
    );
  };

  const getToken = () => localStorage.getItem('accessToken');

  // ------------ Load entries + stats -------------
  useEffect(() => {
    const loadEntries = async () => {
      try {
        const token = getToken();
        if (!token) return;

        const res = await fetch(`${API_BASE}/api/journals`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          console.error('Failed to load entries, status:', res.status);
          return;
        }

        const data = await res.json();
        const entries: Entry[] = (data.entries || []).map((e: any) => ({
          id: e.id,
          date: e.date,
          moods: e.moods || [],
          text: e.body || '',
          snippet: e.body && e.body.length > 80 ? e.body.substring(0, 80) + '…' : e.body || '',
        }));

        setPastEntries(entries);
      } catch (err) {
        console.error('Failed to load entries:', err);
      }
    };

    const loadStats = async () => {
      try {
        const token = getToken();
        if (!token) return;

        setStatsLoading(true);
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;

        const res = await fetch(
          `${API_BASE}/api/journals/stats/month?year=${year}&month=${month}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!res.ok) {
          console.error('Failed to load stats, status:', res.status);
          return;
        }

        const data = await res.json();
        setStats({
          entriesCount: data.entriesCount ?? 0,
          streak: data.longestStreak ?? 0,
          mostCommonMood: data.mostCommonMood?.mood || '—',
        });
      } catch (err) {
        console.error('Failed to load stats:', err);
      } finally {
        setStatsLoading(false);
      }
    };

    loadEntries();
    loadStats();
  }, []);

  // ------------ View-all + edit modals -------------
  const [isAllOpen, setIsAllOpen] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editDraftText, setEditDraftText] = useState('');
  const [editDraftMoods, setEditDraftMoods] = useState<string[]>([]);
  const [editId, setEditId] = useState<string | null>(null);

  const startEdit = (entry: Entry) => {
    setEditId(entry.id);
    setEditDraftText(entry.text);
    setEditDraftMoods(entry.moods);
    setIsEditOpen(true);
  };

  const toggleEditMood = (moodId: string) => {
    setEditDraftMoods(prev =>
      prev.includes(moodId) ? prev.filter(id => id !== moodId) : [...prev, moodId],
    );
  };

  // ------------- Create entry -------------
  const handleSaveEntry = async () => {
    if (!currentEntry.trim() || selectedMoods.length === 0) {
      toast({
        title: 'Please complete your entry',
        description: 'Add both your mood(s) and journal entry before saving.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const token = getToken();
      if (!token) {
        toast({
          title: 'Error',
          description: 'Please log in first.',
          variant: 'destructive',
        });
        return;
      }

      const text = currentEntry.trim();
      const date = new Date().toISOString().split('T')[0];

      const res = await fetch(`${API_BASE}/api/journals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          date,
          body: text,
          moods: selectedMoods,
          title: '',
        }),
      });

      if (!res.ok) {
        console.error('Failed to save entry, status:', res.status);
        toast({ title: 'Error', description: 'Failed to save entry', variant: 'destructive' });
        return;
      }

      const data = await res.json();
      const newEntry: Entry = {
        id: data.entry.id,
        date: data.entry.date,
        moods: data.entry.moods || [],
        text: data.entry.body || '',
        snippet: text.length > 80 ? text.substring(0, 80) + '…' : text,
      };

      setPastEntries(prev => [newEntry, ...prev]);

      toast({
        title: 'Journal Entry Saved! 💕',
        description: `Your entry with ${selectedMoods.length} mood(s) has been saved successfully.`,
      });

      setCurrentEntry('');
      setSelectedMoods([]);
    } catch (err) {
      console.error('Error saving entry:', err);
      toast({ title: 'Error', description: 'Failed to save entry', variant: 'destructive' });
    }
  };

  // ------------- Update entry -------------
  const saveEdit = async () => {
    if (!editId) return;

    const text = editDraftText.trim();
    if (!text || editDraftMoods.length === 0) {
      toast({
        title: 'Please complete your edit',
        description: 'Add at least one mood and some text.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const token = getToken();
      if (!token) {
        toast({
          title: 'Error',
          description: 'Please log in first.',
          variant: 'destructive',
        });
        return;
      }

      const res = await fetch(`${API_BASE}/api/journals/${editId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          body: text,
          moods: editDraftMoods,
        }),
      });

      if (!res.ok) {
        console.error('Failed to update entry, status:', res.status);
        toast({ title: 'Error', description: 'Failed to update entry', variant: 'destructive' });
        return;
      }

      setPastEntries(prev =>
        prev.map(e =>
          e.id === editId
            ? {
                ...e,
                text,
                snippet: text.length > 80 ? text.substring(0, 80) + '…' : text,
                moods: editDraftMoods,
              }
            : e,
        ),
      );

      setIsEditOpen(false);
      setEditId(null);
      toast({ title: 'Updated!', description: 'Your entry was updated.' });
    } catch (err) {
      console.error('Error updating entry:', err);
      toast({ title: 'Error', description: 'Failed to update entry', variant: 'destructive' });
    }
  };

  // ------------- Delete entry -------------
  const deleteEntry = async (id: string) => {
    try {
      const token = getToken();
      if (!token) {
        toast({
          title: 'Error',
          description: 'Please log in first.',
          variant: 'destructive',
        });
        return;
      }

      const res = await fetch(`${API_BASE}/api/journals/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        console.error('Failed to delete entry, status:', res.status);
        toast({ title: 'Error', description: 'Failed to delete entry', variant: 'destructive' });
        return;
      }

      setPastEntries(prev => prev.filter(e => e.id !== id));
      toast({ title: 'Deleted', description: 'The entry has been removed.' });
    } catch (err) {
      console.error('Error deleting entry:', err);
      toast({ title: 'Error', description: 'Failed to delete entry', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">📖</span>
            <span className="bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">
              Journal & Mood Tracking
            </span>
          </h1>

          <p className="text-lg text-gray-300">
            Track your thoughts, feelings, and discover patterns in your emotional journey
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* New Entry */}
          <div className="lg:col-span-2">
            <div className="pcos-card p-8 animate-fade-in-up">
              <h2 className="text-2xl font-semibold mb-6 text-gray-200 flex items-center">
                <Heart className="w-6 h-6 text-pink-500 mr-2" />
                How are you feeling today?
              </h2>

              {/* Mood Selection */}
              <div className="mb-6">
                <label className="block text-gray-300 font-medium mb-3">
                  Your mood today (select as many as you'd like)
                </label>
                <div className="flex flex-wrap gap-3">
                  {moods.map(mood => (
                    <button
                      key={mood.id}
                      onClick={() => toggleMood(mood.id)}
                      className={`flex items-center space-x-2 px-4 py-3 rounded-xl transition-all duration-300 ${
                        selectedMoods.includes(mood.id)
                          ? mood.color + ' scale-105 shadow-lg ring-2 ring-pink-400'
                          : 'bg-gray-700 text-gray-300 hover:bg-pink-900/20'
                      }`}
                    >
                      <span className="text-2xl">{mood.emoji}</span>
                      <span className="font-medium">{mood.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Journal Entry */}
              <div className="mb-6">
                <label className="block text-gray-300 font-medium mb-3">
                  What's on your mind?
                </label>
                <Textarea
                  value={currentEntry}
                  onChange={e => setCurrentEntry(e.target.value)}
                  placeholder="Share your thoughts, feelings, symptoms, or anything that's important to you today..."
                  className="pcos-input min-h-[200px] resize-none"
                />
              </div>

              <Button onClick={handleSaveEntry} className="pcos-button w-full">
                Save Journal Entry ✨
              </Button>
            </div>
          </div>

          {/* Selected Moods + Stats */}
          <div className="space-y-6">
            <div className="pcos-card p-6 animate-fade-in-up stagger-1">
              <h3 className="text-lg font-semibold mb-4 text-gray-200">😊 Selected Moods</h3>
              {selectedMoods.length > 0 ? (
                <div className="space-y-3">
                  {selectedMoods.map(moodId => {
                    const mood = moods.find(m => m.id === moodId);
                    return mood ? (
                      <div
                        key={moodId}
                        className={`p-3 rounded-xl ${mood.color} flex items-center space-x-2`}
                      >
                        <span className="text-2xl">{mood.emoji}</span>
                        <span className="font-medium">{mood.label}</span>
                      </div>
                    ) : null;
                  })}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">
                  No moods selected yet. Choose from the moods above!
                </p>
              )}
            </div>

            <div className="pcos-card p-6 animate-fade-in-up stagger-2">
              <h3 className="text-lg font-semibold mb-4 text-gray-200">📈 This Month</h3>
              {statsLoading ? (
                <p className="text-gray-400 text-sm">Loading stats...</p>
              ) : (
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-300">Entries Written</span>
                    <span className="font-semibold text-white">{stats.entriesCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Streak</span>
                    <span className="font-semibold text-white">
                      {stats.streak} days {stats.streak > 0 ? '🔥' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Most Common Mood</span>
                    <span className="font-semibold text-white">{stats.mostCommonMood}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Past Entries */}
        <div className="mt-8 pcos-card p-8 animate-fade-in-up stagger-3">
          <h2 className="text-2xl font-semibold mb-6 text-gray-200 flex items-center">
            <Calendar className="w-6 h-6 text-pink-500 mr-2" />
            Recent Entries
          </h2>

          <div className="space-y-4">
            {pastEntries.length === 0 && (
              <p className="text-gray-400 text-sm">
                No entries yet. Start by writing something above 💌
              </p>
            )}

            {pastEntries.map(entry => (
              <div
                key={entry.id}
                className="border-l-4 border-pink-500 pl-4 py-3 hover:bg-gray-700/50 transition-colors duration-300 rounded-r-lg"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-400">{entry.date}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{getMoodEmojis(entry.moods)}</span>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-300 hover:text-pink-300"
                      onClick={() => startEdit(entry)}
                    >
                      <Pencil className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-300 hover:text-red-300"
                      onClick={() => deleteEntry(entry.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
                <p className="text-gray-300">{entry.snippet}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-6">
            <Button
              variant="outline"
              className="border-pink-500 text-pink-400 hover:bg-pink-900/20"
              onClick={() => setIsAllOpen(true)}
            >
              View All Entries
            </Button>
          </div>
        </div>
      </div>

      {/* View All Entries Modal */}
      <Dialog open={isAllOpen} onOpenChange={setIsAllOpen}>
        <DialogContent className="sm:max-w-2xl w-[92vw] p-0 bg-gray-900 border border-pink-800/30 max-h-[85vh] overflow-hidden rounded-2xl">
          <DialogHeader className="sticky top-0 z-10 bg-gray-900/95 backdrop-blur supports-[backdrop-filter]:bg-gray-900/70 border-b border-pink-800/20 px-6 py-4">
            <DialogTitle className="text-white">All Journal Entries</DialogTitle>
            <DialogDescription className="text-gray-400">
              Scroll to view, edit, or delete any entry.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 py-4 space-y-4 overflow-y-auto max-h-[70vh] pb-24">
            {pastEntries.length === 0 && (
              <p className="text-gray-400">No entries yet.</p>
            )}
            {pastEntries.map(entry => (
              <div
                key={entry.id}
                className="border border-pink-800/20 rounded-xl p-4 hover:bg-gray-800/40 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">{entry.date}</span>
                    <span className="text-xl">{getMoodEmojis(entry.moods)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-300 hover:text-pink-300"
                      onClick={() => startEdit(entry)}
                    >
                      <Pencil className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-300 hover:text-red-300"
                      onClick={() => deleteEntry(entry.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
                <p className="text-gray-300 whitespace-pre-line">{entry.text}</p>
              </div>
            ))}
          </div>

          <div className="sticky bottom-0 z-10 bg-gray-900/95 backdrop-blur supports-[backdrop-filter]:bg-gray-900/70 border-t border-pink-800/20 h-16 px-6 flex items-center justify-end">
            <Button variant="ghost" onClick={() => setIsAllOpen(false)}>
              <X className="w-4 h-4 mr-1" /> Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Entry Modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-xl w-[92vw] p-0 bg-gray-900 border border-pink-800/30 max-h-[85vh] overflow-hidden rounded-2xl">
          <DialogHeader className="sticky top-0 z-10 bg-gray-900/95 backdrop-blur supports-[backdrop-filter]:bg-gray-900/70 border-b border-pink-800/20 px-6 py-4">
            <DialogTitle className="text-white">Edit Entry</DialogTitle>
            <DialogDescription className="text-gray-400">
              Update your text and moods, then save.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 py-4 space-y-4 overflow-y-auto max-h-[70vh] pb-24">
            <div>
              <label className="block text-gray-300 font-medium mb-2">Moods</label>
              <div className="flex flex-wrap gap-2">
                {moods.map(m => {
                  const active = editDraftMoods.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      onClick={() => toggleEditMood(m.id)}
                      className={`flex items-center space-x-2 px-3 py-2 rounded-xl transition-all text-sm ${
                        active
                          ? m.color + ' scale-105 shadow-lg ring-2 ring-pink-400'
                          : 'bg-gray-700 text-gray-300 hover:bg-pink-900/20'
                      }`}
                    >
                      <span className="text-xl">{m.emoji}</span>
                      <span className="font-medium">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-gray-300 font-medium mb-2">Entry Text</label>
              <Textarea
                value={editDraftText}
                onChange={e => setEditDraftText(e.target.value)}
                className="pcos-input min-h-[180px] resize-none"
              />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-gray-900/95 backdrop-blur supports-[backdrop-filter]:bg-gray-900/70 border-t border-pink-800/20 h-16 px-6 flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsEditOpen(false)}>
              Cancel
            </Button>
            <Button className="pcos-button" onClick={saveEdit}>
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default Journal;
