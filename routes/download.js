const express = require('express');
const router = express.Router();
const ytdl = require('@distube/ytdl-core');
const ytsr = require('ytsr');
const axios = require('axios');
const cheerio = require('cheerio');
const { v4: uuidv4 } = require('uuid');

// ============================================
// YOUTUBE - Get Video Info
// ============================================
router.post('/info', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    // Validate YouTube URL
    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ success: false, message: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    
    // Get available formats
    const videoFormats = ytdl.filterFormats(info.formats, 'videoandaudio');
    const audioFormats = ytdl.filterFormats(info.formats, 'audioonly');

    // Build quality options
    const qualities = [];
    
    // Video qualities
    const qualityMap = {};
    videoFormats.forEach(format => {
      const label = format.qualityLabel || format.quality;
      if (label && !qualityMap[label]) {
        qualityMap[label] = {
          itag: format.itag,
          quality: label,
          type: 'video',
          container: format.container,
          size: format.contentLength ? parseInt(format.contentLength) : 0,
          mimeType: format.mimeType,
          hasAudio: format.hasAudio,
          hasVideo: format.hasVideo,
          fps: format.fps
        };
      }
    });
    
    Object.values(qualityMap).forEach(q => qualities.push(q));

    // Audio qualities
    audioFormats.forEach(format => {
      qualities.push({
        itag: format.itag,
        quality: format.audioBitrate + 'kbps',
        type: 'audio',
        container: format.container,
        size: format.contentLength ? parseInt(format.contentLength) : 0,
        mimeType: format.mimeType,
        audioBitrate: format.audioBitrate
      });
    });

    // Sort video by quality
    const sortOrder = ['2160p', '1440p', '1080p', '720p', '480p', '360p', '240p', '144p'];
    qualities.sort((a, b) => {
      if (a.type === 'video' && b.type === 'video') {
        return sortOrder.indexOf(a.quality) - sortOrder.indexOf(b.quality);
      }
      if (a.type === 'audio' && b.type === 'audio') {
        return (b.audioBitrate || 0) - (a.audioBitrate || 0);
      }
      return a.type === 'video' ? -1 : 1;
    });

    const videoDetails = info.videoDetails;

    res.json({
      success: true,
      data: {
        id: videoDetails.videoId,
        title: videoDetails.title,
        description: videoDetails.description?.substring(0, 200),
        duration: videoDetails.lengthSeconds,
        duration_formatted: formatDuration(parseInt(videoDetails.lengthSeconds)),
        thumbnail: videoDetails.thumbnails[videoDetails.thumbnails.length - 1]?.url,
        channel: videoDetails.author?.name,
        channel_url: videoDetails.author?.channel_url,
        views: videoDetails.viewCount,
        upload_date: videoDetails.uploadDate,
        qualities: qualities
      }
    });
  } catch (error) {
    console.error('Info error:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get video info: ' + error.message 
    });
  }
});

// ============================================
// YOUTUBE - Download Video (Stream)
// ============================================
router.get('/video', async (req, res) => {
  try {
    const { url, itag, quality } = req.query;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ success: false, message: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^a-zA-Z0-9\s]/g, '').substring(0, 50);

    let options = {};
    
    if (itag) {
      options.quality = parseInt(itag);
    } else if (quality) {
      switch(quality) {
        case '1080p': options.quality = 'highestvideo'; break;
        case '720p': options.quality = 'highestvideo'; options.filter = format => format.qualityLabel === '720p' && format.hasAudio; break;
        case '480p': options.filter = format => format.qualityLabel === '480p' && format.hasAudio; break;
        case '360p': options.filter = format => format.qualityLabel === '360p' && format.hasAudio; break;
        default: options.quality = 'highest'; break;
      }
    } else {
      options.quality = 'highest';
      options.filter = 'videoandaudio';
    }

    // Set headers for download
    res.setHeader('Content-Disposition', `attachment; filename="${title}.mp4"`);
    res.setHeader('Content-Type', 'video/mp4');

    const stream = ytdl(url, options);
    
    stream.on('error', (err) => {
      console.error('Stream error:', err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Download failed' });
      }
    });

    stream.pipe(res);

  } catch (error) {
    console.error('Video download error:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ 
        success: false, 
        message: 'Download failed: ' + error.message 
      });
    }
  }
});

