export type ContractType = 'Monthly' | 'One year' | 'Two year';

export interface CustomerFormData {
  name: string;
  email: string;
  tenureMonths: string;
  contractType: ContractType;
  monthlyChargesPkr: string;
  supportCalls: string;
  dataUsageGb: string;
  latePayments: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export const INITIAL_CUSTOMER_FORM: CustomerFormData = {
  name: '',
  email: '',
  tenureMonths: '',
  contractType: 'Monthly',
  monthlyChargesPkr: '',
  supportCalls: '',
  dataUsageGb: '',
  latePayments: '',
};

export const CONTRACT_OPTIONS: ContractType[] = ['Monthly', 'One year', 'Two year'];
