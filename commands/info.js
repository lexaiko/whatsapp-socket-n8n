// Command: .info
// Usage: .info
// Description: Informasi bot

import { getSenderInfo } from '../src/handler/message.js';

export default async function (sock, msg, text, args) {
  const jid = msg.key.remoteJid;
  const { senderNumber, isGroup, isAdmin } = getSenderInfo(msg);
  
  const botInfo = `🤖 *BOT INFORMATION*

📱 *Bot Status:* Online ✅
🔗 *Connection:* WhatsApp Web
⚡ *Engine:* Baileys v6.7.18
🌐 *API Server:* http://localhost:3000

👤 *Your Info:*
• Number: ${senderNumber}
• Chat Type: ${isGroup ? 'Group' : 'Private'}
• Admin: ${isAdmin ? 'Yes ✅' : 'No ❌'}

🕒 *Uptime:* ${Math.floor(process.uptime())} seconds
💾 *Memory:* ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB

_WhatsApp Startup Socket Bot_`;

  await sock.sendMessage(jid, {
    text: botInfo
  });
}