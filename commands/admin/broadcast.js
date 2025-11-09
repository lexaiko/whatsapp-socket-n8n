// Command: .broadcast
// Usage: .broadcast <message>
// Description: Broadcast pesan ke semua kontak (Admin only)

import { isAdmin } from '../../src/handler/message.js';

export default async function (sock, msg, text, args) {
  const jid = msg.key.remoteJid;
  
  // Check admin
  if (!isAdmin(msg)) {
    return await sock.sendMessage(jid, {
      text: '❌ *ACCESS DENIED*\n\nCommand ini hanya untuk admin!'
    });
  }
  
  const message = args.slice(1).join(' ');
  
  if (!message) {
    return await sock.sendMessage(jid, {
      text: '❌ *INVALID USAGE*\n\nFormat: `.broadcast <message>`\n\nContoh: `.broadcast Halo semua!`'
    });
  }
  
  // Simulate broadcast (in real scenario, you would get contacts list)
  await sock.sendMessage(jid, {
    text: `📢 *BROADCAST SENT*\n\nMessage: "${message}"\n\n_Note: In production, this would be sent to all contacts_`
  });
}