const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.log('❌ MongoDB Error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/data', require('./routes/data'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/share', require('./routes/share'));
app.use('/api/download', require('./routes/download'));

// Health Check
app.get('/', (req, res) => {
  res.json({
    status: 'ZRG Tube Backend Running ✅',
    version: '2.0.0',
    features: ['auth', 'data', 'admin', 'analytics', 'share', 'video-download', 'mp3-download'],
    endpoints: {
      download_info: 'POST /api/download/info',
      download_video: 'GET /api/download/video',
      download_audio: 'GET /api/download/audio',
      search: 'GET /api/download/search',
      facebook: 'POST /api/download/facebook',
      instagram: 'POST /api/download/instagram',
      tiktok: 'POST /api/download/tiktok'
    }
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('🚀 Server running on port ' + PORT);
});