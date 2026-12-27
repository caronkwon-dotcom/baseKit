import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionButton, BaseKitMessage, PageHeader, SearchPanel, type DataTableColumn, type SearchFieldConfig } from '../../components/common';
import BaseKitDataGrid from '../../components/grid/BaseKitDataGrid';
import { hasAction, metadataRepository } from '../../repositories/metadataRepository';
import { defaultManual } from './defaultManuals';
import { downloadManual, manualApi } from './manualApi';
import ManualMarkdown from './ManualMarkdown';
import type { ManualDocument, ManualEntry, ManualKind } from './manual.types';
import './manuals.css';

interface Condition { keyword: string; kind: string; registered: string }
interface Row { PROGRAM_KEY: string; PROGRAM_NAME: string; KIND: ManualKind; TITLE: string; SOURCE: string; MODIFIED_AT: string }
const initialCondition: Condition = { keyword: '', kind: '', registered: '' };
const fields: SearchFieldConfig<Condition>[] = [
  { key: 'keyword', label: '프로그램', placeholder: '프로그램명 / Key' },
  { key: 'kind', label: '문서 종류', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'USER', label: '사용자 매뉴얼' }, { value: 'DEVELOPER', label: '개발 가이드' }] },
  { key: 'registered', label: '등록 여부', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'Y', label: '등록' }, { value: 'N', label: '미등록' }] },
];
const columns: DataTableColumn<Row>[] = [
  { key: 'PROGRAM_NAME', header: '프로그램', minWidth: 140, flex: 1, render: row => row.PROGRAM_NAME },
  { key: 'KIND', header: '문서 종류', width: 120, render: row => row.KIND === 'USER' ? '사용자 매뉴얼' : '개발 가이드' },
  { key: 'SOURCE', header: '등록 상태', width: 90, render: row => row.SOURCE },
  { key: 'TITLE', header: '문서 제목', minWidth: 160, flex: 1, render: row => row.TITLE },
];

