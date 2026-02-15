const express = require('express');
const router = express.Router();
const Analytics = require('../models/Analytics');

// Track Download
router.post('/track-download', async (req, res) => {
  try {
    const { user_id, platform, video_url, quality, file_type } = req.body;
    
    const analytics = new Analytics({
      user_id,
      event_type: 'download',
      platform,
      video_url,
      quality,
      file_type
    });
    
    await analytics.save();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Track App Open
router.post('/track-open', async (req, res) => {
  try {
    const { user_id, device_info } = req.body;
    
    const analytics = new Analytics({
      user_id,
      event_type: 'app_open',
      device_info
    });
    
    await analytics.save();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get Analytics (Admin)
router.get('/stats', async (req, res) => {
  try {
    const totalDownloads = await Analytics.countDocuments({ event_type: 'download' });
    const todayDownloads = await Analytics.countDocuments({
      event_type: 'download',
      created_at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    });
    const totalOpens = await Analytics.countDocuments({ event_type: 'app_open' });
    
    const platformStats = await Analytics.aggregate([
      { $match: { event_type: 'download' } },
      { $group: { _id: '$platform', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    
    res.json({
      success: true,
      stats: {
        total_downloads: totalDownloads,
        today_downloads: todayDownloads,
        total_app_opens: totalOpens,
        platform_stats: platformStats
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;