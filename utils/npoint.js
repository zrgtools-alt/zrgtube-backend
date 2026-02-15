const axios = require('axios');

const NPOINT_BASE = 'https://api.npoint.io/';

class NPointHelper {
  static async getData(npointId) {
    try {
      const response = await axios.get(NPOINT_BASE + npointId);
      return response.data;
    } catch (error) {
      console.error('nPoint fetch error:', error.message);
      return null;
    }
  }
  
  static async updateData(npointId, data) {
    try {
      await axios.post(NPOINT_BASE + npointId, data);
      return true;
    } catch (error) {
      console.error('nPoint update error:', error.message);
      return false;
    }
  }
}

module.exports = NPointHelper;