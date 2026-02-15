const express = require('express');
const router = express.Router();
const axios = require('axios');

const NPOINT_BASE = 'https://api.npoint.io/';

const NPOINT_IDS = {
  app_config: process.env.NPOINT_APP_CONFIG,
  home_data: process.env.NPOINT_HOME_DATA,
  live_tv: process.env.NPOINT_LIVE_TV,
  notifications: process.env.NPOINT_NOTIFICATIONS,
  categories: process.env.NPOINT_CATEGORIES
};

// Get App Config
router.get('/config', async (req, res) => {
  try {
    const response = await axios.get(NPOINT_BASE + NPOINT_IDS.app_config);
    res.json({ success: true, data: response.data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch config' });
  }
});

// Get Home Data
router.get('/home', async (req, res) => {
  try {
    const response = await axios.get(NPOINT_BASE + NPOINT_IDS.home_data);
    res.json({ success: true, data: response.data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch home data' });
  }
});

// Get Live TV
router.get('/livetv', async (req, res) => {
  try {
    const response = await axios.get(NPOINT_BASE + NPOINT_IDS.live_tv);
    res.json({ success: true, data: response.data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch TV data' });
  }
});

// Get Notifications
router.get('/notifications', async (req, res) => {
  try {
    const response = await axios.get(NPOINT_BASE + NPOINT_IDS.notifications);
    res.json({ success: true, data: response.data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
});

// Get All Data at once (for app startup)
router.get('/all', async (req, res) => {
  try {
    const [config, home, tv, notif] = await Promise.all([
      axios.get(NPOINT_BASE + NPOINT_IDS.app_config),
      axios.get(NPOINT_BASE + NPOINT_IDS.home_data),
      axios.get(NPOINT_BASE + NPOINT_IDS.live_tv),
      axios.get(NPOINT_BASE + NPOINT_IDS.notifications)
    ]);
    
    res.json({
      success: true,
      data: {
        config: config.data,
        home: home.data,
        live_tv: tv.data,
        notifications: notif.data
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch data' });
  }
});

module.exports = router;