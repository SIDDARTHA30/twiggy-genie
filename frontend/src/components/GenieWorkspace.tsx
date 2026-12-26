import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  Square,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Lock,
  Shuffle,
} from 'lucide-react';
import { api } from '../lib/api';
import { getFreshSuggestions } from '../lib/foodVisuals';
import type { Cart, ChatMessage, Order, ToolTrace, UserProfile } from '../types';

interface GenieWorkspaceProps {
  user: UserProfile | null;
  city: string;
  memory: any;
  prefillPrompt: string | null;
  onConsumePrefill: () => void;
  onCartUpdate: (cart: Cart) => void;
  onOrderUpdate: (order: Order) => void;
  onRequireAuth: (reason: string) => void;
}

/** Renders clean ChatGPT-style inline **bold** formatting without raw markdown asterisks */
function renderFormattedText(text: string): ReactNode {
  const cleaned = text.replace(/^#{1,4}\s+/gm, '');
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#FAF3E8]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/** Converts a chat reply into a simple, friendly spoken summary for the speaker button */
function toSimpleSpeech(raw: string): string {
  const lines = raw
    .replace(/#{1,4}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/₹\s?(\d+)/g, '$1 rupees')
    .replace(/\bORD-[A-Z0-9-]+\b/gi, 'your order')
    .replace(/•|·|—|–/g, ', ')
    .replace(/\s*\([^)]*Spice[^)]*\)/gi, '')
    .split('\n')
    .map((l) => l.replace(/^[-•\d.)\s]+/, '').trim())
    .filter(Boolean);

  // Keep it conversational and concise (first 4 key sentences/lines)
  const summary = lines.slice(0, 4).join('. ').replace(/\.\s*\./g, '.');
  return summary.length > 320 ? `${summary.slice(0, 315)}...` : summary;
}

