import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { fileURLToPath } from 'url';
import { processMessageForN8N } from '../n8n-integration.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load config
const configPath = path.join(__dirname, '../../config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

// Command handlers storage
const messageHandlers = new Map();

// Load all message handlers dari commands/ (bukan express/socket)
async function loadMessageHandlers() {
  const commandsDir = path.join(__dirname, '../../commands');
  
  // Load regular commands
  for (const file of fs.readdirSync(commandsDir)) {
    if (!file.endsWith('.js') || file === 'a.js') continue; // Skip empty files
    
    try {
      const { default: handler } = await import(path.join(commandsDir, file));
      const commandName = path.basename(file, '.js');
      
      messageHandlers.set(commandName, handler);
      
      console.log(
        chalk.bold.hex('#899bdd')('[MESSAGE] Command Loaded : ') +
        chalk.yellow(commandName)
      );
    } catch (err) {
      console.error(
        chalk.bold.red('[MESSAGE] Failed to load command: ') +
        chalk.yellow(file),
        '\n',
        err
      );
    }
  }
  
  // Load admin commands
  const adminDir = path.join(commandsDir, 'admin');
  if (fs.existsSync(adminDir)) {
    for (const file of fs.readdirSync(adminDir)) {
      if (!file.endsWith('.js')) continue;
      
      try {
        const { default: handler } = await import(path.join(adminDir, file));
        const commandName = path.basename(file, '.js');
        
        messageHandlers.set(commandName, handler);
        
        console.log(
          chalk.bold.hex('#ff6b6b')('[ADMIN] Command Loaded : ') +
          chalk.yellow(commandName)
        );
      } catch (err) {
        console.error(
          chalk.bold.red('[ADMIN] Failed to load command: ') +
          chalk.yellow(file),
          '\n',
          err
        );
      }
    }
  }
}

// Flag to track if handlers are loaded
let handlersLoaded = false;

// Initialize handlers lazily
async function ensureHandlersLoaded() {
  if (!handlersLoaded) {
    await loadMessageHandlers();
    handlersLoaded = true;
  }
}

export async function processIncomingMessage(sock, msg, messageText) {
  // Ensure handlers are loaded before processing
  await ensureHandlersLoaded();
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant || msg.key.remoteJid;
  const senderNumber = sender.split('@')[0];
  
  // Send to N8N for AI processing (regardless of prefix)
  processMessageForN8N(sock, msg, messageText).catch(err => {
    console.error('N8N processing error:', err.message);
  });
  
  // Check if message starts with any prefix for bot commands
  const hasPrefix = config.prefix.some(p => messageText.startsWith(p));
  
  if (!hasPrefix) {
    // Log pesan tanpa prefix - akan diproses oleh N8N
    console.log(chalk.gray(`📝 Message sent to N8N from ${senderNumber}: ${messageText.slice(0, 50)}...`));
    return;
  }
  
  // Extract command dan arguments
  const prefix = config.prefix.find(p => messageText.startsWith(p));
  const args = messageText.slice(prefix.length).trim().split(' ');
  const command = args[0].toLowerCase();
  const text = messageText.slice(prefix.length).trim();
  
  console.log(chalk.bold.cyan(`💬 Command: ${command} from ${senderNumber}`));
  
  // Try to execute command handler
  const handler = messageHandlers.get(command);
  if (handler) {
    try {
      await handler(sock, msg, text, args);
    } catch (err) {
      console.error(chalk.red(`❌ Error in command ${command}:`), err);
      
      // Send error reply
      await sock.sendMessage(jid, {
        text: `❌ Error executing command: ${err.message}`
      });
    }
  } else {
    // Command tidak ditemukan
    console.log(chalk.yellow(`⚠️  Unknown command: ${command}`));
    
    // Optional: send help message
    // await sock.sendMessage(jid, {
    //   text: `❓ Command "${command}" not found. Available commands: ${Array.from(messageHandlers.keys()).join(', ')}`
    // });
  }
}

// Helper function untuk check admin
export function isAdmin(msg) {
  const sender = msg.key.participant || msg.key.remoteJid;
  const senderNumber = sender.split('@')[0];
  return config.admin.includes(senderNumber);
}

// Helper function untuk extract sender info
export function getSenderInfo(msg) {
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant || msg.key.remoteJid;
  const senderNumber = sender.split('@')[0];
  const isGroup = jid.endsWith('@g.us');
  
  return {
    jid,
    sender,
    senderNumber,
    isGroup,
    isAdmin: config.admin.includes(senderNumber)
  };
}