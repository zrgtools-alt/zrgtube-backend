const express = require('express');
const router = express.Router();
const ShareCode = require('../models/ShareCode');
const crypto = require('crypto');

// Generate Share Code
router.post('/generate-code', async (req, res) => {
  try {
    const { user_id, device_name } = req.body;
    
    const code = crypto.randomInt(100000, 999999).toString();
    
    const shareCode = new ShareCode({
      code,
      user_id,
      device_name,
      expires_at: new Date(Date.now() + 5 * 60 * 1000) // 5 min expiry
    });
    
    await shareCode.save();
    res.json({ success: true, code });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Verify Share Code
router.post('/verify-code', async (req, res) => {
  try {
    const { code } = req.body;
    
    const shareCode = await ShareCode.findOne({
      code,
      expires_at: { $gt: new Date() },
      used: false
    });
    
    if (!shareCode) {
      return res.status(400).json({ success: false, message: 'Invalid or expired code' });
    }
    
    shareCode.used = true;
    await shareCode.save();
    
    res.json({
      success: true,
      device_name: shareCode.device_name,
      user_id: shareCode.user_id
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;