// ============================================
// YOUTUBE - Download Audio/MP3 (Stream)
// ============================================
router.get('/audio', async (req, res) => {
  try {
    const { url, itag } = req.query;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ success: false, message: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^a-zA-Z0-9\s]/g, '').substring(0, 50);

    let options = {
      quality: 'highestaudio',
      filter: 'audioonly'
    };

    if (itag) {
      options = { quality: parseInt(itag) };
    }

    // Set headers
    res.setHeader('Content-Disposition', `attachment; filename="${title}.mp3"`);
    res.setHeader('Content-Type', 'audio/mpeg');

    const stream = ytdl(url, options);
    
    stream.on('error', (err) => {
      console.error('Audio stream error:', err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Download failed' });
      }
    });

    stream.pipe(res);

  } catch (error) {
    console.error('Audio download error:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ 
        success: false, 
        message: 'Audio download failed: ' + error.message 
      });
    }
  }
});

// ============================================
// YOUTUBE - Search Videos
// ============================================
router.get('/search', async (req, res) => {
  try {
    const { q, limit } = req.query;
    
    if (!q) {
      return res.status(400).json({ success: false, message: 'Search query required' });
    }

    const searchResults = await ytsr(q, { limit: parseInt(limit) || 20 });
    
    const videos = searchResults.items
      .filter(item => item.type === 'video')
      .map(item => ({
        id: item.id,
        title: item.title,
        url: item.url,
        thumbnail: item.bestThumbnail?.url,
        duration: item.duration,
        views: item.views,
        channel: item.author?.name,
        uploaded: item.uploadedAt,
        description: item.description
      }));

    res.json({
      success: true,
      query: q,
      count: videos.length,
      data: videos
    });
  } catch (error) {
    console.error('Search error:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Search failed: ' + error.message 
    });
  }
});

// ============================================
// YOUTUBE - Get Direct Download Link
// ============================================
router.post('/get-link', async (req, res) => {
  try {
    const { url, type, quality } = req.body;
    // type: 'video' or 'audio'
    // quality: '720p', '480p', '360p', etc.
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ success: false, message: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^a-zA-Z0-9\s]/g, '').substring(0, 50);
    
    let format;
    
    if (type === 'audio') {
      format = ytdl.chooseFormat(info.formats, { quality: 'highestaudio', filter: 'audioonly' });
    } else {
      if (quality) {
        const formats = info.formats.filter(f => 
          f.qualityLabel === quality && f.hasVideo && f.hasAudio
        );
        format = formats[0] || ytdl.chooseFormat(info.formats, { quality: 'highest', filter: 'videoandaudio' });
      } else {
        format = ytdl.chooseFormat(info.formats, { quality: 'highest', filter: 'videoandaudio' });
      }
    }

    if (!format) {
      return res.status(404).json({ success: false, message: 'No suitable format found' });
    }

    // Build download URL through our server
    const serverUrl = process.env.SERVER_URL || `https://${req.get('host')}`;
    const downloadPath = type === 'audio' ? 'audio' : 'video';
    const downloadUrl = `${serverUrl}/api/download/${downloadPath}?url=${encodeURIComponent(url)}&itag=${format.itag}`;

    res.json({
      success: true,
      data: {
        title: title,
        download_url: downloadUrl,
        direct_url: format.url,
        quality: format.qualityLabel || format.audioBitrate + 'kbps',
        type: type || 'video',
        container: format.container,
        size: format.contentLength ? parseInt(format.contentLength) : 0,
        size_formatted: format.contentLength ? formatBytes(parseInt(format.contentLength)) : 'Unknown',
        mime_type: format.mimeType,
        filename: title + (type === 'audio' ? '.mp3' : '.mp4')
      }
    });
  } catch (error) {
    console.error('Get link error:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get link: ' + error.message 
    });
  }
});

