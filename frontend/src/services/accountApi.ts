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
async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { MESSAGE?: string; FIELD_ERRORS?: { FIELD_NAME: string; MESSAGE: string }[] };
    throw new AccountRequestError(body.FIELD_ERRORS?.map(f => `${f.FIELD_NAME}: ${f.MESSAGE}`).join(', ') || body.MESSAGE || '요청을 처리하지 못했습니다.', response.status);
  }
  if (response.status === 204) return undefined as T;
  return ((await response.json()) as { DATA: T }).DATA;
}
export async function accountRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method && !['GET', 'HEAD'].includes(init.method.toUpperCase())) {
    // Token is session-bound. Refetch after login/logout/password changes rather than retaining stale tokens.
    const session = await accountApi.session();
    headers.set(session.CSRF_HEADER, session.CSRF_TOKEN);
  }
  return readResponse<T>(await fetch(path, { ...init, headers, credentials: 'same-origin', cache: 'no-store' }));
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
