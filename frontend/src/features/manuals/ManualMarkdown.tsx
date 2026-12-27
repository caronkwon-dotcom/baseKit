import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState } from 'react';
import documents, { type BaseKitDocument } from 'virtual:basekit-documents';

export default function ManualMarkdown({ content }: { content: string }) {
  const [linkedDocument, setLinkedDocument] = useState<BaseKitDocument>();
  return <article className="markdown-document">{linkedDocument && <button type="button" onClick={() => setLinkedDocument(undefined)}>매뉴얼 본문으로 돌아가기</button>}<ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
    img: ({ alt }) => <span>[이미지: {alt ?? ''} — 이미지 업로드는 후속 지원]</span>,
    a: ({ href = '', children }) => {
      let target: BaseKitDocument | undefined;
      if (/\.md(?:#.*)?$/.test(href) && !/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith('//')) {
        const path = new URL(href, `https://basekit.local/${linkedDocument?.path ?? 'docs/manual.md'}`).pathname.slice(1);
        target = documents.find(document => document.path === path);
      }
      return target ? <a href={`#${target.path}`} onClick={event => { event.preventDefault(); setLinkedDocument(target); }}>{children}</a> : <a href={href} target="_blank" rel="noreferrer">{children}</a>;
    },
  }}>{linkedDocument?.content ?? content}</ReactMarkdown></article>;
}