// ============================================
// FACEBOOK - Download
// ============================================
router.post('/facebook', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    // Use API approach
    const apiUrl = `https://www.getfvid.com/downloader?url=${encodeURIComponent(url)}`;
    
    const response = await axios.get(apiUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const $ = cheerio.load(response.data);
    const links = [];
    
    $('a.btn-download').each((i, el) => {
      const href = $(el).attr('href');
      const text = $(el).text().trim();
      if (href && href.startsWith('http')) {
        links.push({
          quality: text.includes('HD') ? 'HD' : 'SD',
          url: href,
          type: text.includes('Audio') ? 'audio' : 'video'
        });
      }
    });

    if (links.length === 0) {
      // Fallback method
      const fbResponse = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      
      const html = fbResponse.data;
      const hdMatch = html.match(/"hd_src":"([^"]+)"/);
      const sdMatch = html.match(/"sd_src":"([^"]+)"/);
      
      if (hdMatch) links.push({ quality: 'HD', url: hdMatch[1].replace(/\\/g, ''), type: 'video' });
      if (sdMatch) links.push({ quality: 'SD', url: sdMatch[1].replace(/\\/g, ''), type: 'video' });
    }

    res.json({
      success: links.length > 0,
      platform: 'facebook',
      data: links,
      message: links.length > 0 ? 'Links found' : 'No download links found'
    });
  } catch (error) {
    console.error('Facebook error:', error.message);
    res.status(500).json({ success: false, message: 'Facebook download failed' });
  }
});

// ============================================
// INSTAGRAM - Download
// ============================================
router.post('/instagram', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    // Clean URL
    let cleanUrl = url.split('?')[0];
    if (!cleanUrl.endsWith('/')) cleanUrl += '/';

    // Try API method
    const apiUrl = `https://www.saveig.app/api/ajaxSearch`;
    
    const response = await axios.post(apiUrl, 
      `q=${encodeURIComponent(cleanUrl)}&t=media&lang=en`,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      }
    );

    const links = [];
    
    if (response.data && response.data.data) {
      const $ = cheerio.load(response.data.data);
      $('a[href]').each((i, el) => {
        const href = $(el).attr('href');
        if (href && (href.includes('.mp4') || href.includes('.jpg') || href.includes('instagram'))) {
          links.push({
            url: href,
            type: href.includes('.mp4') ? 'video' : 'image',
            quality: 'HD'
          });
        }
      });
    }

    // Fallback: Direct embed
    if (links.length === 0) {
      try {
        const embedUrl = cleanUrl + '?__a=1&__d=dis';
        const embedResponse = await axios.get(embedUrl, {
          headers: { 
            'User-Agent': 'Mozilla/5.0',
            'Cookie': ''
          }
        });
        
        if (embedResponse.data) {
          const media = embedResponse.data;
          if (media.graphql?.shortcode_media?.video_url) {
            links.push({
              url: media.graphql.shortcode_media.video_url,
              type: 'video',
              quality: 'HD'
            });
          }
          if (media.graphql?.shortcode_media?.display_url) {
            links.push({
              url: media.graphql.shortcode_media.display_url,
              type: 'image',
              quality: 'HD'
            });
          }
        }
      } catch (e) {}
    }

    res.json({
      success: links.length > 0,
      platform: 'instagram',
      data: links,
      message: links.length > 0 ? 'Links found' : 'No download links found'
    });
  } catch (error) {
    console.error('Instagram error:', error.message);
    res.status(500).json({ success: false, message: 'Instagram download failed' });
  }
});

