import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// ── API base ────────────────────────────────────────────────────────────────
// Uses Vite's dev-server proxy (/api → localhost:8003) so requests are
// same-origin and not intercepted by Kaspersky or other security software.
// In production, set VITE_RAG_API_URL to your deployed backend URL.
const RAG_API_BASE = import.meta.env.VITE_RAG_API_URL || '/api';

type ChatMessage = {
  id: number;
  text: string;
  isBot: boolean;
};

type RagHistoryItem = {
  role: 'user' | 'assistant';
  content: string;
};

type RagResponse = {
  answer: string;
  sources?: { title?: string; source?: string }[];
};

const FloatingChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      text: "Hi! I'm your Ovapal companion. I can help you understand your symptoms, suggest lifestyle changes, and answer questions about PCOS management. How can I assist you today?",
      isBot: true,
    },
  ]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const buildHistory = (allMessages: ChatMessage[]): RagHistoryItem[] =>
    allMessages.map((m) => ({
      role: m.isBot ? 'assistant' : 'user',
      content: m.text,
    }));

  const handleSendMessage = async () => {
    const trimmed = message.trim();
    if (!trimmed || isLoading) return;

    const userMessage: ChatMessage = {
      id: messages.length + 1,
      text: trimmed,
      isBot: false,
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setMessage('');
    setIsLoading(true);

    try {
      const history = buildHistory(updatedMessages);

      const res = await fetch(`${RAG_API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: trimmed, history }),
      });

      if (!res.ok) throw new Error(`RAG API error: ${res.status}`);

      const data: RagResponse = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          id: updatedMessages.length + 1,
          text:
            data.answer ||
            "I'm having trouble forming a response right now. Please try again.",
          isBot: true,
        },
      ]);
    } catch (error) {
      console.error('Error talking to RAG API:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: updatedMessages.length + 1,
          text: "Oops, I couldn't reach the Ovapal knowledge base right now. Please check your connection or try again in a bit.",
          isBot: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  return (
    <>
      {/* ── Chat Panel ─────────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className="
            fixed z-50 animate-scale-in
            /* mobile: full screen minus nav/button space */
            bottom-20 right-3 left-3
            /* sm+: fixed-width panel in bottom-right */
            sm:left-auto sm:right-6 sm:w-80
            /* height: leave room for floating button */
            h-[calc(100vh-10rem)] sm:h-96
            bg-gray-900 border border-pink-800/30 rounded-2xl shadow-2xl
            flex flex-col overflow-hidden
          "
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 bg-gradient-to-r from-pink-400 to-purple-400 rounded-t-2xl flex-shrink-0">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-pink-500" />
              </div>
              <span className="text-white font-medium">Ovapal</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white hover:bg-white/20 rounded-full p-1 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.isBot ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`
                    max-w-[85%] p-3 rounded-xl text-sm leading-relaxed
                    ${msg.isBot
                      ? 'bg-gray-800/40 text-gray-200 border border-pink-800/30'
                      : 'bg-gradient-to-r from-pink-400 to-purple-400 text-white'
                    }
                  `}
                >
                  {/* Render newlines as line breaks */}
                  {msg.text.split('\n').map((line, i) => (
                    <span key={i}>
                      {line}
                      {i < msg.text.split('\n').length - 1 && <br />}
                    </span>
                  ))}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[85%] p-3 rounded-xl text-sm bg-gray-800/40 text-gray-400 border border-pink-800/30 italic">
                  Thinking…
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-pink-800/20 flex-shrink-0 bg-gray-900">
            <div className="flex space-x-2">
              <Input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type your message..."
                onKeyDown={handleKeyDown}
                className="bg-gray-800/40 border-pink-800/30 text-white placeholder:text-gray-500 focus-visible:ring-pink-500/50 text-sm"
                disabled={isLoading}
              />
              <Button
                onClick={handleSendMessage}
                className="bg-gradient-to-r from-pink-400 to-purple-400 hover:from-pink-500 hover:to-purple-500 flex-shrink-0"
                disabled={isLoading}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Floating Button ─────────────────────────────────────────────── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="floating-chat animate-gentle-bounce"
        style={{ animationDelay: '2s' }}
      >
        <MessageCircle className="w-6 h-6" />
      </button>
    </>
  );
};

export default FloatingChatBot;
