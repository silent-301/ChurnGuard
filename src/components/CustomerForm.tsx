import {useState, type FormEvent} from 'react';
import {RotateCcw, Send} from 'lucide-react';
import {CONTRACT_OPTIONS, type ContractType, type CustomerFormData} from '../types';

interface CustomerFormProps {
  data: CustomerFormData;
  sessionId: string;
  isWaiting: boolean;
  onChange: (next: CustomerFormData) => void;
  onCheckRisk: (data: CustomerFormData) => void;
  onReset: () => void;
}

type FieldErrors = Partial<Record<keyof CustomerFormData, string>>;

function validateCustomerForm(data: CustomerFormData): FieldErrors {
  const errors: FieldErrors = {};

  if (!data.name.trim()) {
    errors.name = 'Enter customer name.';
  }

  const email = data.email.trim();
  if (!email) {
    errors.email = 'Enter customer email.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const tenure = Number(data.tenureMonths);
  if (data.tenureMonths.trim() === '' || Number.isNaN(tenure) || tenure < 0 || !Number.isInteger(tenure)) {
    errors.tenureMonths = 'Enter a whole number of months (0 or more).';
  }

  const charges = Number(data.monthlyChargesPkr);
  if (data.monthlyChargesPkr.trim() === '' || Number.isNaN(charges) || charges < 0) {
    errors.monthlyChargesPkr = 'Enter monthly charges in PKR (0 or more).';
  }

  const calls = Number(data.supportCalls);
  if (data.supportCalls.trim() === '' || Number.isNaN(calls) || calls < 0 || !Number.isInteger(calls)) {
    errors.supportCalls = 'Enter a whole number (0 or more).';
  }

  if (data.dataUsageGb.trim() !== '') {
    const usage = Number(data.dataUsageGb);
    if (Number.isNaN(usage) || usage < 0) {
      errors.dataUsageGb = 'Enter a valid amount in GB (0 or more).';
    }
  }

  const late = Number(data.latePayments);
  if (data.latePayments.trim() === '' || Number.isNaN(late) || late < 0 || !Number.isInteger(late)) {
    errors.latePayments = 'Enter a whole number (0 or more).';
  }

  return errors;
}

const inputBaseClass =
  'w-full min-h-[42px] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-[#FFFFFF] border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:opacity-60 disabled:bg-[#F6F7F9]';

export function CustomerForm({
  data,
  sessionId,
  isWaiting,
  onChange,
  onCheckRisk,
  onReset,
}: CustomerFormProps) {
  const [errors, setErrors] = useState<FieldErrors>({});

  function updateField<K extends keyof CustomerFormData>(field: K, value: CustomerFormData[K]) {
    onChange({...data, [field]: value});
    if (errors[field]) {
      setErrors((prev) => {
        const next = {...prev};
        delete next[field];
        return next;
      });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isWaiting) return;

    const validationErrors = validateCustomerForm(data);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    onCheckRisk(data);
  }

  function handleReset() {
    if (isWaiting) return;
    setErrors({});
    onReset();
  }

  const shortSession = sessionId.slice(0, 8);

  return (
    <section
      aria-labelledby="customer-form-heading"
      className="flex flex-col h-full bg-[#FFFFFF] lg:border-r border-[#E2E6EC]"
    >
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#E2E6EC]">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="customer-form-heading"
            className="font-display text-base font-semibold tracking-tight text-[#0F172A]"
          >
            Customer details
          </h2>
          <span
            className="text-xs text-[#64748B] font-mono tabular-nums whitespace-nowrap shrink-0"
            title={`Session ID: ${sessionId}`}
          >
            Session {shortSession}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
          Enter account activity to assess churn risk with the retention workflow.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
      >
        <div>
          <label htmlFor="customer-name" className="block text-sm font-medium text-[#0F172A] mb-1.5">
            Customer name
          </label>
          <input
            id="customer-name"
            type="text"
            value={data.name}
            onChange={(e) => updateField('name', e.target.value)}
            disabled={isWaiting}
            placeholder="Full name"
            className={`${inputBaseClass} ${errors.name ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
          />
          {errors.name && <p className="mt-1 text-xs text-[#B91C1C]">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="customer-email" className="block text-sm font-medium text-[#0F172A] mb-1.5">
            Email address
          </label>
          <input
            id="customer-email"
            type="email"
            value={data.email}
            onChange={(e) => updateField('email', e.target.value)}
            disabled={isWaiting}
            placeholder="name@example.com"
            className={`${inputBaseClass} ${errors.email ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
          />
          {errors.email && <p className="mt-1 text-xs text-[#B91C1C]">{errors.email}</p>}
        </div>

        <div>
          <span id="contract-type-label" className="block text-sm font-medium text-[#0F172A] mb-1.5">
            Contract type
          </span>
          <div
            role="radiogroup"
            aria-labelledby="contract-type-label"
            className="grid grid-cols-3 gap-1 p-1 bg-[#F0F2F5] rounded-lg"
          >
            {CONTRACT_OPTIONS.map((option: ContractType) => {
              const selected = data.contractType === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isWaiting}
                  onClick={() => updateField('contractType', option)}
                  className={`min-h-[38px] px-2 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed ${
                    selected
                      ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="customer-tenure" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Tenure (months)
            </label>
            <input
              id="customer-tenure"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={data.tenureMonths}
              onChange={(e) => updateField('tenureMonths', e.target.value)}
              disabled={isWaiting}
              placeholder="0"
              className={`${inputBaseClass} tabular-nums font-mono ${errors.tenureMonths ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
            />
            {errors.tenureMonths && <p className="mt-1 text-xs text-[#B91C1C]">{errors.tenureMonths}</p>}
          </div>

          <div>
            <label htmlFor="customer-charges" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Monthly charges (PKR)
            </label>
            <input
              id="customer-charges"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={data.monthlyChargesPkr}
              onChange={(e) => updateField('monthlyChargesPkr', e.target.value)}
              disabled={isWaiting}
              placeholder="0"
              className={`${inputBaseClass} tabular-nums font-mono ${errors.monthlyChargesPkr ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
            />
            {errors.monthlyChargesPkr && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.monthlyChargesPkr}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="customer-support-calls" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Support calls
            </label>
            <input
              id="customer-support-calls"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={data.supportCalls}
              onChange={(e) => updateField('supportCalls', e.target.value)}
              disabled={isWaiting}
              placeholder="0"
              className={`${inputBaseClass} tabular-nums font-mono ${errors.supportCalls ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
            />
            {errors.supportCalls && <p className="mt-1 text-xs text-[#B91C1C]">{errors.supportCalls}</p>}
          </div>

          <div>
            <label htmlFor="customer-late-payments" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Late payments
            </label>
            <input
              id="customer-late-payments"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={data.latePayments}
              onChange={(e) => updateField('latePayments', e.target.value)}
              disabled={isWaiting}
              placeholder="0"
              className={`${inputBaseClass} tabular-nums font-mono ${errors.latePayments ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
            />
            {errors.latePayments && <p className="mt-1 text-xs text-[#B91C1C]">{errors.latePayments}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="customer-data-usage" className="block text-sm font-medium text-[#0F172A] mb-1.5">
            Data usage GB <span className="font-normal text-[#64748B]">(optional)</span>
          </label>
          <input
            id="customer-data-usage"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={data.dataUsageGb}
            onChange={(e) => updateField('dataUsageGb', e.target.value)}
            disabled={isWaiting}
            placeholder="Leave blank if unavailable"
            className={`${inputBaseClass} tabular-nums font-mono ${errors.dataUsageGb ? 'border-[#DC2626]' : 'border-[#CBD3DE]'}`}
          />
          {errors.dataUsageGb && <p className="mt-1 text-xs text-[#B91C1C]">{errors.dataUsageGb}</p>}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          <button
            type="submit"
            disabled={isWaiting}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isWaiting ? 'Waiting for reply...' : 'Check risk'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={isWaiting}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] bg-[#FFFFFF] border border-[#CBD3DE] hover:bg-[#F0F2F5] rounded-lg whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <p className="pt-1 text-xs leading-relaxed text-[#64748B]">
          Predictions come from a practice model trained on synthetic data.
        </p>
      </form>
    </section>
  );
}
