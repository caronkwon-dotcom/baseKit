import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import FormModal from '../../components/common/FormModal';
import BaseKitMessage from '../../components/common/BaseKitMessage';
import { accountApi, AccountRequestError, type AccountSession } from '../../services/accountApi';
import { AccountContext } from './accountContext';

type Dialog = 'login' | 'password' | 'notice' | null;
const errorText = (error: unknown) => error instanceof Error ? error.message : '계정 요청을 처리하지 못했습니다.';

/** One real session for the Top account control and all MDI/standalone programs. */
export default function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Dialog>(null);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const requestVersion = useRef(0);
  const submitting = useRef(false);
  const invalidateRequests = useCallback(() => { ++requestVersion.current; }, []);
  const clearCredentials = () => { setPassword(''); setNextPassword(''); setConfirmation(''); };
  const close = () => { setMode(null); clearCredentials(); setNotice(''); };

  const refreshSession = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      const next = await accountApi.session().catch(error => {
        // Invalid-version response also clears the server session; the next GET returns anonymous state.
        if (error instanceof AccountRequestError && error.status === 401) return accountApi.session();
        throw error;
      });
      if (version === requestVersion.current) {
        setSession(next); setError('');
        if (next.AUTHENTICATED && next.PASSWORD_CHANGE_REQUIRED) setMode('password');
      }
      return next;
    } catch (error) {
      if (version === requestVersion.current) { setSession(null); setError(errorText(error)); }
      throw error;
    } finally { if (version === requestVersion.current) setChecking(false); }
  }, []);

  useEffect(() => {
    const refresh = () => { if (!submitting.current) void refreshSession().catch(() => {}); };
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener('focus', refresh);
    window.addEventListener('basekit:account-session-invalidated', refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', refresh); window.removeEventListener('basekit:account-session-invalidated', refresh); invalidateRequests(); };
  }, [refreshSession, invalidateRequests]);

  const openLogin = () => { clearCredentials(); setNotice(''); setMode('login'); };
  const openPassword = () => { clearCredentials(); setNotice(''); setMode('password'); };
  const run = async (work: () => Promise<void>) => {
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setNotice('');
    try { await work(); }
    catch (error) { setError(errorText(error)); setNotice(errorText(error)); setMode(current => current ?? 'notice'); }
    finally { submitting.current = false; setBusy(false); }
  };
  const submit = () => void run(async () => {
    if (mode === 'login') {
      await accountApi.login(loginId, password);
      clearCredentials(); setMode(null);
      const next = await refreshSession();
      if (next.PASSWORD_CHANGE_REQUIRED) setNotice('초기 또는 만료된 비밀번호를 변경해 주세요. 저장 후 다시 로그인합니다.');
      return;
    }
    if (mode === 'password') {
      if (nextPassword.length < 12 || nextPassword.length > 128 || nextPassword !== confirmation)
        throw new Error('새 비밀번호는 12~128자이며 확인 값과 일치해야 합니다.');
      await accountApi.changePassword(password, nextPassword);
      clearCredentials(); await refreshSession(); setMode('login');
      setNotice('비밀번호를 변경했습니다. 새 비밀번호로 다시 로그인해 주세요.');
    }
  });
  const logout = () => run(async () => {
    try {
      await accountApi.logout(); close(); await refreshSession();
    } catch (error) { setMode('notice'); throw error; }
  });
  return <AccountContext.Provider value={{ session, checking, busy, error, refreshSession, openLogin, openPassword, logout }}>
    {children}
    <FormModal open={mode !== null} title={mode === 'login' ? '로그인' : mode === 'password' ? '내 비밀번호 변경' : '계정 안내'}
      submitting={busy} onClose={close} onSubmit={mode === 'login' || mode === 'password' ? submit : undefined} submitLabel={mode === 'login' ? '로그인' : '저장'}>
      {(notice || error) && <BaseKitMessage type={notice.includes('변경했습니다') || notice.includes('초기 또는') ? 'info' : 'error'} message={notice || error} />}
      {(mode === 'login' || mode === 'password') && <form className="standard-form-grid" autoComplete="off" onSubmit={event => { event.preventDefault(); submit(); }}>
        {mode === 'login' ? <>
          <label className="form-full-row"><span>로그인 ID</span><input autoFocus autoComplete="username" maxLength={100} value={loginId} onChange={event => setLoginId(event.target.value)} /></label>
          <label className="form-full-row"><span>비밀번호</span><input type="password" autoComplete="current-password" maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></label>
        </> : <>
          <label className="form-full-row"><span>현재 비밀번호</span><input autoFocus type="password" autoComplete="current-password" maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></label>
          <label><span>새 비밀번호 (12~128자)</span><input type="password" autoComplete="new-password" maxLength={128} value={nextPassword} onChange={event => setNextPassword(event.target.value)} /></label>
          <label><span>새 비밀번호 확인</span><input type="password" autoComplete="new-password" maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
          <p className="form-full-row">저장 후 기존 세션이 만료됩니다. 새 비밀번호로 다시 로그인해 주세요.</p>
        </>}
        <button hidden type="submit" disabled={busy}>확인</button>
      </form>}
    </FormModal>
  </AccountContext.Provider>;
}
