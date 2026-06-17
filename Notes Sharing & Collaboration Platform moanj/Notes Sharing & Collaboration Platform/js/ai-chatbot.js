/**
 * Notes Sharing Platform - AI Chatbot Logic
 * Premium, glassmorphism-styled AI Assistant
 */

const AI_CONFIG = {
    name: "NoteBuddy AI",
    avatar: "🤖",
    typingSpeed: 1000,
    responses: {
        "hello": "Hello! I'm NoteBuddy, your academic assistant. How can I help you today?",
        "hi": "Hi there! Looking for some notes or want to share your own?",
        "how it works": "It's simple! 1. Create an account. 2. Upload your notes. 3. Help others and get rated! You can also download any notes you need.",
        "upload": "To upload notes, you'll need to login first. Once logged in, click the 'Upload' button on your dashboard.",
        "search": "You can search for notes by subject, topic, or semester using our smart search bar once you're inside the platform.",
        "price": "Notes Sharing is completely free for students! We believe in collaborative learning.",
        "help": "I can help you with: \n- How to upload notes\n- Finding study materials\n- Understanding how the platform works\n- Account setup",
        "default": "That's a great question! I'm still learning, but you can find more information in our 'How It Works' section or by signing up to explore the platform."
    }
};

class AIChatbot {
    constructor() {
        this.isOpen = false;
        this.messages = [
            { role: 'ai', content: "Hi! I'm **NoteBuddy AI**. I can help you find notes, explain how the platform works, or just chat about studying! 📚" }
        ];
        this.init();
    }

    init() {
        this.render();
        this.addEventListeners();
        this.renderMessages();
    }

    render() {
        const chatbotHTML = `
            <div id="ai-chatbot-container" class="ai-chatbot-container">
                <div id="ai-chatbot-window" class="ai-chatbot-window">
                    <div class="ai-chatbot-header">
                        <div class="ai-info">
                            <div class="ai-avatar">${AI_CONFIG.avatar}</div>
                            <div class="ai-status">
                                <span class="ai-name">${AI_CONFIG.name}</span>
                                <span class="ai-online-tag"><span class="dot"></span> Online</span>
                            </div>
                        </div>
                        <button id="close-chat" class="close-chat"><i class="fas fa-times"></i></button>
                    </div>
                    <div id="ai-chat-messages" class="ai-chat-messages">
                        <!-- Messages will appear here -->
                    </div>
                    <div class="ai-chat-input-area">
                        <div class="ai-typing-indicator" id="ai-typing">
                            <span></span><span></span><span></span>
                        </div>
                        <div class="input-wrapper-chat">
                            <input type="text" id="chat-input" placeholder="Type a message..." autocomplete="off">
                            <button id="send-chat" class="send-btn-chat"><i class="fas fa-paper-plane"></i></button>
                        </div>
                    </div>
                </div>
                <button id="ai-chatbot-toggle" class="ai-chatbot-toggle">
                    <i class="fas fa-comment-dots"></i>
                    <span class="pulse"></span>
                </button>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', chatbotHTML);
    }

    addEventListeners() {
        const toggleBtn = document.getElementById('ai-chatbot-toggle');
        const closeBtn = document.getElementById('close-chat');
        const sendBtn = document.getElementById('send-chat');
        const input = document.getElementById('chat-input');

        toggleBtn.addEventListener('click', () => this.toggleChat());
        closeBtn.addEventListener('click', () => this.toggleChat());
        
        sendBtn.addEventListener('click', () => this.handleSendMessage());
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSendMessage();
        });
    }

    toggleChat() {
        const window = document.getElementById('ai-chatbot-window');
        const toggle = document.getElementById('ai-chatbot-toggle');
        this.isOpen = !this.isOpen;

        if (this.isOpen) {
            window.classList.add('active');
            toggle.classList.add('hidden');
            setTimeout(() => {
                document.getElementById('chat-input').focus();
            }, 300);
        } else {
            window.classList.remove('active');
            toggle.classList.remove('hidden');
        }
    }

    handleSendMessage() {
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        
        if (!text) return;

        this.addMessage('user', text);
        input.value = '';
        
        this.showTyping(true);
        
        setTimeout(() => {
            const response = this.getResponse(text);
            this.showTyping(false);
            this.addMessage('ai', response);
        }, AI_CONFIG.typingSpeed);
    }

    addMessage(role, content) {
        this.messages.push({ role, content });
        this.renderMessages();
        this.scrollToBottom();
    }

    getResponse(text) {
        const lowerText = text.toLowerCase();
        for (const key in AI_CONFIG.responses) {
            if (lowerText.includes(key)) {
                return AI_CONFIG.responses[key];
            }
        }
        return AI_CONFIG.responses.default;
    }

    showTyping(show) {
        const indicator = document.getElementById('ai-typing');
        indicator.style.display = show ? 'flex' : 'none';
        this.scrollToBottom();
    }

    renderMessages() {
        const container = document.getElementById('ai-chat-messages');
        container.innerHTML = this.messages.map(msg => `
            <div class="message ${msg.role}">
                <div class="message-content">
                    ${this.formatContent(msg.content)}
                </div>
            </div>
        `).join('');
    }

    formatContent(content) {
        // Simple markdown-like formatting
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
    }

    scrollToBottom() {
        const container = document.getElementById('ai-chat-messages');
        container.scrollTop = container.scrollHeight;
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    window.noteBuddy = new AIChatbot();
});
