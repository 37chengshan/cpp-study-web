import { memo, useMemo, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  language?: 'cpp' | 'sql' | 'text';
  title?: string;
  pptRef?: string;
}

const CPP_KEYWORDS = new Set([
  'class', 'struct', 'public', 'private', 'protected', 'virtual', 'override',
  'const', 'static', 'extern', 'inline', 'friend', 'template', 'typename',
  'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'default', 'break',
  'continue', 'new', 'delete', 'nullptr', 'NULL', 'true', 'false', 'this',
  'using', 'namespace', 'typedef', 'operator', 'sizeof',
]);

const CPP_TYPES = new Set([
  'int', 'double', 'float', 'char', 'bool', 'void', 'long', 'unsigned',
  'string', 'size_t', 'ostream', 'istream', 'ifstream', 'ofstream', 'fstream',
  'mutex', 'lock_guard', 'unique_lock', 'condition_variable', 'thread',
  'vector', 'queue', 'function', 'SOCKET', 'sockaddr_in', 'sockaddr',
  'HWND', 'UINT', 'WPARAM', 'LPARAM', 'DWORD', 'POINT', 'MSG',
]);

const SQL_KEYWORDS = new Set([
  'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'LIKE', 'AS',
  'ORDER', 'BY', 'ASC', 'DESC', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'ALTER', 'DROP', 'TABLE', 'DATABASE', 'INDEX', 'TOP',
]);

const TOKEN_RE =
  /(\/\/.*$|--.*$|\b#\w+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?[fF]?\b|\b[A-Za-z_]\w*\b)/gm;

const MAX_HIGHLIGHT_CACHE = 180;
const highlightCache = new Map<string, ReactNode[][]>();

function renderHighlightedLine(line: string, language: 'cpp' | 'sql' | 'text', lineIdx: number): ReactNode[] {
  if (language === 'text' || line.length === 0) {
    return [line];
  }

  const out: ReactNode[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      out.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = '';

    if (token.startsWith('//') || (language === 'sql' && token.startsWith('--'))) {
      cls = 'tok-cmt';
    } else if (token.startsWith('#')) {
      cls = 'tok-pre';
    } else if (token.startsWith('"') || token.startsWith("'")) {
      cls = 'tok-str';
    } else if (/^(0x|\d)/.test(token)) {
      cls = 'tok-num';
    } else if (language === 'cpp') {
      if (CPP_KEYWORDS.has(token)) cls = 'tok-kw';
      else if (CPP_TYPES.has(token)) cls = 'tok-type';
    } else if (language === 'sql') {
      if (SQL_KEYWORDS.has(token.toUpperCase())) cls = 'tok-kw';
    }

    out.push(
      cls ? (
        <span key={`${lineIdx}-${match.index}`} className={cls}>
          {token}
        </span>
      ) : (
        token
      ),
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    out.push(line.slice(lastIndex));
  }

  return out;
}

function getHighlightedLines(code: string, language: 'cpp' | 'sql' | 'text'): ReactNode[][] {
  const key = `${language}\0${code}`;
  const cached = highlightCache.get(key);
  if (cached) {
    highlightCache.delete(key);
    highlightCache.set(key, cached);
    return cached;
  }

  const lines = code.split('\n');
  const rendered = lines.map((line, idx) => renderHighlightedLine(line, language, idx));
  if (highlightCache.size >= MAX_HIGHLIGHT_CACHE) {
    const oldest = highlightCache.keys().next().value;
    if (oldest !== undefined) highlightCache.delete(oldest);
  }
  highlightCache.set(key, rendered);
  return rendered;
}

export const CodeBlock = memo(function CodeBlock({
  code,
  language = 'cpp',
  title,
  pptRef,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const highlightedLines = useMemo(() => getHighlightedLines(code, language), [code, language]);
  const showLineNums = highlightedLines.length >= 3 && language !== 'text';

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={`code-card${showLineNums ? ' has-line-nums' : ''}`}>
      <div className="code-card-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="code-card-title">{title ?? language.toUpperCase()}</span>
          {pptRef && <span className="tag-pill">{pptRef}</span>}
        </div>
        <button
          type="button"
          className={`code-copy-btn${copied ? ' is-copied' : ''}`}
          onClick={handleCopy}
          aria-label="复制代码"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <div className="code-scroll">
        {showLineNums && (
          <div className="code-line-nums" aria-hidden="true">
            {highlightedLines.map((_, i) => i + 1).join('\n')}
          </div>
        )}
        <pre>
          <code>
            {highlightedLines.map((tokens, i) => (
              <span key={i} className="code-line" data-line={showLineNums ? i + 1 : undefined}>
                {tokens}
                {i < highlightedLines.length - 1 ? '\n' : ''}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
});
