const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, sparse: true },
  password: { type: String },
  device_id: { type: String },
  is_guest: { type: Boolean, default: false },
  is_premium: { type: Boolean, default: false },
  profile_pic: { type: String, default: '' },
  last_login: { type: Date, default: Date.now },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);