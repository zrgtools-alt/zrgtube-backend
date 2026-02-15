const mongoose = require('mongoose');

const shareCodeSchema = new mongoose.Schema({
  code: { type: String, required: true },
  user_id: { type: String, required: true },
  device_name: { type: String },
  used: { type: Boolean, default: false },
  expires_at: { type: Date, required: true },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ShareCode', shareCodeSchema);