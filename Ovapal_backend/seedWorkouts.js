require('dotenv').config();
const mongoose = require('mongoose');
const Workout = require('./models/Workout');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

const workouts = [
  // ============================
  // MENSTRUAL PHASE
  // ============================

  {
    title: 'Gentle Yoga Flow',
    videoId: 'EvMTrP8eRvM',
    duration: '15 mins',
    intensity: 'Low',
    type: 'Flexibility',
    phase: 'menstrual',
    benefits: ['Reduces cramps', 'Stress relief', 'Improves circulation']
  },
  {
    title: 'Pelvic & Lower Back Mobility',
    videoId: 'zeWO_635loM',
    duration: '10-12 mins',
    intensity: 'Low',
    type: 'Mobility',
    phase: 'menstrual',
    benefits: ['Eases lower back pain', 'Relieves pelvic tension', 'Improves circulation']
  },
  {
    title: 'PMS Relief Mobility Flow',
    videoId: '2X78NWuRfJU',
    duration: '15 mins',
    intensity: 'Low',
    type: 'Mobility',
    phase: 'menstrual',
    benefits: ['Lower back relief', 'Pelvic ease', 'Circulation']
  },
  {
    title: 'Gentle Stretching',
    videoId: 'sTANio_2E0Q',
    duration: '20 mins',
    intensity: 'Low',
    type: 'Flexibility',
    phase: 'menstrual',
    benefits: ['Muscle relaxation', 'Pain relief', 'Better sleep']
  },
  {
    title: 'Restorative Pilates',
    videoId: '4pKly2JojMw',
    duration: '10 mins',
    intensity: 'Low',
    type: 'Strength',
    phase: 'menstrual',
    benefits: ['Core stability', 'Gentle strengthening', 'Mind-body connection']
  },
  {
    title: 'Meditation Session',
    videoId: 'ZToicYcHIOU',
    duration: '10 mins',
    intensity: 'Low',
    type: 'Mindfulness',
    phase: 'menstrual',
    benefits: ['Stress reduction', 'Emotional balance', 'Better focus']
  },

  // ============================
  // FOLLICULAR PHASE
  // ============================

  {
    title: 'Power Yoga Session',
    videoId: 'Eml2xnoLpYE',
    duration: '25 mins',
    intensity: 'Medium',
    type: 'Strength',
    phase: 'follicular',
    benefits: ['Builds strength', 'Increases flexibility', 'Boosts energy']
  },
  {
    title: 'Cardio Dance',
    videoId: 'm5MmlNf1rzU',
    duration: '30 mins',
    intensity: 'Medium',
    type: 'Cardio',
    phase: 'follicular',
    benefits: ['Cardiovascular health', 'Mood enhancement', 'Coordination']
  },
  {
    title: 'Full Body Cardio',
    videoId: 'UBMk30rjy0o',
    duration: '20 mins',
    intensity: 'High',
    type: 'Strength',
    phase: 'follicular',
    benefits: ['Muscle building', 'Bone density', 'Metabolism boost']
  },
  {
    title: 'Bodyweight Strength Circuit',
    videoId: 'nq7RJYzkdAI',
    duration: '30 mins',
    intensity: 'Medium',
    type: 'Strength',
    phase: 'follicular',
    benefits: ['Lean muscle', 'Core stability', 'Better posture']
  },
  {
    title: 'Intermediate Pilates',
    videoId: 'lBCBSy9cNT0',
    duration: '30 mins',
    intensity: 'Medium',
    type: 'Strength',
    phase: 'follicular',
    benefits: ['Core strength', 'Flexibility', 'Body alignment']
  },
  {
    title: 'Low-Impact HIIT (No Jump)',
    videoId: 'JkVHrA5o23o',
    duration: '20–25 mins',
    intensity: 'Medium',
    type: 'HIIT',
    phase: 'follicular',
    benefits: ['Cardio fitness', 'Fat burn', 'Joint-friendly']
  },

  // ============================
  // OVULATION PHASE
  // ============================

  {
    title: 'HIIT Workout',
    videoId: 'ml6cT4AZdqI',
    duration: '30 mins',
    intensity: 'High',
    type: 'HIIT',
    phase: 'ovulation',
    benefits: ['Fat burning', 'Cardio fitness', 'Time efficient']
  },
  {
    title: 'Advanced Yoga Flow',
    videoId: '5rJ1NSG5Ndc',
    duration: '30-32 mins',
    intensity: 'High',
    type: 'Flexibility + Strength',
    phase: 'ovulation',
    benefits: ['Advanced poses', 'Mental focus', 'Full body strength']
  },
  {
    title: 'Circuit Training',
    videoId: 'kZDvg92tTMc',
    duration: '30 mins',
    intensity: 'High',
    type: 'HIIT',
    phase: 'ovulation',
    benefits: ['Full body conditioning', 'Time efficient', 'Metabolic boost']
  },
  {
    title: 'Crossfit Style Workout',
    videoId: '_9Lmj4YE1R8',
    duration: '~40 mins',
    intensity: 'High',
    type: 'Strength + Cardio',
    phase: 'ovulation',
    benefits: ['Functional strength', 'Athletic performance', 'Mental toughness']
  },
  {
    title: 'Athletic HIIT Ladder',
    videoId: 'cZnsLVArIt8',
    duration: '20 mins',
    intensity: 'High',
    type: 'HIIT',
    phase: 'ovulation',
    benefits: ['Explosive power', 'Endurance', 'Full-body conditioning']
  },
  {
    title: 'Tabata Bodyweight Blast',
    videoId: '1V3LgKFZ3dI',
    duration: '20 mins',
    intensity: 'High',
    type: 'HIIT',
    phase: 'ovulation',
    benefits: ['Metabolic boost', 'VO₂ max', 'Time efficient']
  },

  // ============================
  // LUTEAL PHASE
  // ============================

  {
    title: 'Pilates Flow',
    videoId: '07dTsTjSObQ',
    duration: '10 mins',
    intensity: 'Medium',
    type: 'Strength',
    phase: 'luteal',
    benefits: ['Core strength', 'Posture', 'Mind-body connection']
  },
  {
    title: 'Yin Yoga',
    videoId: 'MXmHkKSjk74',
    duration: '10 mins',
    intensity: 'Low',
    type: 'Flexibility',
    phase: 'luteal',
    benefits: ['Deep relaxation', 'Flexibility', 'Stress reduction']
  },
  {
    title: 'Deep Breathing Exercise',
    videoId: 'YRPh_GaiL8s',
    duration: '5 mins',
    intensity: 'Low',
    type: 'Mindfulness',
    phase: 'luteal',
    benefits: ['Pain relief', 'Relaxation', 'Hormonal balance']
  },
  {
    title: 'Gentle Low-Impact Cardio',
    videoId: 'cA11MYXhBfI',
    duration: '20 mins',
    intensity: 'Low',
    type: 'Cardio',
    phase: 'luteal',
    benefits: ['Mood lift', 'Light sweat', 'Joint-friendly']
  },
  {
    title: 'Pelvic Floor & Core (No Equipment)',
    videoId: 'H1vRDDcCMIs',
    duration: '15 mins',
    intensity: 'Low',
    type: 'Core',
    phase: 'luteal',
    benefits: ['Core stability', 'Pelvic support', 'Reduced bloating']
  },
  {
    title: 'Bedtime Stretch for Better Sleep',
    videoId: 'v7SN-d4qXx0',
    duration: '20 mins',
    intensity: 'Low',
    type: 'Recovery',
    phase: 'luteal',
    benefits: ['Nervous system calm', 'Sleep quality', 'Stress relief']
  }
];

async function seed() {
  try {
    console.log('Connecting to MongoDB…');
    await mongoose.connect(MONGO_URI);

    console.log('Seeding workouts…');
    for (const w of workouts) {
      await Workout.updateOne(
        { title: w.title },
        { $set: w },
        { upsert: true }
      );
    }

    console.log('DONE! All workouts inserted successfully.');
    process.exit(0);
  } catch (err) {
    console.error('ERROR SEEDING:', err);
    process.exit(1);
  }
}

seed();
