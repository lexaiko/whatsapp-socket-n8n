// Command: .n8n
// Usage: .n8n [config|test|enable|disable|status]
// Description: Manage N8N integration (Admin only)

import { isAdmin } from '../../src/handler/message.js';
import { getN8NConfig, updateN8NConfig, sendToN8N } from '../../src/n8n-integration.js';

export default async function (sock, msg, text, args) {
  const jid = msg.key.remoteJid;
  
  // Check admin
  if (!isAdmin(msg)) {
    return await sock.sendMessage(jid, {
      text: '❌ *ACCESS DENIED*\n\nCommand ini hanya untuk admin!'
    });
  }
  
  const action = args[1]?.toLowerCase();
  
  switch (action) {
    case 'status':
      await handleStatus(sock, jid);
      break;
      
    case 'enable':
      await handleToggle(sock, jid, true);
      break;
      
    case 'disable':
      await handleToggle(sock, jid, false);
      break;
      
    case 'config':
      await handleConfig(sock, jid);
      break;
      
    case 'test':
      await handleTest(sock, jid, msg);
      break;
      
    default:
      await handleHelp(sock, jid);
  }
}

async function handleStatus(sock, jid) {
  const config = getN8NConfig();
  
  const status = `🔧 *N8N INTEGRATION STATUS*

🔗 *Webhook URL:*
${config.webhookUrl || 'Not configured'}

⚡ *Status:* ${config.enabled ? '✅ Enabled' : '❌ Disabled'}
⏱️ *Timeout:* ${config.timeout || 10000}ms
🔄 *Retry Attempts:* ${config.retryAttempts || 3}

📊 *System Info:*
• Process Uptime: ${Math.floor(process.uptime())}s
• Memory Usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`;

  await sock.sendMessage(jid, { text: status });
}

async function handleToggle(sock, jid, enabled) {
  const config = getN8NConfig();
  config.enabled = enabled;
  
  const success = updateN8NConfig(config);
  
  if (success) {
    await sock.sendMessage(jid, {
      text: `✅ N8N Integration ${enabled ? 'ENABLED' : 'DISABLED'}`
    });
  } else {
    await sock.sendMessage(jid, {
      text: '❌ Failed to update N8N configuration'
    });
  }
}

async function handleConfig(sock, jid) {
  const config = getN8NConfig();
  
  const configText = `⚙️ *N8N CONFIGURATION*

\`\`\`json
${JSON.stringify(config, null, 2)}
\`\`\`

💡 *To update config:*
Edit \`n8n-config.json\` file and restart bot

🔗 *Example webhook URLs:*
• Local: \`http://localhost:5678/webhook/whatsapp-incoming\`
• Cloud: \`https://your-n8n.com/webhook/whatsapp-incoming\``;

  await sock.sendMessage(jid, { text: configText });
}

async function handleTest(sock, jid, originalMsg) {
  await sock.sendMessage(jid, {
    text: '🧪 Testing N8N integration...'
  });
  
  const testPayload = {
    messageId: 'test-' + Date.now(),
    from: originalMsg.key.participant || originalMsg.key.remoteJid,
    fromNumber: (originalMsg.key.participant || originalMsg.key.remoteJid).split('@')[0],
    chatId: jid,
    message: 'Test message from N8N command',
    messageType: 'text',
    isGroup: jid.endsWith('@g.us'),
    timestamp: Date.now(),
    isTest: true,
    botInfo: {
      responseEndpoint: 'http://localhost:3000/webhook/n8n/send',
      chatId: jid
    }
  };
  
  try {
    const response = await sendToN8N(testPayload);
    
    if (response) {
      await sock.sendMessage(jid, {
        text: `✅ *N8N TEST SUCCESS*\n\nResponse received:\n\`\`\`json\n${JSON.stringify(response, null, 2)}\n\`\`\``
      });
    } else {
      await sock.sendMessage(jid, {
        text: '❌ *N8N TEST FAILED*\n\nNo response from N8N webhook. Check logs for details.'
      });
    }
  } catch (err) {
    await sock.sendMessage(jid, {
      text: `❌ *N8N TEST ERROR*\n\n${err.message}`
    });
  }
}

async function handleHelp(sock, jid) {
  const helpText = `🔧 *N8N INTEGRATION COMMANDS*

📍 *Available commands:*
• \`.n8n status\` - Show current status
• \`.n8n enable\` - Enable N8N integration
• \`.n8n disable\` - Disable N8N integration  
• \`.n8n config\` - Show configuration
• \`.n8n test\` - Test webhook connection

🔄 *How it works:*
1. WhatsApp message received
2. Sent to N8N webhook for AI processing
3. N8N processes with AI agent
4. N8N sends response back via API
5. Bot replies to user

💡 *Setup:*
1. Configure N8N webhook URL in \`n8n-config.json\`
2. Enable integration: \`.n8n enable\`
3. Test connection: \`.n8n test\``;

  await sock.sendMessage(jid, { text: helpText });
}