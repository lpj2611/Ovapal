import { useState } from 'react';
import { Calendar, Weight, Droplet, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import Footer from '@/components/Footer';

type DailyLogResponse = {
  ok?: boolean;
  message?: string;
};

const initialState = {
  // required by HTML spec
  date: '',
  weight: '',
  // numeric fields with HTML defaults/ranges
  waterIntake: '0',
  fruitsVeggies: '0',
  teaCoffee: '0',
  // radios
  junkFood: '',
  exercise: '',
  mentalFatigue: '',
  onPeriod: '',
  // conditionals
  exerciseTypes: [] as string[],
  exerciseDuration: '',
  flow: '',
  cramps: '',
  // selects / others
  sleepDuration: '8',
  sleepQuality: '',
  mood: [] as string[],
  symptoms: [] as string[],
  medication: '',
  vaginalHealth: '',
  cravingLevel: '',
  stressLevel: '',
  skinChanges: [] as string[],
  bloodPressure: '',
  heartRate: '',
  notes: '',
};

const DailyLog = () => {
  const [formData, setFormData] = useState(initialState);
  const { toast } = useToast();

  const moods = [
    { id: 'Happy', label: 'Happy 😀' },
    { id: 'Energetic', label: 'Energetic ⚡' },
    { id: 'Anxious', label: 'Anxious 😟' },
    { id: 'Irritable', label: 'Irritable 😤' },
    { id: 'Sad', label: 'Sad 😢' },
    { id: 'Angry', label: 'Angry 😡' },
    { id: 'Overwhelmed', label: 'Overwhelmed 😵' },
    { id: 'Neutral', label: 'Neutral 😐' },
  ];

  const symptoms = [
    'Acne', 'Hair fall', 'Oily skin', 'Bloating', 'Cramping', 'Headache',
    'Irritability', 'Sugar cravings', 'Breast tenderness', 'Fatigue', 'None'
  ];

  const skinChanges = ['Pimples', 'Dark patches', 'Excess oil', 'None'];
  const exerciseTypeOptions = ['Cardio', 'Yoga', 'Strength', 'Walk'];

  const showExerciseDetails = formData.exercise === 'Yes';
  const showPeriodDetails = formData.onPeriod === 'Yes';

  const toggleInArray = (key: 'mood' | 'symptoms' | 'skinChanges' | 'exerciseTypes', value: string) => {
    setFormData(prev => {
      const arr = prev[key];
      return {
        ...prev,
        [key]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.date || !formData.weight) {
      toast({
        title: 'Missing required fields',
        description: 'Please fill Date and Body Weight.',
        variant: 'destructive',
      });
      return;
    }

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      toast({
        title: 'Session expired',
        description: 'Please sign in again.',
        variant: 'destructive',
      });
      return;
    }

    // Map formData -> backend schema fields (see DailyLog.js)
    const payload = {
      date: formData.date,                         // "YYYY-MM-DD"
      weightKg: formData.weight,                  // schema will convert to Number
      bloodPressure: formData.bloodPressure || undefined,
      heartRateBpm: formData.heartRate || undefined,

      waterIntakeGlasses: formData.waterIntake,
      fruitsVeggiesServings: formData.fruitsVeggies,
      teaCoffeeServings: formData.teaCoffee,
      junkFood: formData.junkFood || undefined,

      exercise: formData.exercise || undefined,
      exerciseTypes: formData.exerciseTypes,
      exerciseDuration: formData.exerciseDuration || undefined,

      sleepDurationHours: formData.sleepDuration,
      sleepQuality: formData.sleepQuality || undefined,

      mood: formData.mood,
      mentalFatigue: formData.mentalFatigue || undefined,

      onPeriod: formData.onPeriod || undefined,
      flow: formData.flow || undefined,
      cramps: formData.cramps || undefined,

      symptoms: formData.symptoms,
      medication: formData.medication || undefined,
      vaginalHealth: formData.vaginalHealth || undefined,

      cravingLevel: formData.cravingLevel || undefined,
      stressLevel: formData.stressLevel || undefined,
      skinChanges: formData.skinChanges,

      notes: formData.notes || '',
    };

    try {
      const res = await fetch('http://localhost:5000/api/dailylogs', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      let data: DailyLogResponse = {};
try {
      data = (await res.json()) as DailyLogResponse;
      } catch {
        data = {};
      }

      if (!res.ok || !data.ok) {
        toast({
          title: 'Could not save log',
          description: data.message || `Server error: ${res.status}`,
          variant: 'destructive',
        });
        return;
      }


      toast({
        title: 'Daily Log Saved! 💕',
        description: 'Your health data has been recorded to your account.',
      });

      setFormData(initialState);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Daily log submit error:', err);
      toast({
        title: 'Network error',
        description: 'Could not reach the server. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">📝</span>
            <span className="bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">
              PCOS Daily Log Form
            </span>
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="pcos-card p-8 animate-fade-in-up stagger-1">
          <div className="grid md:grid-cols-2 gap-8">
            {/* Date (required) */}
            <div className="space-y-2">
              <Label className="flex items-center space-x-2 text-gray-300 font-medium">
                <Calendar className="w-4 h-4 text-pink-500" />
                <span>Date:</span>
              </Label>
              <Input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="pcos-input"
              />
            </div>

            {/* Weight (required, step=0.1) */}
            <div className="space-y-2">
              <Label className="flex items-center space-x-2 text-gray-300 font-medium">
                <Weight className="w-4 h-4 text-pink-500" />
                <span>🌡️ Body Weight Today (kg):</span>
              </Label>
              <Input
                type="number"
                step="0.1"
                required
                value={formData.weight}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                className="pcos-input"
              />
            </div>

            {/* Water Intake */}
            <div className="space-y-2">
              <Label className="flex items-center space-x-2 text-gray-300 font-medium">
                <Droplet className="w-4 h-4 text-blue-500" />
                <span>💧 Water Intake (glasses):</span>
              </Label>
              <Input
                type="number"
                min={0}
                max={20}
                step={1}
                value={formData.waterIntake}
                onChange={(e) => setFormData({ ...formData, waterIntake: e.target.value })}
                className="pcos-input"
              />
            </div>

            {/* Junk/Fast Food Today */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">🍽️ Junk/Fast Food Today:</Label>
              <div className="flex space-x-6">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="junkFood"
                      value={option}
                      checked={formData.junkFood === option}
                      onChange={(e) => setFormData({ ...formData, junkFood: e.target.value })}
                    />
                    <span className="text-gray-300">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Fruits/Veggies */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">🥗 Servings of Fruits/Veggies:</Label>
              <Input
                type="number"
                min={0}
                max={20}
                step={1}
                value={formData.fruitsVeggies}
                onChange={(e) => setFormData({ ...formData, fruitsVeggies: e.target.value })}
                className="pcos-input"
              />
            </div>

            {/* Tea/Coffee */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">☕ Tea/Coffee Consumed:</Label>
              <Input
                type="number"
                min={0}
                max={20}
                step={1}
                value={formData.teaCoffee}
                onChange={(e) => setFormData({ ...formData, teaCoffee: e.target.value })}
                className="pcos-input"
              />
            </div>

            {/* Exercise Yes/No + details */}
            <div className="space-y-2 md:col-span-2">
              <Label className="text-gray-300 font-medium">🧘‍♀️ Did you exercise today?</Label>
              <div className="flex space-x-6">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="exercise"
                      value={option}
                      checked={formData.exercise === option}
                      onChange={(e) => setFormData({ ...formData, exercise: e.target.value })}
                    />
                    <span className="text-gray-300">{option}</span>
                  </label>
                ))}
              </div>

              {showExerciseDetails && (
                <div className="mt-4 rounded-xl border border-white/10 p-4">
                  <Label className="text-gray-300 font-medium">If Yes, Type:</Label>
                  <div className="flex flex-wrap gap-4 mt-2">
                    {exerciseTypeOptions.map((t) => (
                      <label key={t} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          value={t}
                          checked={formData.exerciseTypes.includes(t)}
                          onChange={() => toggleInArray('exerciseTypes', t)}
                        />
                        <span className="text-gray-300">{t}</span>
                      </label>
                    ))}
                  </div>

                  <div className="mt-4">
                    <Label className="text-gray-300 font-medium">Duration:</Label>
                    <Select
                      value={formData.exerciseDuration}
                      onValueChange={(value) => setFormData({ ...formData, exerciseDuration: value })}
                    >
                      <SelectTrigger className="pcos-input mt-2 w-full md:w-64">
                        <SelectValue placeholder="< 15 min" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="<15 min">&lt; 15 min</SelectItem>
                        <SelectItem value="15–30 min">15–30 min</SelectItem>
                        <SelectItem value="30–60 min">30–60 min</SelectItem>
                        <SelectItem value="60+ min">60+ min</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            {/* Sleep */}
            <div className="space-y-2">
              <Label className="flex items-center space-x-2 text-gray-300 font-medium">
                <Moon className="w-4 h-4 text-indigo-500" />
                <span>💤 Sleep Duration (hours):</span>
              </Label>
              <Input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={formData.sleepDuration}
                onChange={(e) => setFormData({ ...formData, sleepDuration: e.target.value })}
                className="pcos-input"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">Sleep Quality:</Label>
              <Select
                value={formData.sleepQuality}
                onValueChange={(value) => setFormData({ ...formData, sleepQuality: value })}
              >
                <SelectTrigger className="pcos-input">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Restful">Restful 😌</SelectItem>
                  <SelectItem value="Okayish">Okayish 😐</SelectItem>
                  <SelectItem value="Poor">Poor 😫</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Mood */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">😟 Mood Today:</Label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {moods.map((m) => (
                <label key={m.id} className="symptom-checkbox cursor-pointer">
                  <input
                    type="checkbox"
                    value={m.id}
                    checked={formData.mood.includes(m.id)}
                    onChange={() => toggleInArray('mood', m.id)}
                    className="mr-2"
                  />
                  <span className="text-gray-300">{m.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Mental Fatigue */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">🧠 Felt mentally fatigued or overwhelmed?</Label>
            <div className="flex space-x-6">
              {['Yes', 'No'].map((option) => (
                <label key={option} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="mentalFatigue"
                    value={option}
                    checked={formData.mentalFatigue === option}
                    onChange={(e) => setFormData({ ...formData, mentalFatigue: e.target.value })}
                  />
                  <span className="text-gray-300">{option}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Period + details */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">🩸 Currently on period?</Label>
            <div className="flex space-x-6">
              {['Yes', 'No'].map((option) => (
                <label key={option} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="onPeriod"
                    value={option}
                    checked={formData.onPeriod === option}
                    onChange={(e) => setFormData({ ...formData, onPeriod: e.target.value })}
                  />
                  <span className="text-gray-300">{option}</span>
                </label>
              ))}
            </div>

            {showPeriodDetails && (
              <div className="mt-4 rounded-xl border border-white/10 p-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-gray-300 font-medium">Flow:</Label>
                    <Select
                      value={formData.flow}
                      onValueChange={(value) => setFormData({ ...formData, flow: value })}
                    >
                      <SelectTrigger className="pcos-input mt-2">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Light">Light</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Heavy">Heavy</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-gray-300 font-medium">Cramps:</Label>
                    <Select
                      value={formData.cramps}
                      onValueChange={(value) => setFormData({ ...formData, cramps: value })}
                    >
                      <SelectTrigger className="pcos-input mt-2">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="None">None</SelectItem>
                        <SelectItem value="Mild">Mild</SelectItem>
                        <SelectItem value="Moderate">Moderate</SelectItem>
                        <SelectItem value="Severe">Severe</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Symptoms */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">⚠️ Symptoms today:</Label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {symptoms.map((s) => (
                <label key={s} className="symptom-checkbox cursor-pointer">
                  <input
                    type="checkbox"
                    value={s}
                    checked={formData.symptoms.includes(s)}
                    onChange={() => toggleInArray('symptoms', s)}
                    className="mr-2"
                  />
                  <span className="text-gray-300">{s}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Medication + vaginal health + cravings + stress */}
          <div className="grid md:grid-cols-2 gap-8 mt-8">
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">💊 PCOS medication/supplements today:</Label>
              <Select
                value={formData.medication}
                onValueChange={(value) => setFormData({ ...formData, medication: value })}
              >
                <SelectTrigger className="pcos-input">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Yes">Yes</SelectItem>
                  <SelectItem value="No">No</SelectItem>
                  <SelectItem value="NA">Not Applicable</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">
                🧬 Abnormal discharge or changes in vaginal health?
              </Label>
              <Select
                value={formData.vaginalHealth}
                onValueChange={(value) => setFormData({ ...formData, vaginalHealth: value })}
              >
                <SelectTrigger className="pcos-input">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Yes">Yes</SelectItem>
                  <SelectItem value="No">No</SelectItem>
                  <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">🍫 Craving level:</Label>
              <Select
                value={formData.cravingLevel}
                onValueChange={(value) => setFormData({ ...formData, cravingLevel: value })}
              >
                <SelectTrigger className="pcos-input">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="None">None</SelectItem>
                  <SelectItem value="Mild">Mild</SelectItem>
                  <SelectItem value="Strong">Strong</SelectItem>
                  <SelectItem value="Intense">Intense</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">💭 Stress level:</Label>
              <Select
                value={formData.stressLevel}
                onValueChange={(value) => setFormData({ ...formData, stressLevel: value })}
              >
                <SelectTrigger className="pcos-input">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Low">Low 😌</SelectItem>
                  <SelectItem value="Moderate">Moderate 😐</SelectItem>
                  <SelectItem value="High">High 😣</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Skin changes */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">🧴 Skin changes:</Label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {skinChanges.map((change) => (
                <label key={change} className="symptom-checkbox cursor-pointer">
                  <input
                    type="checkbox"
                    value={change}
                    checked={formData.skinChanges.includes(change)}
                    onChange={() => toggleInArray('skinChanges', change)}
                    className="mr-2"
                  />
                  <span className="text-gray-300">{change}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Vitals */}
          <div className="grid md:grid-cols-2 gap-8 mt-8">
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">🩺 Blood Pressure</Label>
              <Input
                placeholder="e.g. 120/80"
                value={formData.bloodPressure}
                onChange={(e) => setFormData({ ...formData, bloodPressure: e.target.value })}
                className="pcos-input"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-300 font-medium">Heart Rate (bpm)</Label>
              <Input
                type="number"
                value={formData.heartRate}
                onChange={(e) => setFormData({ ...formData, heartRate: e.target.value })}
                className="pcos-input"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="mt-8 space-y-2">
            <Label className="text-gray-300 font-medium">📓 Notes / Journal:</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="pcos-input min-h-[120px]"
            />
          </div>

          <div className="mt-8 text-center">
            <Button type="submit" className="pcos-button text-lg px-12 py-4">
              Submit
            </Button>
          </div>
        </form>
      </div>
      <Footer />
    </div>
  );
};

export default DailyLog;
