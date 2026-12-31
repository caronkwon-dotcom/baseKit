import { useCallback, useEffect, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import SearchPanel, { type SearchFieldConfig } from '../components/common/SearchPanel';
import ActionButton from '../components/common/ActionButton';
import FormModal from '../components/common/FormModal';
import BaseKitMessage, { type BaseKitMessageType } from '../components/common/BaseKitMessage';
import BaseKitDataGrid from '../components/grid/BaseKitDataGrid';
import type { DataTableColumn } from '../components/common/DataTable';
import { accountApi, AccountRequestError, userApi, type AccountSession, type ManagedUser, type UserRoleOption, type UserSave } from '../services/accountApi';

interface Condition { keyword: string; useYn: string; lockedYn: string }
const initialCondition: Condition = { keyword: '', useYn: '', lockedYn: '' };
const fields: SearchFieldConfig<Condition>[] = [
  { key: 'keyword', label: '사용자', placeholder: '로그인 ID / 이름 / 부서' },
  { key: 'useYn', label: '사용 여부', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }] },
  { key: 'lockedYn', label: '잠금 여부', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'Y', label: '잠금' }, { value: 'N', label: '정상' }] },
];
const date = (v: string | null) => v ? new Date(v).toLocaleString('ko-KR') : '-';
const columns: DataTableColumn<ManagedUser>[] = [
  { key: 'LOGIN_ID', header: '로그인 ID', width: 155, render: r => r.LOGIN_ID },
  { key: 'USER_NAME', header: '사용자명', width: 110, render: r => r.USER_NAME },
  { key: 'DEPARTMENT_NAME', header: '부서', width: 130, render: r => r.DEPARTMENT_NAME ?? '' },
  { key: 'EMAIL', header: '이메일', width: 190, render: r => r.EMAIL ?? '' },
  { key: 'USE_YN', header: '사용', width: 65, render: r => r.USE_YN === 'Y' ? '사용' : '미사용' },
  { key: 'SYSTEM_ADMIN_YN', header: '시스템 관리자', width: 108, render: r => r.SYSTEM_ADMIN_YN === 'Y' ? '예' : '아니오' },
  { key: 'LOCKED_YN', header: '잠금', width: 65, render: r => r.LOCKED_YN === 'Y' ? '잠금' : '정상' },
  { key: 'LOGIN_FAIL_COUNT', header: '오류 횟수', width: 85, render: r => r.LOGIN_FAIL_COUNT },
  { key: 'PASSWORD_CHANGE_CYCLE_DAYS', header: '변경주기(일)', width: 110, render: r => r.PASSWORD_CHANGE_CYCLE_DAYS === null ? '기본 정책' : r.PASSWORD_CHANGE_CYCLE_DAYS === 0 ? '주기 없음' : r.PASSWORD_CHANGE_CYCLE_DAYS },
  { key: 'PASSWORD_CHANGE_REQUIRED_YN', header: '변경 필요', width: 85, render: r => r.PASSWORD_CHANGE_REQUIRED_YN === 'Y' ? '필요' : '-' },
  { key: 'LAST_LOGIN_AT', header: '최종 로그인', width: 190, render: r => date(r.LAST_LOGIN_AT) },
  { key: 'PASSWORD_CHANGED_AT', header: '비밀번호 변경', width: 190, render: r => date(r.PASSWORD_CHANGED_AT) },
];
const rowKey = (row: ManagedUser) => row.USER_ID;
const emptyForm = (): UserSave => ({ LOGIN_ID: '', USER_NAME: '', EMAIL: '', DEPARTMENT_NAME: '', USE_YN: 'Y', SYSTEM_ADMIN_YN: 'N', ROLE_IDS: [], PASSWORD_CHANGE_CYCLE_DAYS: null, INITIAL_PASSWORD: '' });
type Dialog = 'login' | 'create' | 'edit' | 'reset' | 'password' | null;

