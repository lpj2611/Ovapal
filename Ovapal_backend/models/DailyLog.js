
const { Schema, model } = require('mongoose');

/** Enumerations taken exactly from the UI */
const YES_NO = ['Yes', 'No'];
const EXERCISE_TYPES = ['Cardio', 'Yoga', 'Strength', 'Walk'];
// NOTE: the second value uses an en dash (–) to match UI exactly
const EXERCISE_DURATION = ['<15 min', '15–30 min', '30–60 min', '60+ min'];
const SLEEP_QUALITY = ['Restful', 'Okayish', 'Poor'];
const MOODS = ['Happy','Energetic','Anxious','Irritable','Sad','Angry','Overwhelmed','Neutral'];
const FLOW = ['Light','Medium','Heavy'];
const CRAMPS = ['None','Mild','Moderate','Severe'];
const SYMPTOMS = [
  'Acne','Hair fall','Oily skin','Bloating','Cramping','Headache',
  'Irritability','Sugar cravings','Breast tenderness','Fatigue','None'
];
const MEDICATION = ['Yes','No','NA']; // UI value is "NA" for Not Applicable
const VAGINAL_HEALTH = ['Yes','No','Prefer not to say'];
const CRAVING_LEVEL = ['None','Mild','Strong','Intense'];
const STRESS_LEVEL = ['Low','Moderate','High'];
const SKIN_CHANGES = ['Pimples','Dark patches','Excess oil','None'];

const numberSetter = v => (v === '' || v == null ? undefined : Number(v));
const dateSetter = v => (v ? new Date(v) : v);
const trimSetter = v => (typeof v === 'string' ? v.trim() : v);

const dailyLogSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    /** Core date (required in UI) */
    date: { type: Date, required: true, set: dateSetter },

    /** Body metrics */
    weightKg: { type: Number, required: true, min: 0, set: numberSetter },           // "🌡️ Body Weight Today (kg)"
    bloodPressure: { type: String, set: trimSetter },                                 // e.g. "120/80"
    heartRateBpm: { type: Number, min: 0, max: 300, set: numberSetter },

    /** Hydration & diet */
    waterIntakeGlasses: { type: Number, min: 0, max: 20, set: numberSetter },        // 0–20
    fruitsVeggiesServings: { type: Number, min: 0, max: 20, set: numberSetter },     // 0–20
    teaCoffeeServings: { type: Number, min: 0, max: 20, set: numberSetter },         // 0–20
    junkFood: { type: String, enum: YES_NO },                                        // Yes/No (radio)

    /** Exercise */
    exercise: { type: String, enum: YES_NO },                                        // Yes/No (radio)
    exerciseTypes: [{ type: String, enum: EXERCISE_TYPES, default: undefined }],     // checkboxes (only if exercise=Yes)
    exerciseDuration: { type: String, enum: EXERCISE_DURATION },                     // select (only if exercise=Yes)

    /** Sleep */
    sleepDurationHours: { type: Number, min: 0, max: 24, set: numberSetter },
    sleepQuality: { type: String, enum: SLEEP_QUALITY },

    /** Mood & mental fatigue */
    mood: [{ type: String, enum: MOODS, default: undefined }],                       // checkboxes
    mentalFatigue: { type: String, enum: YES_NO },                                   // Yes/No (radio)

    /** Period details (conditional on onPeriod=Yes) */
    onPeriod: { type: String, enum: YES_NO },
    flow: { type: String, enum: FLOW },
    cramps: { type: String, enum: CRAMPS },

    /** Symptoms (checkboxes) */
    symptoms: [{ type: String, enum: SYMPTOMS, default: undefined }],

    /** Medication & vaginal health */
    medication: { type: String, enum: MEDICATION },                                  // Yes/No/NA
    vaginalHealth: { type: String, enum: VAGINAL_HEALTH },                           // Yes/No/Prefer not to say

    /** Cravings & stress */
    cravingLevel: { type: String, enum: CRAVING_LEVEL },
    stressLevel: { type: String, enum: STRESS_LEVEL },

    /** Skin changes */
    skinChanges: [{ type: String, enum: SKIN_CHANGES, default: undefined }],

    /** Free text */
    notes: { type: String, set: trimSetter },

    /** Optional: capture the raw payload to aid debugging / analytics */
    rawClientPayload: Schema.Types.Mixed
  },
  {
    timestamps: true // adds createdAt / updatedAt
  }
);

/** Prevent duplicate logs per user per calendar day */
dailyLogSchema.index({ user: 1, date: 1 }, { unique: true });

/** Optional: strip __v and keep id semantic */
dailyLogSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
  }
});

/**
 * Helper: if you want the schema to auto-null invalid conditional fields:
 * (e.g., clear exerciseDetails when exercise === 'No', or period details when onPeriod === 'No')
 */
dailyLogSchema.pre('save', function(next) {
  // Exercise conditionals
  if (this.exercise !== 'Yes') {
    this.exerciseTypes = undefined;
    this.exerciseDuration = undefined;
  }
  // Period conditionals
  if (this.onPeriod !== 'Yes') {
    this.flow = undefined;
    this.cramps = undefined;
  }
  // Empty arrays -> undefined (to avoid storing [])
  if (Array.isArray(this.mood) && this.mood.length === 0) this.mood = undefined;
  if (Array.isArray(this.symptoms) && this.symptoms.length === 0) this.symptoms = undefined;
  if (Array.isArray(this.skinChanges) && this.skinChanges.length === 0) this.skinChanges = undefined;
  next();
});

module.exports = model('DailyLog', dailyLogSchema);
