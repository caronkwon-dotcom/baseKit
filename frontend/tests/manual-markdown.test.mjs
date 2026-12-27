import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

test('manual rendering supports Markdown while rejecting executable HTML and remote images', () => {
  const source = ts.transpileModule(readFileSync(new URL('../src/features/manuals/ManualMarkdown.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, URL, require: id => {
    if (id === 'react') return React;
    if (id === 'react/jsx-runtime') return jsxRuntime;
    if (id === 'react-markdown') return { __esModule: true, default: ReactMarkdown };
    if (id === 'remark-gfm') return { __esModule: true, default: remarkGfm };
    if (id === 'virtual:basekit-documents') return { __esModule: true, default: [] };
    throw new Error(`Unexpected import ${id}`);
  } });
  const html = renderToStaticMarkup(React.createElement(exports.default, { content: '# Manual\n\n**bold**\n\n<script>alert(1)</script>\n\n![example](https://example.invalid/tracker.png)\n\n[bad](javascript:alert(1))' }));
  assert.match(html, /<h1>Manual<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.doesNotMatch(html, /<script|<img|javascript:|tracker\.png/);
});
