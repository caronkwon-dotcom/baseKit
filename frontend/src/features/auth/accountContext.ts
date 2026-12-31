import { createContext, useContext } from 'react';
import type { AccountSession } from '../../services/accountApi';

export interface AccountContextValue {
  session: AccountSession | null;
  checking: boolean;
  busy: boolean;
  error: string;
  refreshSession: () => Promise<AccountSession>;
  openLogin: () => void;
  openPassword: () => void;
  logout: () => Promise<void>;
}
export const AccountContext = createContext<AccountContextValue | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('AccountProvider가 필요합니다.');
  return value;
}
