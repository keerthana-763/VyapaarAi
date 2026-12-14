import { Bot, Send, Trash2, User } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AI_SAMPLE_PROMPTS, translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { ChatMessage } from '../types';
import { formatDateTime } from '../utils/format';

export function AiAssistantPage() {
  const { language, user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ messages: ChatMessage[] }>('/api/ai/chat/history');
      setMessages(res.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load chat history.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput('');
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticUser: ChatMessage = {
      id: tempId,
      userId: user?.id || '',
      role: 'user',
      content: trimmed,
      language,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await apiRequest<{
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, language }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(trimmed);
      setError(err instanceof Error ? err.message : 'Unable to get AI response.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await apiRequest('/api/ai/chat/history', { method: 'DELETE' });
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear chat.');
    }
  };

  const prompts = AI_SAMPLE_PROMPTS[language] || AI_SAMPLE_PROMPTS.en;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {translate(language, 'navAiAssistant')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Answers are grounded strictly in your real inventory, sales, and expense records.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{translate(language, 'clearChat')}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chat Thread */}
        <div className="flex h-[calc(100vh-15rem)] min-h-[460px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {loadingHistory ? (
              <p className="py-12 text-center text-sm text-slate-500">Loading conversation...</p>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Bot className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                  Ask VyapaarAI anything about your shop
                </h2>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  Ask in English, Kannada, or Hindi. Pick a starter question on the right or type your own below.
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <div className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F2342] text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#0F2342] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                    <div
                      className={`mt-1.5 text-[11px] ${
                        m.role === 'user' ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {formatDateTime(m.createdAt)}
                    </div>
                  </div>
                  {m.role === 'user' && (
                    <div className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-3">
                <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F2342] text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  Analyzing your sales, inventory, and expenses...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-3 sm:p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={translate(language, 'askAssistantPlaceholder')}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0F2342] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17345E] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{translate(language, 'send')}</span>
            </button>
          </form>
        </div>

        {/* Suggested Prompts */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            {translate(language, 'suggestedPromptsTitle')}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Tap any question to ask VyapaarAI right away.
          </p>
          <div className="mt-4 space-y-2">
            {prompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendQuestion(q)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/50 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
