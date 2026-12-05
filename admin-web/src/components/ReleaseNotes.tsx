import React from 'react';

/**
 * Minimal, safe renderer for GitHub release notes (no HTML injection —
 * everything is rendered as text). Supports what release notes need:
 *   ## / ### headings · "-" / "*" bullet lists · **bold** · paragraphs
 */
function inline(text: string, key: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong> : <React.Fragment key={`${key}-${i}`}>{p}</React.Fragment>
  );
}

export function ReleaseNotes({ notes }: { notes: string }) {
  const lines = notes.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];

  const flushList = () => {
    if (!list.length) return;
    const items = list;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="notes-list">
        {items.map((t, i) => (
          <li key={i}>{inline(t, `li-${blocks.length}-${i}`)}</li>
        ))}
      </ul>
    );
    list = [];
  };
  const flushPara = () => {
    if (!para.length) return;
    blocks.push(
      <p key={`p-${blocks.length}`} className="notes-p">
        {inline(para.join(' '), `p-${blocks.length}`)}
      </p>
    );
    para = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    if (!line) {
      flushList();
      flushPara();
    } else if (heading) {
      flushList();
      flushPara();
      blocks.push(
        <h3 key={`h-${blocks.length}`} className="notes-h">
          {inline(heading[1], `h-${blocks.length}`)}
        </h3>
      );
    } else if (bullet) {
      flushPara();
      list.push(bullet[1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushList();
  flushPara();

  if (!blocks.length) return <p className="notes-p muted">لا توجد ملاحظات لهذا الإصدار.</p>;
  return <div className="notes">{blocks}</div>;
}
