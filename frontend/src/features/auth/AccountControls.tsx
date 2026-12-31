import { useAccount } from './accountContext';

export default function AccountControls() {
  const { session, checking, busy, error, openLogin, openPassword, logout } = useAccount();
  if (!session?.AUTHENTICATED) return <button type="button" className="user-area account-control" disabled={checking || busy}
    title={error || '로그인'} onClick={openLogin}>{checking ? '로그인 확인 중…' : '로그인'}</button>;
  return <div className="account-controls">
    <button type="button" className="shell-icon-button" title="내 비밀번호 변경" aria-label="내 비밀번호 변경" disabled={busy} onClick={openPassword}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="8" cy="9" r="4" /><path d="m11 12 9 9m-3-3 3-3m-6 0 3-3" /></svg>
    </button>
    <button type="button" className="user-area account-control" title={`${session.LOGIN_ID} 로그아웃`} aria-label={`${session.LOGIN_ID} 로그아웃`} disabled={busy} onClick={() => void logout()}>
      <span>{session.USER_NAME}</span><strong>{session.LOGIN_ID}</strong><span>로그아웃</span>
    </button>
  </div>;
}