// ============================================
// TIKTOK - Download
// ============================================
router.post('/tiktok', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const apiUrl = 'https://www.tikwm.com/api/';
    
    const response = await axios.post(apiUrl, 
      `url=${encodeURIComponent(url)}`,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0'
        }
      }
    );

    const links = [];
    
    if (response.data && response.data.data) {
      const data = response.data.data;
      
      if (data.play) {
        links.push({
          url: data.play,
          type: 'video',
          quality: 'No Watermark',
          title: data.title
        });
      }
      if (data.wmplay) {
        links.push({
          url: data.wmplay,
          type: 'video',
          quality: 'With Watermark',
          title: data.title
        });
      }
      if (data.music) {
        links.push({
          url: data.music,
          type: 'audio',
          quality: 'MP3',
          title: data.title
        });
      }
      if (data.cover) {
        links.push({
          url: data.cover,
          type: 'image',
          quality: 'Cover',
          title: data.title
        });
      }
    }

    res.json({
      success: links.length > 0,
      platform: 'tiktok',
      data: links,
      message: links.length > 0 ? 'Links found' : 'No download links found'
    });
  } catch (error) {
    console.error('TikTok error:', error.message);
    res.status(500).json({ success: false, message: 'TikTok download failed' });
  }
});

// ============================================
// TWITTER/X - Download
// ============================================
router.post('/twitter', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const apiUrl = `https://twitsave.com/info?url=${encodeURIComponent(url)}`;
    
    const response = await axios.get(apiUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    const $ = cheerio.load(response.data);
    const links = [];
    
    $('a.btn-download').each((i, el) => {
      const href = $(el).attr('href');
      const text = $(el).text().trim();
      if (href) {
        links.push({
          url: href,
          quality: text || 'Download',
          type: 'video'
        });
      }
    });

    res.json({
      success: links.length > 0,
      platform: 'twitter',
      data: links
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Twitter download failed' });
  }
});

// ============================================
// UNIVERSAL - Auto Detect Platform
// ============================================
router.post('/auto', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    let platform = 'unknown';
    let result = null;

    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      platform = 'youtube';
      // Forward to info endpoint
      const info = await getYouTubeInfo(url);
      result = info;
    } else if (url.includes('facebook.com') || url.includes('fb.watch')) {
      platform = 'facebook';
    } else if (url.includes('instagram.com')) {
      platform = 'instagram';
    } else if (url.includes('tiktok.com')) {
      platform = 'tiktok';
    } else if (url.includes('twitter.com') || url.includes('x.com')) {
      platform = 'twitter';
    }

    res.json({
      success: true,
      platform: platform,
      url: url,
      message: 'Use /api/download/' + platform + ' endpoint for this URL',
      data: result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// PROXY DOWNLOAD - For direct URL downloads
// ============================================
router.get('/proxy', async (req, res) => {
  try {
    const { url, filename } = req.query;
    
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const response = await axios({
      method: 'GET',
      url: decodeURIComponent(url),
      responseType: 'stream',
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    const name = filename || 'download_' + Date.now();
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    
    if (response.headers['content-type']) {
      res.setHeader('Content-Type', response.headers['content-type']);
    }
    if (response.headers['content-length']) {
      res.setHeader('Content-Length', response.headers['content-length']);
    }

    response.data.pipe(res);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Proxy download failed' });
  }
});

// ============================================
// HELPER FUNCTIONS
// ============================================

async function getYouTubeInfo(url) {
  try {
    const info = await ytdl.getInfo(url);
    return {
      title: info.videoDetails.title,
      thumbnail: info.videoDetails.thumbnails[info.videoDetails.thumbnails.length - 1]?.url,
      duration: info.videoDetails.lengthSeconds,
      channel: info.videoDetails.author?.name
    };
  } catch (e) {
    return null;
  }
}

function formatDuration(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

module.exports = router;