export function GenieWorkspace({
  user,
  city,
  prefillPrompt,
  onConsumePrefill,
  onCartUpdate,
  onOrderUpdate,
  onRequireAuth,
}: GenieWorkspaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Namaste! I am **Twiggy Genie**. Tell me what you are craving in English or Hinglish — ask for suggestions, list dishes under your budget, or add multiple items to your bag.',
    },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(() =>
    getFreshSuggestions(5, 'twiggy_genie_chat_suggestions')
  );
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);

  // Scroll ONLY the inner chat container smoothly without fighting streaming chunks
  const feedRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamingRef = useRef(false);
  const activeAssistantIdRef = useRef<string | null>(null);
  const voiceBaseInputRef = useRef('');

  useEffect(() => {
    if (!feedRef.current) return;
    feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [messages, statusText]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
        recognitionRef.current = null;
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (prefillPrompt && !streaming) {
      if (!user) {
        onRequireAuth('Sign up or log in to order with Genie AI.');
      } else {
        sendMessage(prefillPrompt);
      }
      onConsumePrefill();
    }
  }, [prefillPrompt, user]);

  const toggleSpeakMessage = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const spoken = toSimpleSpeech(text);
    if (!spoken) return;
    const utter = new SpeechSynthesisUtterance(spoken);
    utter.lang = 'en-IN';
    utter.rate = 1.02;
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utter);
  };

  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore already stopped
      }
      recognitionRef.current = null;
    }
    setVoiceListening(false);
  };

  const toggleVoiceInput = () => {
    if (!user) {
      onRequireAuth('Sign up or log in to use Voice Ordering with Genie.');
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input requires Chrome or Edge Web Speech API.');
      return;
    }
    if (voiceListening) {
      stopVoiceInput();
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    voiceBaseInputRef.current = input.trim();

    rec.onresult = (event: any) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const piece = event.results[i]?.[0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += piece;
        } else {
          interimText += piece;
        }
      }
      const spoken = `${finalText} ${interimText}`.replace(/\s+/g, ' ').trim();
      const combined = [voiceBaseInputRef.current, spoken].filter(Boolean).join(' ');
      setInput(combined);
    };
    rec.onerror = () => {
      recognitionRef.current = null;
      setVoiceListening(false);
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setVoiceListening(false);
    };
    recognitionRef.current = rec;
    setVoiceListening(true);
    rec.start();
  };

  const handleStopResponse = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    const currentAssistantId = activeAssistantIdRef.current;
    if (currentAssistantId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === currentAssistantId && !m.content.trim()
            ? { ...m, content: 'Response stopped.' }
            : m
        )
      );
    }
    activeAssistantIdRef.current = null;
    streamingRef.current = false;
    setStreaming(false);
    setStatusText('');
  };

  const sendMessage = async (textOverride?: string) => {
    if (voiceListening) {
      stopVoiceInput();
    }
    const text = (textOverride ?? input).trim();
    if (!text || streamingRef.current) return;

    if (!user) {
      onRequireAuth('Sign up or log in to start ordering with Genie AI.');
      return;
    }

    setInput('');
    streamingRef.current = true;
    setStreaming(true);
    setStatusText('Genie is thinking...');

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    const assistantId = `a_${Date.now() + 1}`;
    activeAssistantIdRef.current = assistantId;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      tool_calls: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    await api.streamChat(
      text,
      {
        onStatus: () => setStatusText('Genie is curating your reply...'),
        onToolCall: (trace: ToolTrace) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, tool_calls: [...(m.tool_calls || []), trace] }
                : m
            )
          );
        },
        onToken: (chunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        onCartUpdate: (cart) => onCartUpdate(cart),
        onOrderUpdate: (order) => onOrderUpdate(order),
        onDone: (payload) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: payload.reply || m.content,
                    tool_calls: payload.tool_calls || m.tool_calls,
                    preview: payload.latest_preview || null,
                    order: payload.latest_order || null,
                  }
                : m
            )
          );
          if (payload.cart) onCartUpdate(payload.cart);
          if (payload.latest_order) onOrderUpdate(payload.latest_order);
          abortControllerRef.current = null;
          activeAssistantIdRef.current = null;
          streamingRef.current = false;
          setStreaming(false);
          setStatusText('');
        },
        onAbort: () => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId && !m.content.trim()
                ? { ...m, content: 'Response stopped.' }
                : m
            )
          );
          abortControllerRef.current = null;
          activeAssistantIdRef.current = null;
          streamingRef.current = false;
          setStreaming(false);
          setStatusText('');
        },
        onError: (err) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: `⚠️ ${err}` } : m
            )
          );
          abortControllerRef.current = null;
          activeAssistantIdRef.current = null;
          streamingRef.current = false;
          setStreaming(false);
          setStatusText('');
        },
      },
      controller.signal
    );
  };

  const handleResetChat = async () => {
    stopVoiceInput();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    activeAssistantIdRef.current = null;
    streamingRef.current = false;
    setStreaming(false);
    setStatusText('');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    if (user) await api.clearChat().catch(() => {});
    setSuggestions(getFreshSuggestions(5, 'twiggy_genie_chat_suggestions'));
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'assistant',
        content: 'Fresh table set! Tell me what you feel like eating today — spicy, light, sweet, or a full meal.',
      },
    ]);
  };

  return (
    <div className="glass-panel flex h-[600px] flex-col overflow-hidden rounded-3xl">
      {/* Clean Minimal Header (removed command icon & top voice toggle) */}
      <div className="flex items-center justify-between border-b border-white/10 bg-black/30 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FF5A1F] to-[#F5C451] text-[#090706]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#FAF3E8]">Genie AI</div>
            <div className="text-[11px] text-[#A6927E]">
              {city} · Natural Food Concierge
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetChat}
          className="rounded-full border border-white/10 bg-white/5 p-2 text-[#A6927E] transition hover:border-[#F5C451]/50 hover:text-white"
          title="New conversation"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Messages Feed — Silky internal scrolling with ChatGPT-style bottom-left speaker icon per reply */}
      <div ref={feedRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.map((msg) => {
          const isSpeaking = speakingMsgId === msg.id;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#FF5A1F] to-[#D9420D] text-white shadow-md'
                    : 'border border-white/10 bg-[#1B1511]/90 text-[#F4E9DC]'
                }`}
              >
                {msg.content ? renderFormattedText(msg.content) : streaming ? '...' : ''}

                {msg.preview && !msg.order && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    <button
                      disabled={streaming}
                      onClick={() =>
                        sendMessage(
                          msg.preview!.requires_double_confirmation
                            ? 'Yes, confirm high value'
                            : 'Yes, place the order'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#34D399] px-4 py-1.5 text-xs font-bold text-[#081C13] transition hover:brightness-110"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {msg.preview.requires_double_confirmation
                        ? `Double-Confirm ₹${msg.preview.total}`
                        : `Confirm Order (₹${msg.preview.total})`}
                    </button>
                    <button
                      disabled={streaming}
                      onClick={() => sendMessage('Make it two')}
                      className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#FAF3E8] hover:border-[#F5C451]"
                    >
                      Make it two
                    </button>
                    <button
                      disabled={streaming}
                      onClick={() => sendMessage('Add a dessert to my cart too')}
                      className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#FAF3E8] hover:border-[#F5C451]"
                    >
                      + Add Dessert
                    </button>
                  </div>
                )}
              </div>

              {/* ChatGPT-style subtle bottom-left speaker icon under each assistant reply */}
              {msg.role === 'assistant' && msg.content && (
                <div className="mt-1.5 flex items-center gap-2 pl-1">
                  <button
                    type="button"
                    onClick={() => toggleSpeakMessage(msg.id, msg.content)}
                    title={isSpeaking ? 'Stop reading' : 'Read reply aloud'}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] transition ${
                      isSpeaking
                        ? 'bg-[#F5C451]/20 text-[#F5C451]'
                        : 'text-[#8D7B68] hover:bg-white/5 hover:text-[#FAF3E8]'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {statusText && (
          <div className="flex items-center gap-2.5 text-xs text-[#F5C451]">
            <span className="h-2 w-2 rounded-full bg-[#FF5A1F] animate-ping" />
            <span>{statusText}</span>
            <button
              type="button"
              onClick={handleStopResponse}
              className="inline-flex items-center gap-1 rounded-full border border-[#FF5A1F]/50 bg-[#FF5A1F]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#FAF3E8] transition hover:bg-[#FF5A1F]/30"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
              Stop
            </button>
          </div>
        )}
      </div>

      {/* Fresh Dynamic Suggestions (Changes on every refresh + Shuffle button) */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/5 bg-black/20 px-4 py-2">
        <button
          type="button"
          onClick={() => setSuggestions(getFreshSuggestions(5, 'twiggy_genie_chat_suggestions'))}
          title="Shuffle suggestions"
          className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] p-1.5 text-[#F5C451] transition hover:border-[#F5C451]/60 hover:bg-[#F5C451]/15"
        >
          <Shuffle className="h-3 w-3" />
        </button>
        {suggestions.map((p) => (
          <button
            key={p}
            type="button"
            disabled={streaming}
            onClick={() => sendMessage(p)}
            className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-[#D8C7B4] transition hover:border-[#FF5A1F] hover:text-white"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t border-white/10 bg-black/45 px-4 py-3"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
            voiceListening
              ? 'border-[#FF5A1F] bg-[#FF5A1F] text-white animate-pulse'
              : 'border-white/15 bg-white/5 text-[#D8C7B4] hover:border-[#F5C451] hover:text-white'
          }`}
          title={voiceListening ? 'Stop voice recording' : 'Start voice input'}
        >
          {voiceListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            voiceListening
              ? 'Listening... speak now, then click mic to stop or Send'
              : user
              ? 'Ask Genie: "Hi", "List biryani under 400", or "Add paneer biryani"...'
              : 'Sign up or log in to chat & order with Genie...'
          }
          className="flex-1 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-[#FAF3E8] placeholder-[#8D7B68] outline-none focus:border-[#FF5A1F]"
        />

        {streaming ? (
          <button
            type="button"
            onClick={handleStopResponse}
            title="Stop response"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FF5A1F] bg-[#FF5A1F]/20 text-[#FAF3E8] shadow-md transition hover:bg-[#FF5A1F]"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() && Boolean(user)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] text-white shadow-md transition hover:scale-105 disabled:opacity-40"
          >
            {user ? <Send className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </button>
        )}
      </form>
    </div>
  );
}
