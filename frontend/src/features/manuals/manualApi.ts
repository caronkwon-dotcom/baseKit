import { defaultManual } from './defaultManuals';
import type { ManualDocument, ManualEntry, ManualKind } from './manual.types';

export class ManualApiError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/core/manuals${path}`, { ...init, credentials: 'same-origin' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.SUCCESS !== true) throw new ManualApiError(response.status, payload.MESSAGE ?? '매뉴얼 서버에 연결하지 못했습니다.');
  return payload.DATA as T;
}
export const manualApi = {
  list: () => request<ManualEntry[]>(''),
  async read(program: string, kind: ManualKind): Promise<ManualDocument | undefined> {
    try { return await request<ManualDocument>(`/${encodeURIComponent(program)}/${kind}`); }
    catch (error) {
      if (error instanceof ManualApiError && error.status === 404) return defaultManual(program, kind);
      throw error;
    }
  },
  save: (document: ManualDocument) => request<ManualDocument>(`/${encodeURIComponent(document.PROGRAM_KEY)}/${document.KIND}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ TITLE: document.TITLE, CONTENT: document.CONTENT, EXPECTED_VERSION: document.VERSION }),
  }),
};
export function downloadManual(document: ManualDocument) {
  const url = URL.createObjectURL(new Blob([document.CONTENT], { type: 'text/markdown;charset=utf-8' }));
  const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = `${document.PROGRAM_KEY}__${document.KIND}.md`; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
