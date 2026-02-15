const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  user_id: { type: String },
  event_type: { type: String, required: true },
  platform: { type: String },
  video_url: { type: String },
  quality: { type: String },
  file_type: { type: String },
  device_info: { type: Object },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Analytics', analyticsSchema);