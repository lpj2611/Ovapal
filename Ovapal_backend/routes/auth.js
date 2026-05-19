const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const router = express.Router();


const signAccessToken = (payload) => jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || '15m' });
const signRefreshToken = (payload) => jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.REFRESH_TOKEN_EXPIRES || '15d' });


router.post('/register', async (req, res) => {
try {
const { name, email, password } = req.body;
if (!name || !email || !password) return res.status(400).json({ message: 'Missing fields' });
if (await User.findOne({ email })) return res.status(409).json({ message: 'Email already used' });
const hash = await bcrypt.hash(password, 10);
const user = await User.create({ name, email, password: hash });
res.json({ id: user._id, name: user.name, email: user.email });
} catch (err) { res.status(500).json({ message: 'Server error' }); }
});


router.post('/signin', async (req, res) => {
try {
const { email, password } = req.body;
const user = await User.findOne({ email });
if (!user) return res.status(404).json({ message: 'User not found' });
if (!await bcrypt.compare(password, user.password)) return res.status(401).json({ message: 'Invalid credentials' });


const accessToken = signAccessToken({ id: user._id, email: user.email });
const refreshToken = signRefreshToken({ id: user._id, email: user.email });


user.refreshTokens.push({ token: refreshToken });
await user.save();


res.cookie('refreshToken', refreshToken, {
httpOnly: true,
secure: process.env.NODE_ENV === 'production',
sameSite: 'lax',
maxAge: 15 * 24 * 60 * 60 * 1000
});


res.json({ accessToken, user: { id: user._id, name: user.name, email: user.email } });
} catch (err) { res.status(500).json({ message: 'Server error' }); }
});


router.post('/signout', async (req, res) => {
try {
const token = req.cookies.refreshToken;
if (token) {
try {
const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
await User.findByIdAndUpdate(payload.id, { $pull: { refreshTokens: { token } } });
} catch (e) {}
}
res.clearCookie('refreshToken');
res.json({ success: true });
} catch (err) { res.status(500).json({ message: 'Server error' }); }
});


module.exports = router;