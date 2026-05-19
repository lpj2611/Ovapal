const { Schema, model } = require('mongoose');
const mealPlanSchema = new Schema({
user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
date: { type: Date, required: true },
meals: [
{ name: String, calories: Number, macros: Schema.Types.Mixed, items: [String] }
],
notes: String,
createdAt: { type: Date, default: Date.now }
});
module.exports = model('MealPlan', mealPlanSchema);