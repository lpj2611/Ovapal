import { useState } from 'react';
import { Play, Clock, Zap, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import Footer from "@/components/Footer";

const ExerciseRecommendations = () => {
  const [activePhase, setActivePhase] = useState('menstrual');
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [completedWorkouts, setCompletedWorkouts] = useState<Set<string>>(new Set());

  const handleWorkoutComplete = async (workoutTitle: string, duration: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        toast({ title: 'Error', description: 'Please log in first', variant: 'destructive' });
        return;
      }

      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

      const res = await fetch('http://localhost:5000/api/workouts/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({
          title: workoutTitle,
          date: today,
        }),
      });

      if (!res.ok) {
        console.error('Workout completion failed with status', res.status);
        toast({ title: 'Error', description: 'Failed to save workout', variant: 'destructive' });
        return;
      }

      setCompletedWorkouts(new Set([...completedWorkouts, workoutTitle]));
      toast({ title: 'Success', description: `${workoutTitle} marked as complete!` });
    } catch (err) {
      console.error('Error marking workout:', err);
      toast({ title: 'Error', description: 'Failed to save workout', variant: 'destructive' });
    }
  };

  const phases = [
    { id: 'menstrual', name: 'Menstrual Phase', emoji: '🩸', color: 'from-red-400 to-pink-400' },
    { id: 'follicular', name: 'Follicular Phase', emoji: '🌱', color: 'from-green-400 to-blue-400' },
    { id: 'ovulation', name: 'Ovulation Phase', emoji: '🌸', color: 'from-purple-400 to-pink-400' },
    { id: 'luteal', name: 'Luteal Phase', emoji: '🍂', color: 'from-orange-400 to-red-400' },
  ];

  const exercises = {
    menstrual: [
      {
        title: 'Gentle Yoga Flow',
        description: 'Restorative poses to ease cramps and reduce stress during your period',
        duration: '15 mins',
        intensity: 'Low',
        type: 'Flexibility',
        benefits: ['Reduces cramps', 'Stress relief', 'Improves circulation'],
        image: '🧘‍♀️',
        videoId: 'EvMTrP8eRvM'
      },
      {
        title: 'Pelvic & Lower Back Mobility',
        description: 'Cat–Cow, pelvic tilts, and gentle hip circles to ease cramps and back tension',
        duration: '10-12 mins',
        intensity: 'Low',
        type: 'Mobility',
        benefits: ['Eases lower back pain', 'Relieves pelvic tension', 'Improves circulation'],
        image: '🧎‍♀️',
        videoId: 'zeWO_635loM'
      },
      {
        title: 'PMS Relief Mobility Flow',
        description: 'Gentle hips–low back mobility to reduce cramps and tension',
        duration: '15 mins',
        intensity: 'Low',
        type: 'Mobility',
        benefits: ['Lower back relief', 'Pelvic ease', 'Circulation'],
        image: '🧎‍♀️',
        videoId: '2X78NWuRfJU'
      },
      {
        title: 'Gentle Stretching',
        description: 'Light stretches to ease muscle tension and improve flexibility',
        duration: '20 mins',
        intensity: 'Low',
        type: 'Flexibility',
        benefits: ['Muscle relaxation', 'Pain relief', 'Better sleep'],
        image: '🤸‍♀️',
        videoId: 'sTANio_2E0Q'
      },
      {
        title: 'Restorative Pilates',
        description: 'Gentle pilates movements for core stability without strain',
        duration: '10 mins',
        intensity: 'Low',
        type: 'Strength',
        benefits: ['Core stability', 'Gentle strengthening', 'Mind-body connection'],
        image: '🧘',
        videoId: '4pKly2JojMw'
      },
      {
        title: 'Meditation Session',
        description: 'Guided meditation to manage period-related mood changes',
        duration: '10 mins',
        intensity: 'Low',
        type: 'Mindfulness',
        benefits: ['Stress reduction', 'Emotional balance', 'Better focus'],
        image: '🕯️',
        videoId: 'ZToicYcHIOU'
      }
    ],
    follicular: [
      {
        title: 'Power Yoga Session',
        description: 'Dynamic flow to build strength as energy levels rise',
        duration: '25 mins',
        intensity: 'Medium',
        type: 'Strength',
        benefits: ['Builds strength', 'Increases flexibility', 'Boosts energy'],
        image: '🤸‍♀️',
        videoId: 'Eml2xnoLpYE'
      },
      {
        title: 'Cardio Dance',
        description: 'Fun dance workout to match your increasing energy',
        duration: '30 mins',
        intensity: 'Medium',
        type: 'Cardio',
        benefits: ['Cardiovascular health', 'Mood enhancement', 'Coordination'],
        image: '💃',
        videoId: 'm5MmlNf1rzU'
      },
      {
        title: 'Full Body Cardio',
        description: 'Full Body Cardio routine optimized for follicular phase',
        duration: '20 mins',
        intensity: 'High',
        type: 'Strength',
        benefits: ['Muscle building', 'Bone density', 'Metabolism boost'],
        image: '🏋️‍♀️',
        videoId: 'UBMk30rjy0o'
      },
      {
        title: 'Bodyweight Strength Circuit',
        description: 'Squats, lunges, push-ups, and planks—no equipment, full body',
        duration: '30 mins',
        intensity: 'Medium',
        type: 'Strength',
        benefits: ['Lean muscle', 'Core stability', 'Better posture'],
        image: '💪',
        videoId: 'nq7RJYzkdAI'
      },
      {
        title: 'Intermediate Pilates',
        description: 'Core-focused pilates routine for building strength',
        duration: '30 mins',
        intensity: 'Medium',
        type: 'Strength',
        benefits: ['Core strength', 'Flexibility', 'Body alignment'],
        image: '🤸',
        videoId: 'lBCBSy9cNT0'
      },
      {
        title: 'Low-Impact HIIT (No Jump)',
        description: 'Intervals with no jumps—great for rising energy without joint strain',
        duration: '20–25 mins',
        intensity: 'Medium',
        type: 'HIIT',
        benefits: ['Cardio fitness', 'Fat burn', 'Joint-friendly'],
        image: '⚡',
        videoId: 'JkVHrA5o23o'
      }
    ],
    ovulation: [
      {
        title: 'HIIT Workout',
        description: 'High-intensity intervals when you have peak energy',
        duration: '30 mins',
        intensity: 'High',
        type: 'HIIT',
        benefits: ['Fat burning', 'Cardio fitness', 'Time efficient'],
        image: '🔥',
        videoId: 'ml6cT4AZdqI'
      },
      {
        title: 'Advanced Yoga Flow',
        description: 'Challenging yoga sequences for peak fitness',
        duration: '30-32 mins',
        intensity: 'High',
        type: 'Flexibility + Strength',
        benefits: ['Advanced poses', 'Mental focus', 'Full body strength'],
        image: '🧘‍♀️',
        videoId: '5rJ1NSG5Ndc'
      },
      {
        title: 'Circuit Training',
        description: 'High-intensity circuit combining cardio and strength',
        duration: '30 mins',
        intensity: 'High',
        type: 'HIIT',
        benefits: ['Full body conditioning', 'Time efficient', 'Metabolic boost'],
        image: '💪',
        videoId: 'kZDvg92tTMc'
      },
      {
        title: 'Crossfit Style Workout',
        description: 'Functional fitness movements at high intensity',
        duration: '~40 mins',
        intensity: 'High',
        type: 'Strength + Cardio',
        benefits: ['Functional strength', 'Athletic performance', 'Mental toughness'],
        image: '🏃‍♀️',
        videoId: '_9Lmj4YE1R8'
      },
      {
        title: 'Athletic HIIT Ladder',
        description: 'Speed skaters, mountain climbers, squat thrusters — pure bodyweight',
        duration: '20 mins',
        intensity: 'High',
        type: 'HIIT',
        benefits: ['Explosive power', 'Endurance', 'Full-body conditioning'],
        image: '🏃‍♀️',
        videoId: 'cZnsLVArIt8'
      },
      {
        title: 'Tabata Bodyweight Blast',
        description: '4×4 Tabata rounds with short rests—no equipment',
        duration: '20 mins',
        intensity: 'High',
        type: 'HIIT',
        benefits: ['Metabolic boost', 'VO₂ max', 'Time efficient'],
        image: '⏱️',
        videoId: '1V3LgKFZ3dI'
      }
    ],
    luteal: [
      {
        title: 'Pilates Flow',
        description: 'Core-strengthening exercises as energy starts to decline',
        duration: '10 mins',
        intensity: 'Medium',
        type: 'Strength',
        benefits: ['Core strength', 'Posture', 'Mind-body connection'],
        image: '🤸',
        videoId: '07dTsTjSObQ'
      },
      {
        title: 'Yin Yoga',
        description: 'Slow, meditative poses to prepare for the next cycle',
        duration: '10 mins',
        intensity: 'Low',
        type: 'Flexibility',
        benefits: ['Deep relaxation', 'Flexibility', 'Stress reduction'],
        image: '🕯️',
        videoId: 'MXmHkKSjk74'
      },
      {
        title: 'Deep Breathing Exercise',
        description: 'Pranayama breathing techniques to manage pain and stress',
        duration: '5 mins',
        intensity: 'Low',
        type: 'Mindfulness',
        benefits: ['Pain relief', 'Relaxation', 'Hormonal balance'],
        image: '🌬️',
        videoId: 'YRPh_GaiL8s'
      },
      {
        title: 'Gentle Low-Impact Cardio',
        description: 'Rhythmic step-taps, side steps, and arm flows—no jumps',
        duration: '20 mins',
        intensity: 'Low',
        type: 'Cardio',
        benefits: ['Mood lift', 'Light sweat', 'Joint-friendly'],
        image: '🎵',
        videoId: 'cA11MYXhBfI'
      },
      {
        title: 'Pelvic Floor & Core (No Equipment)',
        description: 'Breath-led deep core, pelvic tilts, dead-bugs, and bridges',
        duration: '15 mins',
        intensity: 'Low',
        type: 'Core',
        benefits: ['Core stability', 'Pelvic support', 'Reduced bloating'],
        image: '🌸',
        videoId: 'H1vRDDcCMIs'
      },
      {
        title: 'Bedtime Stretch for Better Sleep',
        description: 'Soft full-body stretch + breathing to wind down',
        duration: '20 mins',
        intensity: 'Low',
        type: 'Recovery',
        benefits: ['Nervous system calm', 'Sleep quality', 'Stress relief'],
        image: '🌙',
        videoId: 'v7SN-d4qXx0'
      }
    ]
  };

  const getIntensityColor = (intensity: string) => {
    switch (intensity) {
      case 'Low': return 'bg-green-900/30 text-green-300 border border-green-700/30';
      case 'Medium': return 'bg-yellow-900/30 text-yellow-300 border border-yellow-700/30';
      case 'High': return 'bg-red-900/30 text-red-300 border border-red-700/30';
      default: return 'bg-gray-900/30 text-gray-300 border border-gray-700/30';
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">🧘‍♀️</span>
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Exercise Recommendations
            </span>
          </h1>

          <p className="text-lg text-gray-300">
            Cycle-synced workouts designed specifically for your PCOS journey
          </p>
        </div>

        {/* Phase Selector */}
        <div className="flex flex-wrap justify-center gap-4 mb-8">
          {phases.map((phase) => (
            <button
              key={phase.id}
              onClick={() => setActivePhase(phase.id)}
              className={`px-6 py-3 rounded-2xl font-medium transition-all duration-300 ${
                activePhase === phase.id
                  ? `bg-gradient-to-r ${phase.color} text-white shadow-lg scale-105`
                  : 'bg-gray-800/60 text-gray-300 hover:bg-pink-900/20 border border-pink-800/30'
              }`}
            >
              {phase.emoji} {phase.name}
            </button>
          ))}
        </div>

        {/* Exercise Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {exercises[activePhase].map((exercise, index) => (
            <div key={index} className="pcos-card p-6 group hover:scale-105 transition-all duration-500">
              <div className="text-6xl mb-4 text-center">{exercise.image}</div>

              <h3 className="text-lg font-semibold text-white mb-2">{exercise.title}</h3>
              <p className="text-gray-300 mb-4 text-sm leading-relaxed">{exercise.description}</p>

              {/* YouTube Video Embed */}
              <div className="mb-4 rounded-lg overflow-hidden">
                <iframe
                  width="100%"
                  height="200"
                  src={`https://www.youtube.com/embed/${exercise.videoId}`}
                  title={exercise.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="rounded-lg"
                ></iframe>
              </div>

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-4 text-sm text-gray-400">
                  <div className="flex items-center space-x-1">
                    <Clock className="w-4 h-4" />
                    <span>{exercise.duration}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Zap className="w-4 h-4" />
                    <span>{exercise.type}</span>
                  </div>
                </div>
                <span className={`px-2 py-1 text-xs rounded-full ${getIntensityColor(exercise.intensity)}`}>
                  {exercise.intensity}
                </span>
              </div>

              <div className="mb-4">
                <div className="flex flex-wrap gap-2">
                  {exercise.benefits.map((benefit, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-pink-900/30 text-pink-300 text-xs rounded-full border border-pink-700/30"
                    >
                      {benefit}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Button
                  onClick={() => setSelectedVideo(exercise.videoId)}
                  className="w-full bg-gradient-to-r from-pink-400 to-purple-400 hover:from-pink-500 hover:to-purple-500"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Start Workout
                </Button>
                <Button
                  onClick={() => handleWorkoutComplete(exercise.title, exercise.duration)}
                  variant="outline"
                  className="w-full"
                >
                  {completedWorkouts.has(exercise.title) ? (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2 text-green-400" />
                      Completed Today
                    </>
                  ) : (
                    'Mark as Complete'
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Video Modal */}
        <Dialog open={selectedVideo !== null} onOpenChange={() => setSelectedVideo(null)}>
          <DialogContent className="max-w-4xl bg-gray-900 border border-pink-700/30">
            <DialogHeader>
              <DialogTitle className="text-white text-xl">Workout Video</DialogTitle>
            </DialogHeader>
            {selectedVideo && (
              <div className="aspect-video w-full">
                <iframe
                  width="100%"
                  height="100%"
                  src={`https://www.youtube.com/embed/${selectedVideo}?autoplay=1`}
                  title="Workout Video"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="rounded-lg"
                ></iframe>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
      <Footer />
    </div>
  );
};

export default ExerciseRecommendations;
