/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useState} from 'react';
import {Lock, ShieldCheck} from 'lucide-react';
import {ChatPanel} from './components/ChatPanel';
import {CustomerForm} from './components/CustomerForm';
import {PasswordGate} from './components/PasswordGate';
import {INITIAL_CUSTOMER_FORM, type ChatMessage, type CustomerFormData} from './types';
import {formatRiskCheckMessage, formatTimestamp, generateSessionId} from './utils/session';

type MobileTab = 'form' | 'chat';

export default function App() {
  // Password stays strictly in memory for the current tab session.
  const [accessPassword, setAccessPassword] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string>(() => generateSessionId());
  const [customerData, setCustomerData] = useState<CustomerFormData>(INITIAL_CUSTOMER_FORM);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isWaiting, setIsWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('form');

  const hasPrediction = messages.some((msg) => msg.role === 'assistant');

  async function sendMessage(text: string) {
    if (!accessPassword || isWaiting) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const activeSessionId = sessionId;

    setError(null);
    setMobileTab('chat');
    setMessages((prev) => [
      ...prev,
      {
        id: generateSessionId(),
        role: 'user',
        content: trimmed,
        timestamp: formatTimestamp(),
      },
    ]);
    setIsWaiting(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          password: accessPassword,
          message: trimmed,
          sessionId: activeSessionId,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {reply?: unknown; error?: unknown}
        | null;

      if (response.status === 401) {
        setAccessPassword(null);
        return;
      }

      if (!response.ok) {
        const message =
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : `The server returned HTTP ${response.status}.`;
        setError(message);
        return;
      }

      if (typeof payload?.reply !== 'string') {
        setError('The server response did not include a valid reply.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: generateSessionId(),
          role: 'assistant',
          content: payload.reply as string,
          timestamp: formatTimestamp(),
        },
      ]);
    } catch {
      setError('Unable to reach the server. Please check your connection and try again.');
    } finally {
      setIsWaiting(false);
    }
  }

  function handleCheckRisk(data: CustomerFormData) {
    const prompt = formatRiskCheckMessage(data);
    void sendMessage(prompt);
  }

  function handleResetCustomer() {
    if (isWaiting) return;
    setCustomerData(INITIAL_CUSTOMER_FORM);
    setMessages([]);
    setError(null);
    setSessionId(generateSessionId());
    setMobileTab('form');
  }

  function handleLockWorkspace() {
    if (isWaiting) return;
    setAccessPassword(null);
    setCustomerData(INITIAL_CUSTOMER_FORM);
    setMessages([]);
    setError(null);
    setSessionId(generateSessionId());
    setMobileTab('form');
  }

  if (!accessPassword) {
    return (
      <PasswordGate
        onUnlock={(verifiedPassword) => {
          setAccessPassword(verifiedPassword);
          setSessionId(generateSessionId());
          setError(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F7F9]">
      <header className="sticky top-0 z-20 h-14 lg:h-16 bg-[#FFFFFF] border-b border-[#E2E6EC] shrink-0">
        <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
            <span className="font-display text-lg font-semibold tracking-tight text-[#0F172A]">
              ChurnGuard
            </span>
          </div>

          <button
            type="button"
            onClick={handleLockWorkspace}
            disabled={isWaiting}
            className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F0F2F5] rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock</span>
          </button>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Workspace view"
        className="lg:hidden sticky top-14 z-10 grid grid-cols-2 h-11 bg-[#FFFFFF] border-b border-[#E2E6EC] shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'form'}
          onClick={() => setMobileTab('form')}
          className={`text-sm font-medium border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F] ${
            mobileTab === 'form'
              ? 'border-[#1E3A5F] text-[#0F172A]'
              : 'border-transparent text-[#64748B]'
          }`}
        >
          Customer details
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'chat'}
          onClick={() => setMobileTab('chat')}
          className={`text-sm font-medium border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F] ${
            mobileTab === 'chat'
              ? 'border-[#1E3A5F] text-[#0F172A]'
              : 'border-transparent text-[#64748B]'
          }`}
        >
          Agent chat{messages.length > 0 ? ` (${messages.length})` : ''}
        </button>
      </div>

      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(360px,430px)_1fr]">
        <div
          className={`min-h-0 lg:h-full ${mobileTab === 'form' ? 'block' : 'hidden lg:block'}`}
        >
          <CustomerForm
            data={customerData}
            sessionId={sessionId}
            isWaiting={isWaiting}
            onChange={setCustomerData}
            onCheckRisk={handleCheckRisk}
            onReset={handleResetCustomer}
          />
        </div>

        <div
          className={`min-h-0 h-[calc(100dvh-6.25rem)] lg:h-full ${mobileTab === 'chat' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}`}
        >
          <ChatPanel
            messages={messages}
            customerName={customerData.name}
            hasPrediction={hasPrediction}
            isWaiting={isWaiting}
            error={error}
            onSendMessage={(text) => void sendMessage(text)}
            onDismissError={() => setError(null)}
          />
        </div>
      </main>
    </div>
  );
}