export default function ManualManagePage() {
  const [condition, setCondition] = useState(initialCondition);
  const [searched, setSearched] = useState(initialCondition);
  const [entries, setEntries] = useState<ManualEntry[]>([]);
  const [document, setDocument] = useState<ManualDocument>();
  const [original, setOriginal] = useState('');
  const [message, setMessage] = useState('프로그램을 선택해 문서를 열거나 새로 작성하세요.');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  const sequence = useRef(0);
  const importing = useRef<HTMLInputElement>(null);
  const dirty = Boolean(document && JSON.stringify(document) !== original);
  const canEdit = hasAction('ADMIN', 'MANUAL_MGMT', 'MANUAL_EDIT');
  const notify = (text: string, failure = false) => { setMessage(text); setError(failure); };
  const rows = useMemo(() => metadataRepository.getPrograms().flatMap(program => (['USER', 'DEVELOPER'] as const).map(kind => {
    const override = entries.find(entry => entry.PROGRAM_KEY === program.programKey && entry.KIND === kind);
    const fallback = defaultManual(program.programKey, kind);
    return { PROGRAM_KEY: program.programKey, PROGRAM_NAME: program.programName, KIND: kind, TITLE: override?.TITLE ?? fallback?.TITLE ?? '', SOURCE: override ? '서버 수정본' : fallback ? '기본 문서' : '미등록', MODIFIED_AT: override?.MODIFIED_AT ?? '' };
  })).filter(row => (!searched.keyword || `${row.PROGRAM_KEY} ${row.PROGRAM_NAME}`.toLowerCase().includes(searched.keyword.trim().toLowerCase())) && (!searched.kind || row.KIND === searched.kind) && (!searched.registered || (row.SOURCE !== '미등록') === (searched.registered === 'Y'))), [entries, searched]);

  const load = async (program: string, kind: ManualKind) => {
    if (busy || (dirty && !window.confirm('미저장 변경사항을 버리고 문서를 이동하시겠습니까?'))) return;
    const revision = ++sequence.current;
    setBusy(true);
    try {
      const value = await manualApi.read(program, kind) ?? { PROGRAM_KEY: program, KIND: kind, TITLE: '', CONTENT: '', VERSION: '', MODIFIED_AT: '', SOURCE: 'NEW' as const };
      if (revision !== sequence.current) return;
      setDocument(value); setOriginal(JSON.stringify(value)); setServerReady(true); notify(value.SOURCE === 'NEW' ? '미등록 문서입니다. 제목과 본문을 입력한 후 저장하세요.' : '문서를 불러왔습니다.');
    } catch (cause) {
      if (revision === sequence.current) {
        const value = defaultManual(program, kind) ?? { PROGRAM_KEY: program, KIND: kind, TITLE: '', CONTENT: '', VERSION: '', MODIFIED_AT: '', SOURCE: 'NEW' as const };
        setDocument(value); setOriginal(JSON.stringify(value)); setServerReady(false);
        notify(`${cause instanceof Error ? cause.message : '조회 실패'} 서버 최신본은 확인되지 않았습니다. 파일 편집·내려받기는 가능하며 서버 저장은 연결 후 문서를 다시 열어야 합니다.`, true);
      }
    }
    finally { if (revision === sequence.current) setBusy(false); }
  };
  useEffect(() => {
    let active = true;
    void manualApi.list().then(value => { if (active) setEntries(value); }).catch(cause => { if (active) { setMessage(cause instanceof Error ? cause.message : '서버 연결 실패'); setError(true); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const raw = sessionStorage.getItem('basekit.manual-target');
    if (!raw) return;
    try {
      const target = JSON.parse(raw);
      if (!metadataRepository.getPrograms().some(program => program.programKey === target.PROGRAM_KEY) || !['USER', 'DEVELOPER'].includes(target.KIND)) return;
      const timer = window.setTimeout(() => { sessionStorage.removeItem('basekit.manual-target'); void load(target.PROGRAM_KEY, target.KIND); }, 0);
      return () => window.clearTimeout(timer);
    } catch { /* Ignore malformed transient navigation state. */ }
    // Initial deep link is consumed once, independently of subsequent editor state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => { if (dirty || busy) { event.preventDefault(); event.returnValue = ''; } };
    const navigate = (event: Event) => { if (busy || (dirty && !window.confirm('미저장 매뉴얼 변경사항을 버리고 이동하시겠습니까?'))) event.preventDefault(); };
    window.addEventListener('beforeunload', before); window.addEventListener('basekit:before-program-change', navigate);
    return () => { window.removeEventListener('beforeunload', before); window.removeEventListener('basekit:before-program-change', navigate); };
  }, [dirty, busy]);
  const save = async () => {
    if (!document || busy || !canEdit || !serverReady) return;
    if (!document.TITLE.trim() || !document.CONTENT.trim() || document.TITLE.length > 200 || new TextEncoder().encode(document.CONTENT).length > 1_048_576) { notify('제목(200자 이하)과 본문(UTF-8 1MB 이하)을 확인하세요.', true); return; }
    setBusy(true);
    try {
      const value = await manualApi.save(document);
      setDocument(value); setOriginal(JSON.stringify(value));
      setEntries(current => [...current.filter(entry => entry.PROGRAM_KEY !== value.PROGRAM_KEY || entry.KIND !== value.KIND), value]);
      notify('MD 파일을 서버에 저장했습니다. 이전 버전은 history 폴더에 보존됩니다.');
    } catch (cause) { notify(cause instanceof Error ? cause.message : '저장 실패', true); }
    finally { setBusy(false); }
  };
  const search = (next: Condition) => {
    setSearched(next);
    void manualApi.list().then(setEntries).catch(cause => notify(cause instanceof Error ? cause.message : '목록을 새로 조회하지 못했습니다.', true));
  };
  return <section className="page standard-grid-page manual-manage-page">
    <PageHeader breadcrumbs={['시스템관리', '매뉴얼관리']} description="Program별 사용자 매뉴얼과 개발 가이드를 MD 파일로 관리합니다. 저장 시 서버 수정본이 즉시 적용됩니다." />
    <SearchPanel fields={fields} rows={1} value={condition} initialValue={initialCondition} onValueChange={setCondition} onSearch={search} onReset={search} />
    <div className="standard-grid-workspace manual-manager-workspace">
    <div className="manual-manager-layout">
      <BaseKitDataGrid programKey="MANUAL_MGMT" roleCode="ADMIN" title="프로그램 매뉴얼" columns={columns} rows={rows} getRowKey={row => `${row.PROGRAM_KEY}:${row.KIND}`} toolbarActions={[]} onRowClick={row => { void load(row.PROGRAM_KEY, row.KIND); }} />
      <section className="program-data-grid manual-editor-panel" aria-label="매뉴얼 편집">
        <div className="grid-toolbar manual-editor-toolbar">
          <div className="grid-heading-group"><h2 title={document ? `${document.PROGRAM_KEY} · ${document.KIND === 'USER' ? '사용자 매뉴얼' : '개발 가이드'}` : '문서 선택'}>{document ? `${document.PROGRAM_KEY} · ${document.KIND === 'USER' ? '사용자 매뉴얼' : '개발 가이드'}${dirty ? ' · 수정 중' : ''}` : '매뉴얼 편집'}</h2></div>
          <div className="grid-actions" aria-label="매뉴얼 편집 기능">
            <ActionButton actionCode="MANUAL_EDIT" label="새 문서" disabled={!document || busy || !canEdit} onClick={() => { if (document && (!dirty || window.confirm('현재 편집 내용을 비우시겠습니까?'))) setDocument({ ...document, TITLE: '', CONTENT: '' }); }} />
            <ActionButton actionCode="MANUAL_EDIT" label="MD 가져오기" disabled={!document || busy || !canEdit} onClick={() => importing.current?.click()} />
            <ActionButton actionCode="MANUAL_VIEW" label="MD 내려받기" disabled={!document || busy} onClick={() => { if (document) downloadManual(document); }} />
            <ActionButton actionCode="REVERT_CHANGES" label="변경취소" disabled={!dirty || busy} onClick={() => { if (window.confirm('편집 내용을 되돌리시겠습니까?')) setDocument(JSON.parse(original)); }} />
            <ActionButton actionCode="SAVE" label="저장" tone="primary" disabled={!document || busy || !dirty || !canEdit || !serverReady} onClick={() => { void save(); }} />
          </div>
        </div>
        <input ref={importing} type="file" accept=".md,text/markdown" hidden onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = '';
          if (!file || !document || busy || !canEdit) return;
          if (!file.name.toLowerCase().endsWith('.md') || file.size > 1_048_576) { notify('1MB 이하의 MD 파일을 선택하세요.', true); return; }
          const currentProgram = document.PROGRAM_KEY, currentKind = document.KIND;
          try { const content = await file.text(); setDocument(current => current?.PROGRAM_KEY === currentProgram && current.KIND === currentKind ? { ...current, CONTENT: content, TITLE: content.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? file.name.replace(/\.md$/i, '') } : current); }
          catch { notify('MD 파일을 읽지 못했습니다.', true); }
        }} />
        {document && <><label className="manual-title-field">제목 <input aria-label="매뉴얼 제목" maxLength={200} value={document.TITLE} disabled={busy || !canEdit} onChange={event => setDocument({ ...document, TITLE: event.target.value })} /></label>
          <div className="manual-edit-split"><label>MD 원문<textarea aria-label="매뉴얼 MD 원문" value={document.CONTENT} disabled={busy || !canEdit} onChange={event => setDocument({ ...document, CONTENT: event.target.value })} /></label><section aria-label="매뉴얼 미리보기"><ManualMarkdown content={document.CONTENT} /></section></div></>}
      </section>
    </div>
    <div className="multi-grid-message-area" aria-live="polite"><BaseKitMessage type={error ? 'error' : 'info'} message={message} /></div>
    </div>
  </section>;
}
