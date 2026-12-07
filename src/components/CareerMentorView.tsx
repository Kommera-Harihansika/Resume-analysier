import { AlertCircle, Loader2, MessageSquareText, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AnalysisMeta, ChatMessage } from '../../shared/types';
import { apiRequest } from '../lib/api';
import { AnalysisModeNotice } from './AnalysisModeNotice';

const STARTER_PROMPTS = [
  'How can I improve my resume projects if I have no full-time experience?',
  'Which technical skills should I prioritize over the next 30 days for my target role?',
  'How should I structure answers for system design and behavioral interviews?',
  'What steps help transition from QA or support into backend or cloud engineering?',
];

export function CareerMentorView() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestMeta, setLatestMeta] = useState<AnalysisMeta | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiRequest<{ messages: ChatMessage[] }>('/api/chat')
      .then((res) => setMessages(res.messages))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load chat history.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    setInput('');

    try {
      const res = await apiRequest<{
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, includeContext }),
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      if (res.assistantMessage.analysisMeta) {
        setLatestMeta(res.assistantMessage.analysisMeta);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Career Mentor failed to respond.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  async function handleClear() {
    await apiRequest('/api/chat', { method: 'DELETE' });
    setMessages([]);
    setLatestMeta(null);
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col space-y-4">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Career Mentor Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Guidance on career selection, resume edits, skill building, and interview strategy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="h-4 w-4 accent-indigo-700"
            />
            <ShieldCheck className="h-4 w-4 text-indigo-700" />
            <span>Share my saved profile &amp; resume context</span>
          </label>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Chat</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <AnalysisModeNotice meta={latestMeta} />

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-700" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <MessageSquareText className="h-10 w-10 text-indigo-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-950">
              Ask Career Mentor anything
            </h2>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Get tailored advice using your profile and resume analysis, or toggle context sharing
              off above for general guidance.
            </p>
            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-indigo-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  {msg.role === 'assistant' &&
                    msg.analysisMeta?.engine === 'rule-based-fallback' && (
                      <div className="mb-2 flex items-center gap-1.5 border-b border-amber-200 pb-1.5 text-[11px] font-semibold text-amber-800">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{msg.analysisMeta.engineLabel} — Not Gemini AI Output</span>
                      </div>
                    )}
                  {msg.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-700" />
                  <span>Career Mentor is thinking...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about resume wording, target roles, learning resources, or interview prep..."
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
