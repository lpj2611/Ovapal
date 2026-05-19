const { Schema, model } = require('mongoose');


const userSchema = new Schema({
name: { type: String, required: true },
email: { type: String, required: true, unique: true },
password: { type: String, required: true },
refreshTokens: [{ token: String, createdAt: { type: Date, default: Date.now } }],
createdAt: { type: Date, default: Date.now }
});


module.exports = model('User', userSchema);