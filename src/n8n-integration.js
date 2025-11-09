import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load N8N configuration
const configPath = path.join(__dirname, '../n8n-config.json');
let n8nConfig = {};

try {
  if (fs.existsSync(configPath)) {
    n8nConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  }
} catch (err) {
  console.log('N8N config not found, using defaults');
}

const {
  webhookUrl = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/whatsapp-incoming',
  enabled = process.env.N8N_ENABLED === 'true' || false,
  timeout = 10000,
  retryAttempts = 3
} = n8nConfig;

/**
 * Send incoming WhatsApp message to N8N workflow
 */
export async function sendToN8N(messageData) {
  if (!enabled || !webhookUrl) {
    console.log('N8N integration disabled or webhook URL not configured');
    return null;
  }

  const payload = {
    timestamp: new Date().toISOString(),
    source: 'whatsapp-baileys',
    ...messageData
  };

  let lastError;
  
  for (let attempt = 1; attempt <= retryAttempts; attempt++) {
    try {
      console.log(`📤 Sending to N8N (attempt ${attempt}):`, {
        webhook: webhookUrl,
        from: messageData.from,
        message: messageData.message?.substring(0, 50) + '...'
      });

      const response = await axios.post(webhookUrl, payload, {
        timeout,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'WhatsApp-Baileys-Bot/1.0'
        }
      });

      console.log('✅ N8N response:', {
        status: response.status,
        data: response.data
      });

      return response.data;

    } catch (err) {
      lastError = err;
      console.error(`❌ N8N attempt ${attempt} failed:`, {
        message: err.message,
        status: err.response?.status,
        data: err.response?.data
      });

      // Wait before retry
      if (attempt < retryAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  console.error('❌ N8N integration failed after all attempts:', lastError.message);
  return null;
}

/**
 * Process incoming message and send to N8N
 */
export async function processMessageForN8N(sock, msg, messageText) {
  const sender = msg.key.participant || msg.key.remoteJid;
  const senderNumber = sender.split('@')[0];
  const jid = msg.key.remoteJid;
  const isGroup = jid.endsWith('@g.us');
  
  // Extract additional message info
  const messageType = getMessageType(msg);
  const messageData = extractMessageData(msg, messageText);

  const payload = {
    // Message identifiers
    messageId: msg.key.id,
    from: sender,
    fromNumber: senderNumber,
    chatId: jid,
    
    // Message content
    message: messageText,
    messageType,
    ...messageData,
    
    // Context
    isGroup,
    timestamp: msg.messageTimestamp,
    
    // Bot info for response
    botInfo: {
      responseEndpoint: 'http://localhost:3000/webhook/n8n/send',
      chatId: jid
    }
  };

  // Add group info if applicable
  if (isGroup) {
    try {
      const groupMetadata = await sock.groupMetadata(jid);
      payload.groupInfo = {
        name: groupMetadata.subject,
        description: groupMetadata.desc,
        participantsCount: groupMetadata.participants.length
      };
    } catch (err) {
      console.log('Could not fetch group metadata:', err.message);
    }
  }

  return await sendToN8N(payload);
}

/**
 * Determine message type
 */
function getMessageType(msg) {
  if (msg.message?.conversation) return 'text';
  if (msg.message?.extendedTextMessage) return 'text';
  if (msg.message?.imageMessage) return 'image';
  if (msg.message?.videoMessage) return 'video';
  if (msg.message?.audioMessage) return 'audio';
  if (msg.message?.documentMessage) return 'document';
  if (msg.message?.stickerMessage) return 'sticker';
  if (msg.message?.locationMessage) return 'location';
  if (msg.message?.contactMessage) return 'contact';
  return 'unknown';
}

/**
 * Extract additional data based on message type
 */
function extractMessageData(msg, messageText) {
  const data = { message: messageText };
  
  if (msg.message?.imageMessage) {
    data.media = {
      type: 'image',
      caption: msg.message.imageMessage.caption || '',
      mimetype: msg.message.imageMessage.mimetype,
      fileLength: msg.message.imageMessage.fileLength
    };
  }
  
  if (msg.message?.locationMessage) {
    const loc = msg.message.locationMessage;
    data.location = {
      latitude: loc.degreesLatitude,
      longitude: loc.degreesLongitude,
      address: loc.address,
      name: loc.name
    };
  }
  
  if (msg.message?.contactMessage) {
    const contact = msg.message.contactMessage;
    data.contact = {
      displayName: contact.displayName,
      vcard: contact.vcard
    };
  }

  return data;
}

/**
 * Create or update N8N configuration
 */
export function updateN8NConfig(config) {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    console.log('✅ N8N configuration updated');
    
    // Reload config
    Object.assign(n8nConfig, config);
    
    return true;
  } catch (err) {
    console.error('❌ Failed to update N8N config:', err.message);
    return false;
  }
}

/**
 * Get current N8N configuration
 */
export function getN8NConfig() {
  return { ...n8nConfig };
}