export default function UserManagePage() {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [condition, setCondition] = useState(initialCondition);
  const [rows, setRows] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<UserRoleOption[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState<UserSave>(emptyForm);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: BaseKitMessageType }>({ text: '로그인 상태를 확인하고 있습니다.', type: 'info' });
  const [dialogError, setDialogError] = useState('');
  const selected = rows.find(r => r.USER_ID === selectedId);
  const canManage = !!session?.AUTHENTICATED && session.SYSTEM_ADMIN && !session.PASSWORD_CHANGE_REQUIRED;
  const notify = (text: string, type: BaseKitMessageType = 'info') => setMessage({ text, type });
  const closeDialog = () => { setDialog(null); setPassword(''); setNextPassword(''); setConfirmPassword(''); setForm(emptyForm()); setDialogError(''); };
  const openDialog = (mode: Dialog) => { closeDialog(); setDialog(mode); };
  const refreshSession = useCallback(async () => {
    const next = await accountApi.session().catch(error => {
      if (error instanceof AccountRequestError && error.status === 401) return accountApi.session();
      throw error;
    });
    setSession(next);
    if (!next.AUTHENTICATED || !next.SYSTEM_ADMIN || next.PASSWORD_CHANGE_REQUIRED) { setRows([]); setRoles([]); setSelectedId(''); }
    return next;
  }, []);
  useEffect(() => {
    let active = true;
    void accountApi.session().then(value => {
      if (!active) return;
      setSession(value);
      if (!value.AUTHENTICATED) setMessage({ text: '로그인 후 사용자관리를 이용해 주세요. 회원가입은 제공하지 않습니다.', type: 'info' });
      else if (value.PASSWORD_CHANGE_REQUIRED) { setDialog('password'); setMessage({ text: '초기·만료 비밀번호를 변경해 주세요.', type: 'warn' }); }
      else if (!value.SYSTEM_ADMIN) setMessage({ text: '사용자관리는 시스템 관리자만 사용할 수 있습니다.', type: 'warn' });
    }).catch(error => { if (active) setMessage({ text: error instanceof Error ? error.message : '서버에 연결하지 못했습니다.', type: 'error' }); });
    return () => { active = false; };
  }, []);
  const load = useCallback(async (search: Condition) => {
    const [data, options] = await Promise.all([userApi.find(search.keyword, search.useYn, search.lockedYn), userApi.roles()]);
    setRows(data); setRoles(options); setSelectedId(current => data.some(r => r.USER_ID === current) ? current : '');
    return data.length;
  }, []);
  useEffect(() => {
    if (!canManage) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void load(initialCondition).then(count => { if (active) setMessage({ text: `총 ${count}건을 조회했습니다.`, type: 'info' }); })
        .catch(error => { if (active) setMessage({ text: error instanceof Error ? error.message : '조회하지 못했습니다.', type: 'error' }); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [canManage, load]);
  const fail = async (error: unknown) => {
    const text = error instanceof Error ? error.message : '처리하지 못했습니다.';
    notify(text, 'error'); setDialogError(text);
    if (error instanceof AccountRequestError && [401, 403].includes(error.status)) {
      setRows([]); setRoles([]); setSelectedId('');
      await refreshSession().catch(() => setSession(null));
    }
  };
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setDialogError('');
    try { await work(); } catch (error) { await fail(error); } finally { setBusy(false); }
  };
  const search = (value: Condition) => void run(async () => {
    if (!canManage) return notify('시스템 관리자 로그인 후 조회해 주세요.', 'warn');
    notify(`총 ${await load(value)}건을 조회했습니다.`);
  });
  const edit = () => {
    if (!selected) return;
    openDialog('edit');
    setForm({ LOGIN_ID: selected.LOGIN_ID, USER_NAME: selected.USER_NAME, EMAIL: selected.EMAIL ?? '', DEPARTMENT_NAME: selected.DEPARTMENT_NAME ?? '', USE_YN: selected.USE_YN, SYSTEM_ADMIN_YN: selected.SYSTEM_ADMIN_YN, ROLE_IDS: selected.ROLE_IDS, PASSWORD_CHANGE_CYCLE_DAYS: selected.PASSWORD_CHANGE_CYCLE_DAYS });
  };
  const submit = () => void run(async () => {
    if (dialog === 'login') {
      await accountApi.login(loginId, password); closeDialog();
      const next = await refreshSession();
      if (next.PASSWORD_CHANGE_REQUIRED) { setDialog('password'); notify('비밀번호 변경 후 다시 로그인해 주세요.', 'warn'); }
      else notify(next.SYSTEM_ADMIN ? '로그인했습니다.' : '로그인했습니다. 사용자관리 권한은 없습니다.', next.SYSTEM_ADMIN ? 'info' : 'warn');
      return;
    }
    if (dialog === 'password' || dialog === 'reset') {
      if (nextPassword.length < 12 || nextPassword.length > 128 || nextPassword !== confirmPassword) throw new Error('비밀번호 12~128자와 확인 값을 일치시켜 주세요.');
      if (dialog === 'password') {
        await accountApi.changePassword(password, nextPassword); closeDialog(); await refreshSession(); notify('비밀번호를 변경했습니다. 다시 로그인해 주세요.'); return;
      }
      if (!selected) throw new Error('사용자를 다시 선택해 주세요.');
      await userApi.resetPassword(selected.USER_ID, nextPassword);
    } else {
      if (!form.LOGIN_ID.trim() || !form.USER_NAME.trim()) throw new Error('로그인 ID와 사용자명을 입력해 주세요.');
      if (dialog === 'create' && ((form.INITIAL_PASSWORD?.length ?? 0) < 12 || form.INITIAL_PASSWORD !== confirmPassword)) throw new Error('초기 비밀번호는 12자 이상이며 확인 값과 일치해야 합니다.');
      await userApi.save(dialog === 'edit' ? selectedId : null, form);
    }
    closeDialog(); const next = await refreshSession();
    if (next.AUTHENTICATED) await load(condition);
    notify('저장했습니다. 초기·초기화 비밀번호는 다음 로그인에서 변경해야 합니다.');
  });
  const accountAction = (action: 'delete' | 'unlock' | 'forceLogout') => {
    if (!selected || !window.confirm(`${selected.LOGIN_ID} 사용자를 ${action === 'delete' ? '삭제' : action === 'unlock' ? '잠금 해제' : '강제 로그아웃'}하시겠습니까?`)) return;
    void run(async () => { await userApi[action](selected.USER_ID); const next = await refreshSession(); if (next.AUTHENTICATED) await load(condition); notify('처리했습니다.'); });
  };
  const disabled = busy || !canManage;
  return <section className="page standard-grid-page">
    <PageHeader breadcrumbs={['시스템관리', '사용자관리']} description="사용자 계정·업무 역할·비밀번호 정책을 관리합니다. 시스템 관리자 여부는 메뉴권한과 별개입니다."
      rightContent={<div className="grid-actions"><span>{session?.AUTHENTICATED ? `${session.USER_NAME} (${session.LOGIN_ID})` : '로그인 필요'}</span>
        {session?.AUTHENTICATED ? <><ActionButton actionCode="UPDATE" label="내 비밀번호 변경" disabled={busy} onClick={() => openDialog('password')} /><ActionButton actionCode="LOGOUT" label="로그아웃" disabled={busy} onClick={() => void run(async () => { await accountApi.logout(); closeDialog(); await refreshSession(); notify('로그아웃했습니다.'); })} /></> : <ActionButton actionCode="LOGIN" label="로그인" onClick={() => openDialog('login')} disabled={busy} />}
      </div>} />
    <SearchPanel fields={fields} rows={1} value={condition} initialValue={initialCondition} onValueChange={setCondition} onSearch={search} onReset={search} />
    <div className="standard-grid-workspace single-grid-workspace">
      <BaseKitDataGrid programKey="USER_MGMT" roleCode="" actionPermission={() => canManage} title="사용자 목록" columns={columns} rows={rows} getRowKey={rowKey}
        currentRowKey={selectedId} onRowClick={r => setSelectedId(r.USER_ID)} selectable={false}
        toolbarActions={[
          { actionCode: 'CREATE', label: '등록', disabled, onClick: () => openDialog('create') },
          { actionCode: 'UPDATE', label: '수정', disabled: disabled || !selected, onClick: edit },
          { actionCode: 'DELETE', label: '삭제', tone: 'danger', disabled: disabled || !selected, onClick: () => accountAction('delete') },
          { actionCode: 'PASSWORD_RESET', label: '비밀번호 초기화', disabled: disabled || !selected, onClick: () => openDialog('reset') },
          { actionCode: 'ACCOUNT_UNLOCK', label: '잠금 해제', disabled: disabled || selected?.LOCKED_YN !== 'Y', onClick: () => accountAction('unlock') },
          { actionCode: 'FORCE_LOGOUT', label: '강제 로그아웃', disabled: disabled || !selected, onClick: () => accountAction('forceLogout') },
        ]} emptyMessage={canManage ? '조회 결과가 없습니다.' : '시스템 관리자 로그인 후 조회할 수 있습니다.'} />
      <div className="multi-grid-message-area" aria-live="polite"><BaseKitMessage type={message.type} message={message.text} /></div>
    </div>
    <FormModal open={dialog !== null} title={dialog === 'login' ? '로그인' : dialog === 'create' ? '사용자 등록' : dialog === 'edit' ? '사용자 수정' : dialog === 'reset' ? `${selected?.LOGIN_ID ?? ''} 비밀번호 초기화` : '내 비밀번호 변경'}
      submitting={busy} onClose={closeDialog} onSubmit={submit} submitLabel={dialog === 'login' ? '로그인' : '저장'}>
      {dialogError && <BaseKitMessage type="error" message={dialogError} />}
      <form className="standard-form-grid" autoComplete="off" onSubmit={event => { event.preventDefault(); submit(); }}>
        {dialog === 'login' ? <>
          <label className="form-full-row"><span>로그인 ID</span><input autoFocus autoComplete="username" maxLength={100} value={loginId} onChange={e => setLoginId(e.target.value)} /></label>
          <label className="form-full-row"><span>비밀번호</span><input type="password" autoComplete="current-password" maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></label>
        </> : dialog === 'create' || dialog === 'edit' ? <>
          <label><span>로그인 ID *</span><input required disabled={dialog === 'edit'} maxLength={100} value={form.LOGIN_ID} onChange={e => setForm({ ...form, LOGIN_ID: e.target.value })} /></label>
          <label><span>사용자명 *</span><input required maxLength={100} value={form.USER_NAME} onChange={e => setForm({ ...form, USER_NAME: e.target.value })} /></label>
          <label><span>이메일</span><input type="email" maxLength={254} value={form.EMAIL} onChange={e => setForm({ ...form, EMAIL: e.target.value })} /></label>
          <label><span>부서</span><input maxLength={100} value={form.DEPARTMENT_NAME} onChange={e => setForm({ ...form, DEPARTMENT_NAME: e.target.value })} /></label>
          <label><span>사용 여부</span><select value={form.USE_YN} onChange={e => setForm({ ...form, USE_YN: e.target.value as 'Y' | 'N' })}><option value="Y">사용</option><option value="N">미사용</option></select></label>
          <label><span>시스템 관리자 (메뉴권한 별도)</span><select value={form.SYSTEM_ADMIN_YN} onChange={e => setForm({ ...form, SYSTEM_ADMIN_YN: e.target.value as 'Y' | 'N' })}><option value="N">아니오</option><option value="Y">예</option></select></label>
          <label className="form-full-row"><span>비밀번호 변경주기 (빈 값: 기본 정책 / 0: 주기 없음)</span><input type="number" min={0} max={3650} step={1} value={form.PASSWORD_CHANGE_CYCLE_DAYS ?? ''} onChange={e => setForm({ ...form, PASSWORD_CHANGE_CYCLE_DAYS: e.target.value === '' ? null : Number(e.target.value) })} /></label>
          <label className="form-full-row"><span>업무 역할 (복수 선택 / 메뉴권한 별도)</span><select multiple size={Math.max(2, Math.min(roles.length, 5))} value={form.ROLE_IDS} onChange={e => setForm({ ...form, ROLE_IDS: Array.from(e.target.selectedOptions, o => o.value) })}>{roles.map(r => <option key={r.ROLE_ID} value={r.ROLE_ID} disabled={!r.ASSIGNABLE && !form.ROLE_IDS.includes(r.ROLE_ID)}>{r.ROLE_NAME}{r.ASSIGNABLE ? '' : ' (미사용/삭제)'}</option>)}</select></label>
          {dialog === 'create' && <><label><span>초기 비밀번호 (12~128자)</span><input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={form.INITIAL_PASSWORD ?? ''} onChange={e => setForm({ ...form, INITIAL_PASSWORD: e.target.value })} /></label><label><span>초기 비밀번호 확인</span><input type="password" autoComplete="new-password" maxLength={128} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></label><p className="form-full-row">초기 비밀번호를 안전하게 전달해 주세요. 첫 로그인에서는 변경해야 합니다.</p></>}
        </> : <>
          {dialog === 'password' && <label className="form-full-row"><span>현재 비밀번호</span><input type="password" autoComplete="current-password" maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></label>}
          <label><span>{dialog === 'reset' ? '임시' : '새'} 비밀번호 (12~128자)</span><input type="password" autoComplete="new-password" maxLength={128} value={nextPassword} onChange={e => setNextPassword(e.target.value)} /></label>
          <label><span>비밀번호 확인</span><input type="password" autoComplete="new-password" maxLength={128} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></label>
          <p className="form-full-row">저장 후 기존 세션이 만료됩니다. 비밀번호 초기화와 잠금 해제는 별도 조치입니다.</p>
        </>}
        <button type="submit" hidden disabled={busy}>확인</button>
      </form>
    </FormModal>
  </section>;
}
