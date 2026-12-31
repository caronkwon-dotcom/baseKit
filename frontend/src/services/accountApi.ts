export interface AccountSession {
  AUTHENTICATED: boolean;
  USER_ID: string | null;
  LOGIN_ID: string | null;
  USER_NAME: string | null;
  SYSTEM_ADMIN: boolean;
  PASSWORD_CHANGE_REQUIRED: boolean;
  CSRF_HEADER: string;
  CSRF_TOKEN: string;
}
export interface ManagedUser {
  USER_ID: string; LOGIN_ID: string; USER_NAME: string;
  EMAIL: string | null; DEPARTMENT_NAME: string | null;
  USE_YN: 'Y' | 'N'; SYSTEM_ADMIN_YN: 'Y' | 'N'; ROLE_IDS: string[];
  PASSWORD_CHANGE_CYCLE_DAYS: number | null;
  PASSWORD_CHANGE_REQUIRED_YN: 'Y' | 'N'; PASSWORD_CHANGED_AT: string;
  LOGIN_FAIL_COUNT: number; LOCKED_YN: 'Y' | 'N'; LOCKED_AT: string | null;
  LAST_LOGIN_AT: string | null; REG_DT: string; REG_BY: string; MOD_DT: string; MOD_BY: string;
}
export interface UserSave {
  LOGIN_ID: string; USER_NAME: string; EMAIL: string; DEPARTMENT_NAME: string;
  USE_YN: 'Y' | 'N'; SYSTEM_ADMIN_YN: 'Y' | 'N'; ROLE_IDS: string[];
  PASSWORD_CHANGE_CYCLE_DAYS: number | null; INITIAL_PASSWORD?: string;
}
export interface UserRoleOption { ROLE_ID: string; ROLE_NAME: string; ASSIGNABLE: boolean }
export class AccountRequestError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
async function readResponse<T>(response: Response, path: string): Promise<T> {
  const authentication = path.startsWith('/api/auth/');
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { MESSAGE?: string; FIELD_ERRORS?: { FIELD_NAME: string; MESSAGE: string }[] };
    if (response.status === 401 && !authentication && typeof window !== 'undefined')
      window.dispatchEvent(new Event('basekit:account-session-invalidated'));
    const fallback = [502, 503, 504].includes(response.status) ? '백엔드 서버에 연결하지 못했습니다. 현재 프런트의 백엔드 포트(8080/8081)와 서버 실행 상태를 확인해 주세요.'
      : authentication && response.status === 404 ? '인증 API를 찾지 못했습니다. 최신 백엔드 실행 여부와 /api/auth 프록시 설정을 확인해 주세요.'
        : `요청을 처리하지 못했습니다. (HTTP ${response.status})`;
    throw new AccountRequestError(body.FIELD_ERRORS?.map(f => `${f.FIELD_NAME}: ${f.MESSAGE}`).join(', ') || body.MESSAGE || fallback, response.status);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null) as { SUCCESS?: boolean; DATA?: T } | null;
  if (!body || body.SUCCESS !== true || !Object.hasOwn(body, 'DATA'))
    throw new AccountRequestError(authentication ? '인증 서버 대신 잘못된 응답을 받았습니다. /api/auth 프록시 설정과 백엔드 포트를 확인하고 프런트 서버를 재시작해 주세요.' : '서버 응답 형식이 올바르지 않습니다.', 502);
  return body.DATA as T;
}
export async function accountRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method && !['GET', 'HEAD'].includes(init.method.toUpperCase())) {
    // Token is session-bound. Refetch after login/logout/password changes rather than retaining stale tokens.
    const session = await accountApi.session();
    headers.set(session.CSRF_HEADER, session.CSRF_TOKEN);
  }
  let response: Response;
  try { response = await fetch(path, { ...init, headers, credentials: 'same-origin', cache: 'no-store' }); }
  catch { throw new AccountRequestError('서버에 연결하지 못했습니다. 네트워크와 프런트·백엔드 실행 상태를 확인해 주세요.', 0); }
  return readResponse<T>(response, path);
}
const json = (method: string, value?: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: value === undefined ? undefined : JSON.stringify(value) });
export const accountApi = {
  session: () => accountRequest<AccountSession>('/api/auth/session'),
  login: (loginId: string, password: string) => accountRequest<void>('/api/auth/login', {
    method: 'POST', body: new URLSearchParams({ LOGIN_ID: loginId, PASSWORD: password }),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }),
  logout: () => accountRequest<void>('/api/auth/logout', { method: 'POST' }),
  changePassword: (current: string, next: string) => accountRequest<string>('/api/auth/password', json('POST', { CURRENT_PASSWORD: current, NEW_PASSWORD: next })),
};
const base = '/api/core/users';
const userPath = (id: string) => `${base}/${encodeURIComponent(id)}`;
export const userApi = {
  find: (keyword: string, useYn: string, lockedYn: string) => accountRequest<ManagedUser[]>(`${base}?${new URLSearchParams({ KEYWORD: keyword, USE_YN: useYn, LOCKED_YN: lockedYn })}`),
  roles: () => accountRequest<UserRoleOption[]>(`${base}/role-options`),
  save: (id: string | null, value: UserSave) => accountRequest<ManagedUser>(id ? userPath(id) : base, json(id ? 'PUT' : 'POST', value)),
  delete: (id: string) => accountRequest<void>(userPath(id), { method: 'DELETE' }),
  resetPassword: (id: string, password: string) => accountRequest<void>(`${userPath(id)}/password-reset`, json('POST', { TEMPORARY_PASSWORD: password })),
  unlock: (id: string) => accountRequest<void>(`${userPath(id)}/unlock`, { method: 'POST' }),
  forceLogout: (id: string) => accountRequest<void>(`${userPath(id)}/force-logout`, { method: 'POST' }),
};
