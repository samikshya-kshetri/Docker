const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Simple request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Database configuration
const dbConfig = {
  host: process.env.DB_HOST || 'database',
  user: process.env.DB_USER || 'chatbot_user',
  password: process.env.DB_PASSWORD || 'chatbot_password',
  database: process.env.DB_NAME || 'chatbot_db'
};

let pool;

// Initialize database connection pool
async function initializeDatabase() {
  try {
    // Create connection pool
    pool = mysql.createPool(dbConfig);
    
    // Test connection
    const connection = await pool.getConnection();
    console.log('✅ Connected to MySQL database');
    
    // Create table if not exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_message TEXT NOT NULL,
        bot_response TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_timestamp (timestamp)
      )
    `);
    
    console.log('✅ Database table initialized');
    connection.release();
  } catch (error) {
    console.error('❌ Database connection error:', error);
    // Retry after 5 seconds
    setTimeout(initializeDatabase, 5000);
  }
}

// Simple bot response logic (can be replaced with AI later)
function generateBotResponse(userMessage) {
  const message = userMessage.toLowerCase();
  
  if (message.includes('hello') || message.includes('hi')) {
    return 'Hello! How can I help you today?';
  } else if (message.includes('how are you')) {
    return "I'm doing great! Thanks for asking. How can I assist you?";
  } else if (message.includes('bye') || message.includes('goodbye')) {
    return 'Goodbye! Have a great day!';
  } else if (message.includes('help')) {
    return 'I can chat with you and remember our conversation. Try asking me anything!';
  } else if (message.includes('name')) {
    return 'I am a simple chatbot. You can replace me with an AI model later!';
  } else if (message.includes('time')) {
    return `The current time is ${new Date().toLocaleTimeString()}`;
  } else if (message.includes('date')) {
    return `Today is ${new Date().toLocaleDateString()}`;
  } else if (message.includes('weather')) {
    return 'I cannot check the weather yet, but it\'s always sunny in the code! ☀️';
  } else {
    const responses = [
      'That\'s interesting! Tell me more.',
      'I see. What else would you like to know?',
      'Interesting perspective! Anything else on your mind?',
      'Got it! How can I help you further?',
      'Thanks for sharing! What else can I do for you?'
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
}

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

// Send a chat message
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    // Generate bot response
    const botResponse = generateBotResponse(message);
    
    // Save to database
    const [result] = await pool.query(
      'INSERT INTO chat_messages (user_message, bot_response) VALUES (?, ?)',
      [message, botResponse]
    );
    
    res.json({
      id: result.insertId,
      userMessage: message,
      botResponse: botResponse,
      timestamp: new Date()
    });
  } catch (error) {
    console.error('Error processing chat:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

// Get chat history
app.get('/api/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const [rows] = await pool.query(
      'SELECT * FROM chat_messages ORDER BY timestamp DESC LIMIT ?',
      [limit]
    );
    
    res.json({
      messages: rows.reverse(),
      count: rows.length
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// Clear chat history
app.delete('/api/history', async (req, res) => {
  try {
    await pool.query('DELETE FROM chat_messages');
    res.json({ message: 'Chat history cleared successfully' });
  } catch (error) {
    console.error('Error clearing history:', error);
    res.status(500).json({ error: 'Failed to clear chat history' });
  }
});

// Get statistics
app.get('/api/stats', async (req, res) => {
  try {
    const [countResult] = await pool.query('SELECT COUNT(*) as total FROM chat_messages');
    const [firstMessage] = await pool.query('SELECT timestamp FROM chat_messages ORDER BY timestamp ASC LIMIT 1');
    const [lastMessage] = await pool.query('SELECT timestamp FROM chat_messages ORDER BY timestamp DESC LIMIT 1');
    
    res.json({
      totalMessages: countResult[0].total,
      firstMessage: firstMessage[0]?.timestamp || null,
      lastMessage: lastMessage[0]?.timestamp || null
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Backend server running on port ${PORT}`);
  initializeDatabase();
});
