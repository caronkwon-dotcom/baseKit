import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hasAction } from '../../repositories/metadataRepository';
import { manualApi, downloadManual } from './manualApi';
import ManualMarkdown from './ManualMarkdown';
import type { ManualDocument, ManualKind } from './manual.types';
import './manuals.css';
import { ManualContext } from './manualContext';
import { defaultManual } from './defaultManuals';

export function ManualProvider({ programKey, children }: { programKey: string; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  const [kind, setKind] = useState<ManualKind>('USER');
  const [document, setDocument] = useState<ManualDocument>();
  const [status, setStatus] = useState('');
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const allowed = hasAction('ADMIN', programKey, 'MANUAL_VIEW') || hasAction('ADMIN', 'MANUAL_MGMT', 'MANUAL_EDIT');
  useEffect(() => {
    if (!opened || !allowed) return;
    let active = true;
    void manualApi.read(programKey, kind).then(value => { if (active) { setDocument(value); setStatus(value ? '' : '등록된 매뉴얼이 없습니다.'); } }).catch(error => { if (active) { const fallback = defaultManual(programKey, kind); setDocument(fallback); setStatus(`${error instanceof Error ? error.message : '매뉴얼을 불러오지 못했습니다.'}${fallback ? ' 배포 기본 문서를 표시합니다. 서버 최신 수정본은 확인하지 못했습니다.' : ''}`); } });
    return () => { active = false; };
  }, [opened, allowed, programKey, kind]);
  useEffect(() => {
    if (!opened) return;
    previousFocus.current = window.document.activeElement as HTMLElement;
    closeButton.current?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpened(false); };
    window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('keydown', escape); previousFocus.current?.focus(); };
  }, [opened]);
  const open = () => {
    setKind(programKey === 'DEV_LAYOUT_READ' || programKey === 'DEV_LAYOUT_EDIT' ? 'DEVELOPER' : 'USER');
    setDocument(undefined); setStatus(allowed ? '불러오는 중…' : '매뉴얼 열람 권한이 없습니다.'); setOpened(true);
  };
  return <ManualContext.Provider value={{ programKey, open }}>{children}{opened && <div className="modal-backdrop manual-backdrop">
    <section className="manual-dialog" role="dialog" aria-modal="true" aria-label="프로그램 매뉴얼" onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), select, a[href], input, textarea');
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && window.document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && window.document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      <header><strong>{document?.TITLE ?? '프로그램 매뉴얼'}</strong><button ref={closeButton} type="button" onClick={() => setOpened(false)}>닫기</button></header>
      <div className="manual-tools"><label>문서 종류 <select value={kind} onChange={event => { setDocument(undefined); setStatus('불러오는 중…'); setKind(event.target.value as ManualKind); }}><option value="USER">사용자 매뉴얼</option><option value="DEVELOPER">개발 가이드</option></select></label>
        <span>{document?.SOURCE === 'DEFAULT' ? '배포 기본 문서' : document?.SOURCE === 'OVERRIDE' ? `서버 수정본 · ${document.MODIFIED_AT}` : ''}</span>
        {document && <button type="button" onClick={() => downloadManual(document)}>MD 내려받기</button>}
        {hasAction('ADMIN', 'MANUAL_MGMT', 'MANUAL_EDIT') && <button type="button" onClick={() => { sessionStorage.setItem('basekit.manual-target', JSON.stringify({ PROGRAM_KEY: programKey, KIND: kind })); setOpened(false); window.dispatchEvent(new CustomEvent('basekit:open-program', { detail: { PROGRAM_KEY: 'MANUAL_MGMT' } })); }}>매뉴얼 관리</button>}
      </div>
      <div className="manual-body">{status && <p role="status">{status}</p>}{document && <ManualMarkdown content={document.CONTENT} />}</div>
    </section>
  </div>}</ManualContext.Provider>;
}
