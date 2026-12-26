import type {CustomerFormData} from '../types';

export function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function formatTimestamp(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

export function formatRiskCheckMessage(data: CustomerFormData): string {
  const name = data.name.trim();
  const email = data.email.trim();
  const tenure = data.tenureMonths.trim();
  const contract = data.contractType;
  const charges = data.monthlyChargesPkr.trim();
  const supportCalls = data.supportCalls.trim();
  const dataUsage = data.dataUsageGb.trim();
  const latePayments = data.latePayments.trim();

  const dataUsageSentence = dataUsage
    ? `uses ${dataUsage} GB of data per month, `
    : 'has no monthly data usage recorded, ';

  return `Please check the churn risk for customer ${name} (${email}). They have a tenure of ${tenure} months on a ${contract} contract, pay PKR ${charges} per month, have made ${supportCalls} support calls, ${dataUsageSentence}and have ${latePayments} late payments.`;
}
