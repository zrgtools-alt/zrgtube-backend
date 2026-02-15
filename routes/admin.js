const express = require('express');
const router = express.Router();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const NPOINT_BASE = 'https://api.npoint.io/';
const NPOINT_IDS = {
  app_config: process.env.NPOINT_APP_CONFIG,
  home_data: process.env.NPOINT_HOME_DATA,
  live_tv: process.env.NPOINT_LIVE_TV,
  notifications: process.env.NPOINT_NOTIFICATIONS,
  categories: process.env.NPOINT_CATEGORIES
};

// Middleware - Verify Admin
const verifyAdmin = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'No token' });
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not admin' });
    }
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// Dashboard Stats
router.get('/dashboard', verifyAdmin, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const premiumUsers = await User.countDocuments({ is_premium: true });
    const todayUsers = await User.countDocuments({
      created_at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    });
    
    const [config, home, tv] = await Promise.all([
      axios.get(NPOINT_BASE + NPOINT_IDS.app_config),
      axios.get(NPOINT_BASE + NPOINT_IDS.home_data),
      axios.get(NPOINT_BASE + NPOINT_IDS.live_tv)
    ]);
    
    res.json({
      success: true,
      stats: {
        total_users: totalUsers,
        premium_users: premiumUsers,
        today_users: todayUsers,
        total_channels: tv.data.channels ? tv.data.channels.length : 0,
        total_banners: home.data.banners ? home.data.banners.length : 0,
        app_version: config.data.app_version || '1.0.0',
        maintenance: config.data.maintenance_mode || false
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update Any nPoint JSON
router.put('/update/:type', verifyAdmin, async (req, res) => {
  try {
    const { type } = req.params;
    const npointId = NPOINT_IDS[type];
    
    if (!npointId) {
      return res.status(400).json({ success: false, message: 'Invalid type: ' + type });
    }
    
    await axios.post(NPOINT_BASE + npointId, req.body);
    
    res.json({ success: true, message: type + ' updated successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Update failed: ' + error.message });
  }
});

// Get Any nPoint Data
router.get('/get/:type', verifyAdmin, async (req, res) => {
  try {
    const { type } = req.params;
    const npointId = NPOINT_IDS[type];
    
    if (!npointId) {
      return res.status(400).json({ success: false, message: 'Invalid type' });
    }
    
    const response = await axios.get(NPOINT_BASE + npointId);
    res.json({ success: true, data: response.data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Fetch failed' });
  }
});

// Add Live TV Channel
router.post('/add-channel', verifyAdmin, async (req, res) => {
  try {
    const tvResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.live_tv);
    const data = tvResponse.data;
    
    const newChannel = {
      id: data.channels.length + 1,
      ...req.body,
      is_active: true
    };
    
    data.channels.push(newChannel);
    await axios.post(NPOINT_BASE + NPOINT_IDS.live_tv, data);
    
    res.json({ success: true, message: 'Channel added!', channel: newChannel });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete Live TV Channel
router.delete('/delete-channel/:id', verifyAdmin, async (req, res) => {
  try {
    const channelId = parseInt(req.params.id);
    const tvResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.live_tv);
    const data = tvResponse.data;
    
    data.channels = data.channels.filter(ch => ch.id !== channelId);
    await axios.post(NPOINT_BASE + NPOINT_IDS.live_tv, data);
    
    res.json({ success: true, message: 'Channel deleted!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Toggle Channel Active/Inactive
router.put('/toggle-channel/:id', verifyAdmin, async (req, res) => {
  try {
    const channelId = parseInt(req.params.id);
    const tvResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.live_tv);
    const data = tvResponse.data;
    
    const channel = data.channels.find(ch => ch.id === channelId);
    if (channel) {
      channel.is_active = !channel.is_active;
      await axios.post(NPOINT_BASE + NPOINT_IDS.live_tv, data);
      res.json({ success: true, message: 'Channel toggled!', is_active: channel.is_active });
    } else {
      res.status(404).json({ success: false, message: 'Channel not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add Banner
router.post('/add-banner', verifyAdmin, async (req, res) => {
  try {
    const homeResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.home_data);
    const data = homeResponse.data;
    
    const newBanner = {
      id: data.banners.length + 1,
      ...req.body,
      is_active: true
    };
    
    data.banners.push(newBanner);
    await axios.post(NPOINT_BASE + NPOINT_IDS.home_data, data);
    
    res.json({ success: true, message: 'Banner added!', banner: newBanner });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete Banner
router.delete('/delete-banner/:id', verifyAdmin, async (req, res) => {
  try {
    const bannerId = parseInt(req.params.id);
    const homeResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.home_data);
    const data = homeResponse.data;
    
    data.banners = data.banners.filter(b => b.id !== bannerId);
    await axios.post(NPOINT_BASE + NPOINT_IDS.home_data, data);
    
    res.json({ success: true, message: 'Banner deleted!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add Trending Music
router.post('/add-music', verifyAdmin, async (req, res) => {
  try {
    const homeResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.home_data);
    const data = homeResponse.data;
    
    const newMusic = {
      id: data.trending_music.length + 1,
      rank: data.trending_music.length + 1,
      ...req.body,
      is_active: true
    };
    
    data.trending_music.push(newMusic);
    await axios.post(NPOINT_BASE + NPOINT_IDS.home_data, data);
    
    res.json({ success: true, message: 'Music added!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Send Notification
router.post('/send-notification', verifyAdmin, async (req, res) => {
  try {
    const notifResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.notifications);
    const data = notifResponse.data;
    
    const newNotif = {
      id: data.notifications.length + 1,
      ...req.body,
      date: new Date().toISOString().split('T')[0],
      is_active: true
    };
    
    data.notifications.push(newNotif);
    await axios.post(NPOINT_BASE + NPOINT_IDS.notifications, data);
    
    res.json({ success: true, message: 'Notification sent!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Toggle Maintenance Mode
router.put('/maintenance', verifyAdmin, async (req, res) => {
  try {
    const configResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.app_config);
    const data = configResponse.data;
    
    data.maintenance_mode = req.body.enabled;
    data.maintenance_message = req.body.message || 'App under maintenance';
    
    await axios.post(NPOINT_BASE + NPOINT_IDS.app_config, data);
    
    res.json({ success: true, message: 'Maintenance mode: ' + (req.body.enabled ? 'ON' : 'OFF') });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update Ad Settings
router.put('/ads', verifyAdmin, async (req, res) => {
  try {
    const configResponse = await axios.get(NPOINT_BASE + NPOINT_IDS.app_config);
    const data = configResponse.data;
    
    data.ad_settings = { ...data.ad_settings, ...req.body };
    
    await axios.post(NPOINT_BASE + NPOINT_IDS.app_config, data);
    
    res.json({ success: true, message: 'Ad settings updated!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get All Users
router.get('/users', verifyAdmin, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ created_at: -1 });
    res.json({ success: true, users, total: users.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;