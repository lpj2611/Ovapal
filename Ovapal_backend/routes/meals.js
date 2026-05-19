const express = require('express');
const MealPlan = require('../models/MealPlan');
const auth = require('../middleware/auth');
const router = express.Router();


router.post('/', auth, async (req, res) => { try { req.body.user = req.user.id; const m = await MealPlan.create(req.body); res.json(m);}catch(e){res.status(500).json({message:'Server error'})} });
router.get('/', auth, async (req, res) => { try { const items = await MealPlan.find({ user: req.user.id }).sort({ date: -1 }); res.json(items);}catch(e){res.status(500).json({message:'Server error'})} });


module.exports = router;