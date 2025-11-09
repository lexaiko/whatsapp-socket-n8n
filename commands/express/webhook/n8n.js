import { Router } from 'express';

const router = Router();

/**
 * GET /webhook/n8n
 * Health check dan debugging endpoint
 */
router.get('/', (req, res) => {
  res.json({
    status: 'N8N Webhook Endpoint Active',
    timestamp: new Date().toISOString(),
    endpoints: {
      send: 'POST /webhook/n8n/send',
      bulkSend: 'POST /webhook/n8n/bulk-send',
      status: 'GET /webhook/n8n/status'
    },
    whatsappConnected: !!global.sock,
    version: '1.0.0'
  });
});

/**
 * GET /webhook/n8n/status  
 * Status endpoint untuk monitoring
 */
router.get('/status', (req, res) => {
  res.json({
    status: 'ok',
    whatsapp: !!global.sock ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

/**
 * POST /webhook/n8n/send
 * Endpoint untuk N8N mengirim response AI kembali ke WhatsApp
 * 
 * Body:
 * {
 *   "jid": "628123456789@s.whatsapp.net",
 *   "message": "AI response text",
 *   "type": "text|image|audio", // optional, default: text
 *   "metadata": { ... } // optional additional data
 * }
 */
router.post('/send', async (req, res) => {
  const { jid, message, type = 'text', metadata = {} } = req.body;

  if (!jid || !message) {
    return res.status(400).json({
      error: 'Missing required fields: jid, message'
    });
  }

  try {
    const sock = global.sock;
    if (!sock) throw new Error('WhatsApp not connected');

    let messagePayload;

    switch (type) {
      case 'image':
        messagePayload = {
          image: { url: message },
          caption: metadata.caption || ''
        };
        break;
      
      case 'audio':
        messagePayload = {
          audio: { url: message },
          mimetype: 'audio/mp4'
        };
        break;
      
      case 'document':
        messagePayload = {
          document: { url: message },
          fileName: metadata.fileName || 'document.pdf',
          mimetype: metadata.mimetype || 'application/pdf'
        };
        break;
      
      default: // text
        messagePayload = { text: message };
    }

    await sock.sendMessage(jid, messagePayload);

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      to: jid,
      type,
      message: type === 'text' ? message : 'Media sent'
    });

  } catch (err) {
    console.error('[N8N Webhook Send]', err);
    res.status(500).json({
      error: err.message || 'Failed to send message'
    });
  }
});

/**
 * POST /webhook/n8n/bulk-send
 * Kirim pesan ke multiple recipients
 * 
 * Body:
 * {
 *   "recipients": ["jid1", "jid2", ...],
 *   "message": "Text message",
 *   "delay": 1000 // optional delay between sends (ms)
 * }
 */
router.post('/bulk-send', async (req, res) => {
  const { recipients, message, delay = 1000 } = req.body;

  if (!recipients || !Array.isArray(recipients) || !message) {
    return res.status(400).json({
      error: 'Invalid recipients array or message'
    });
  }

  try {
    const sock = global.sock;
    if (!sock) throw new Error('WhatsApp not connected');

    const results = [];

    for (let i = 0; i < recipients.length; i++) {
      const jid = recipients[i];
      
      try {
        await sock.sendMessage(jid, { text: message });
        results.push({ jid, status: 'success' });
        
        // Delay untuk avoid rate limiting
        if (i < recipients.length - 1) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      } catch (err) {
        results.push({ jid, status: 'failed', error: err.message });
      }
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      total: recipients.length,
      results
    });

  } catch (err) {
    console.error('[N8N Bulk Send]', err);
    res.status(500).json({
      error: err.message || 'Bulk send failed'
    });
  }
});

/**
 * GET /webhook/n8n/status
 * Check bot status untuk N8N monitoring
 */
router.get('/status', (req, res) => {
  const sock = global.sock;
  
  res.json({
    connected: !!sock && sock.ws?.readyState === sock.ws?.OPEN,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: '1.0.0'
  });
});

export default router;