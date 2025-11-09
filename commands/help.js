// Command: .help
// Usage: .help
// Description: Tampilkan daftar command

export default async function (sock, msg, text, args) {
  const jid = msg.key.remoteJid;
  
  const helpText = `🤖 *BOT COMMAND LIST*

📍 *Basic Commands:*
• \`.ping\` - Test bot connection
• \`.help\` - Show this help
• \`.info\` - Bot information

📝 *Example:*
\`.ping\` → Bot will reply with "Pong!"

💡 *Tips:*
Prefix yang bisa digunakan: ${['.', '>', '$', '@'].join(', ')}

_Bot ini menggunakan Baileys WhatsApp API_`;

  await sock.sendMessage(jid, {
    text: helpText
  });
}