import {useEffect, useRef, useState, type FormEvent, type KeyboardEvent} from 'react';
import {
  AlertCircle,
  CalendarClock,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import type {ChatMessage} from '../types';
import {SafeMarkdown} from './SafeMarkdown';

interface ChatPanelProps {
  messages: ChatMessage[];
  customerName: string;
  hasPrediction: boolean;
  isWaiting: boolean;
  error: string | null;
  onSendMessage: (text: string) => void;
  onDismissError: () => void;
}

const DRAFT_EMAIL_MESSAGE = 'Draft a retention email to this customer';
const LOG_SHEET_MESSAGE = 'Log this prediction to the sheet';

export function ChatPanel({
  messages,
  customerName,
  hasPrediction,
  isWaiting,
  error,
  onSendMessage,
  onDismissError,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [showFollowUpForm, setShowFollowUpForm] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages, isWaiting, error]);

  useEffect(() => {
    if (!hasPrediction) {
      setShowFollowUpForm(false);
      setFollowUpDate('');
      setFollowUpTime('');
      setFollowUpError(null);
    }
  }, [hasPrediction]);

  useEffect(() => {
    if (!isWaiting) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWaiting]);

  function handleChatSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitDraft();
  }

  function submitDraft() {
    const trimmed = draft.trim();
    if (!trimmed || isWaiting) return;
    setDraft('');
    onSendMessage(trimmed);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitDraft();
    }
  }

  function handleFollowUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isWaiting) return;

    if (!followUpDate || !followUpTime) {
      setFollowUpError('Choose both a date and a time before sending.');
      return;
    }

    setFollowUpError(null);
    setShowFollowUpForm(false);
    onSendMessage(`Schedule a follow-up on ${followUpDate} at ${followUpTime}`);
    setFollowUpDate('');
    setFollowUpTime('');
  }

  return (
    <section
      aria-labelledby="chat-panel-heading"
      className="flex flex-col h-full bg-[#F6F7F9]"
    >
      <div className="px-5 sm:px-6 pt-5 pb-4 bg-[#FFFFFF] border-b border-[#E2E6EC]">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="chat-panel-heading"
            className="font-display text-base font-semibold tracking-tight text-[#0F172A]"
          >
            Retention agent
          </h2>
          {customerName.trim() ? (
            <span className="text-xs text-[#64748B] truncate max-w-[200px]">
              {customerName.trim()}
            </span>
          ) : (
            <span className="text-xs text-[#64748B] whitespace-nowrap shrink-0">
              No active customer
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
          Replies come directly from your connected n8n workflow.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
        {messages.length === 0 && !isWaiting && !error && (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-sm mx-auto px-4">
            <div className="w-11 h-11 rounded-lg bg-[#FFFFFF] border border-[#E2E6EC] flex items-center justify-center text-[#64748B] mb-4">
              <MessageSquare className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1.5">
              Ready to review a customer
            </h3>
            <p className="text-sm leading-relaxed text-[#64748B]">
              Fill in the customer details and select Check risk to receive a churn assessment and unlock follow-up actions.
            </p>
          </div>
        )}

        {messages.map((message) => {
          const isUser = message.role === 'user';
          return (
            <div
              key={message.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 mb-1.5 text-xs text-[#64748B]">
                <span className="font-medium text-[#475569]">
                  {isUser ? 'You' : 'ChurnGuard agent'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono">{message.timestamp}</span>
              </div>

              {isUser ? (
                <div className="max-w-[90%] sm:max-w-[80%] bg-[#1E3A5F] text-[#FFFFFF] rounded-xl rounded-tr-xs px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {message.content}
                </div>
              ) : (
                <div className="max-w-[96%] sm:max-w-[88%] bg-[#FFFFFF] border border-[#E2E6EC] rounded-xl rounded-tl-xs px-4 sm:px-5 py-3.5">
                  <SafeMarkdown content={message.content} />
                </div>
              )}
            </div>
          );
        })}

        {isWaiting && (
          <div className="flex flex-col items-start" role="status" aria-live="polite">
            <div className="flex items-center gap-2 mb-1.5 text-xs text-[#64748B]">
              <span className="font-medium text-[#475569]">ChurnGuard agent</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-mono">{elapsedSeconds}s</span>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E6EC] rounded-xl rounded-tl-xs px-4 py-3 text-sm text-[#475569] flex items-center gap-3">
              <span
                className="inline-block w-4 h-4 rounded-full border-2 border-[#CBD3DE] border-t-[#1E3A5F] animate-spin shrink-0"
                aria-hidden="true"
              />
              <span>Waiting for the retention workflow response...</span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-[#7F1D1D]">Request failed</p>
              <p className="mt-0.5 leading-relaxed break-words">{error}</p>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="p-1 -m-1 text-[#991B1B] hover:text-[#7F1D1D] rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div ref={endRef} />
      </div>

      <div className="bg-[#FFFFFF] border-t border-[#E2E6EC] px-4 sm:px-6 py-4 space-y-3">
        {hasPrediction && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isWaiting}
                onClick={() => onSendMessage(DRAFT_EMAIL_MESSAGE)}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] hover:bg-[#E1EBF4] border border-[#D4E1EE] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{DRAFT_EMAIL_MESSAGE}</span>
              </button>

              <button
                type="button"
                disabled={isWaiting}
                onClick={() => onSendMessage(LOG_SHEET_MESSAGE)}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] hover:bg-[#E1EBF4] border border-[#D4E1EE] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{LOG_SHEET_MESSAGE}</span>
              </button>

              <button
                type="button"
                disabled={isWaiting}
                aria-expanded={showFollowUpForm}
                onClick={() => {
                  setFollowUpError(null);
                  setShowFollowUpForm((prev) => !prev);
                }}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] hover:bg-[#E1EBF4] border border-[#D4E1EE] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Schedule a follow-up</span>
              </button>
            </div>

            {showFollowUpForm && (
              <form
                onSubmit={handleFollowUpSubmit}
                className="p-3.5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Select follow-up date and time
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFollowUpForm(false)}
                    disabled={isWaiting}
                    aria-label="Close follow-up picker"
                    className="p-1 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="follow-up-date" className="block text-xs text-[#475569] mb-1">
                      Date
                    </label>
                    <input
                      id="follow-up-date"
                      type="date"
                      value={followUpDate}
                      onChange={(e) => {
                        setFollowUpDate(e.target.value);
                        if (followUpError) setFollowUpError(null);
                      }}
                      disabled={isWaiting}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-[#FFFFFF] border border-[#CBD3DE] rounded-lg tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label htmlFor="follow-up-time" className="block text-xs text-[#475569] mb-1">
                      Time
                    </label>
                    <input
                      id="follow-up-time"
                      type="time"
                      value={followUpTime}
                      onChange={(e) => {
                        setFollowUpTime(e.target.value);
                        if (followUpError) setFollowUpError(null);
                      }}
                      disabled={isWaiting}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-[#FFFFFF] border border-[#CBD3DE] rounded-lg tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:opacity-60"
                    />
                  </div>
                </div>

                {followUpError && (
                  <p className="text-xs text-[#B91C1C]">{followUpError}</p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isWaiting}
                    onClick={() => setShowFollowUpForm(false)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isWaiting}
                    className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60"
                  >
                    Confirm follow-up
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <form onSubmit={handleChatSubmit} className="flex items-end gap-2.5">
          <div className="flex-1 min-w-0">
            <label htmlFor="chat-input" className="sr-only">
              Message the retention agent
            </label>
            <textarea
              id="chat-input"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isWaiting}
              placeholder="Ask a follow-up question or give instructions..."
              className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-[#F6F7F9] border border-[#CBD3DE] rounded-lg resize-none focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isWaiting || !draft.trim()}
            aria-label="Send message"
            className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-medium text-[#FFFFFF] bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
