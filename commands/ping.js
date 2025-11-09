// Command: .ping
// Usage: .ping
// Description: Tes koneksi bot

export default async function (sock, msg, text, args) {
  const jid = msg.key.remoteJid;
  
  await sock.sendMessage(jid, {
    text: '🏓 Pong! Bot is running...'
  });
}