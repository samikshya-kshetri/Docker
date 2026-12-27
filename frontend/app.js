const API_URL = '';

// DOM elements
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const loadHistoryButton = document.getElementById('loadHistoryButton');
const clearHistoryButton = document.getElementById('clearHistoryButton');
const statsButton = document.getElementById('statsButton');
const messageCount = document.getElementById('message-count');
const statusIndicator = document.getElementById('status-indicator');
const statsModal = document.getElementById('statsModal');
const statsContent = document.getElementById('statsContent');
const closeModal = document.querySelector('.close');

let messageCounter = 0;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkBackendStatus();
    setupEventListeners();
    autoResizeTextarea();
});

// Setup event listeners
function setupEventListeners() {
    sendButton.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    loadHistoryButton.addEventListener('click', loadHistory);
    clearHistoryButton.addEventListener('click', clearHistory);
    statsButton.addEventListener('click', showStats);
    
    closeModal.addEventListener('click', () => {
        statsModal.style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        if (e.target === statsModal) {
            statsModal.style.display = 'none';
        }
    });
    
    messageInput.addEventListener('input', autoResizeTextarea);
}

// Auto-resize textarea
function autoResizeTextarea() {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 100) + 'px';
}

// Check backend status
async function checkBackendStatus() {
    try {
        const response = await fetch(`${API_URL}/health`);
        if (response.ok) {
            statusIndicator.style.color = '#4ade80';
            statusIndicator.title = 'Backend connected';
        } else {
            throw new Error('Backend not healthy');
        }
    } catch (error) {
        statusIndicator.style.color = '#ef4444';
        statusIndicator.title = 'Backend disconnected';
        showNotification('Backend is not available. Please start the server.', 'error');
    }
}

// Send message
async function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) return;
    
    // Disable input while sending
    messageInput.disabled = true;
    sendButton.disabled = true;
    
    // Add user message to chat
    addMessage(message, 'user');
    messageInput.value = '';
    autoResizeTextarea();
    
    // Show typing indicator
    const typingId = showTypingIndicator();
    
    try {
        const response = await fetch(`${API_URL}/api/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message })
        });
        
        if (!response.ok) {
            throw new Error('Failed to send message');
        }
        
        const data = await response.json();
        
        // Remove typing indicator
        removeTypingIndicator(typingId);
        
        // Add bot response
        addMessage(data.botResponse, 'bot', data.timestamp);
        updateMessageCount();
        
    } catch (error) {
        removeTypingIndicator(typingId);
        showNotification('Failed to send message. Check if backend is running.', 'error');
        console.error('Error:', error);
    } finally {
        messageInput.disabled = false;
        sendButton.disabled = false;
        messageInput.focus();
    }
}

// Add message to chat
function addMessage(text, type, timestamp = new Date()) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}-message`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = text;
    
    const timestampDiv = document.createElement('div');
    timestampDiv.className = 'message-timestamp';
    timestampDiv.textContent = new Date(timestamp).toLocaleTimeString();
    
    messageDiv.appendChild(contentDiv);
    messageDiv.appendChild(timestampDiv);
    
    // Remove welcome message if it exists
    const welcomeMessage = chatMessages.querySelector('.welcome-message');
    if (welcomeMessage) {
        welcomeMessage.remove();
    }
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    messageCounter++;
}

// Show typing indicator
function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot-message';
    typingDiv.id = 'typing-indicator';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content typing-indicator';
    contentDiv.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;
    
    typingDiv.appendChild(contentDiv);
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    return 'typing-indicator';
}

// Remove typing indicator
function removeTypingIndicator(id) {
    const indicator = document.getElementById(id);
    if (indicator) {
        indicator.remove();
    }
}

// Load chat history
async function loadHistory() {
    try {
        const response = await fetch(`${API_URL}/api/history`);
        
        if (!response.ok) {
            throw new Error('Failed to load history');
        }
        
        const data = await response.json();
        
        // Clear current messages
        chatMessages.innerHTML = '';
        messageCounter = 0;
        
        if (data.messages.length === 0) {
            chatMessages.innerHTML = `
                <div class="welcome-message">
                    <h2>No chat history found</h2>
                    <p>Start a conversation to see messages here.</p>
                </div>
            `;
        } else {
            data.messages.forEach(msg => {
                addMessage(msg.user_message, 'user', msg.timestamp);
                addMessage(msg.bot_response, 'bot', msg.timestamp);
            });
            showNotification(`Loaded ${data.messages.length} conversations`, 'success');
        }
        
        updateMessageCount();
        
    } catch (error) {
        showNotification('Failed to load history', 'error');
        console.error('Error:', error);
    }
}

// Clear chat history
async function clearHistory() {
    if (!confirm('Are you sure you want to clear all chat history?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/api/history`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error('Failed to clear history');
        }
        
        chatMessages.innerHTML = `
            <div class="welcome-message">
                <h2>Chat history cleared!</h2>
                <p>Start a new conversation below.</p>
            </div>
        `;
        
        messageCounter = 0;
        updateMessageCount();
        showNotification('Chat history cleared successfully', 'success');
        
    } catch (error) {
        showNotification('Failed to clear history', 'error');
        console.error('Error:', error);
    }
}

// Show statistics
async function showStats() {
    try {
        const response = await fetch(`${API_URL}/api/stats`);
        
        if (!response.ok) {
            throw new Error('Failed to fetch stats');
        }
        
        const data = await response.json();
        
        statsContent.innerHTML = `
            <div class="stat-item">
                <span class="stat-label">Total Messages</span>
                <span class="stat-value">${data.totalMessages}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">First Message</span>
                <span class="stat-value">${data.firstMessage ? new Date(data.firstMessage).toLocaleString() : 'N/A'}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Last Message</span>
                <span class="stat-value">${data.lastMessage ? new Date(data.lastMessage).toLocaleString() : 'N/A'}</span>
            </div>
        `;
        
        statsModal.style.display = 'block';
        
    } catch (error) {
        showNotification('Failed to fetch statistics', 'error');
        console.error('Error:', error);
    }
}

// Update message count
function updateMessageCount() {
    messageCount.textContent = `${messageCounter} messages`;
}

// Show notification
function showNotification(message, type) {
    // Simple alert for now - can be enhanced with toast notifications
    console.log(`[${type.toUpperCase()}] ${message}`);
}
