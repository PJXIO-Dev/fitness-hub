import React from 'react';
import { fmtDay } from '../lib/fitness.js';

function capitalize(line) {
  return line.charAt(0).toUpperCase() + line.slice(1);
}

// The agent writes Markdown. Bold lines become headings; other marks and link addresses are dropped.
const plain = text => text.replace(/\*\*|__/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

// Keep free-form text, while lifting topic labels and follow-up actions into headings.
function topic(line) {
  const bold = /^\*\*([^*]+)\*\*$/.exec(line);
  if (bold) return [bold[1].replace(/:$/, ''), ''];
  const match = /^([^:]{1,65}):\s+(.+)$/.exec(line);
  if (match) {
    const heading = match[1]
      .replace(/^Key training focus now is /i, '')
      .replace(/ (is the key training focus|are set|is strong)$/i, '');
    return [capitalize(heading), capitalize(match[2])];
  }
  if (/^(You're|You’re) on a .*streak/i.test(line)) return ['Consistency', line];
  if (/^In training, /i.test(line)) return ['Training focus', capitalize(line.slice(13))];
  if (/^Give both /i.test(line)) return ['Next step', line];
  return [null, line];
}

export default function Note({ text }) {
  const sections = [];
  for (const block of text.trim().split(/\n+/)) {
    let same = false; // still in the same paragraph of the text
    // "1. Sleep" is one point, not two sentences.
    for (const sentence of block.split(/(?<=[^\d][.!?])\s+(?=[A-Z])/)) {
      const [heading, body] = topic(sentence.trim().replace(/^\*\*([^*]+:)\*\*/, '$1')); // "**Verdict:** Good" is a heading too
      const line = plain(body).replace(/\b\d{4}-\d{2}-\d{2}\b/g, iso =>
        fmtDay(iso, { month: 'short', day: 'numeric', year: 'numeric' }));
      const last = sections.at(-1);
      if (heading || !last?.heading) sections.push({ heading: heading && plain(heading), lines: [line] });
      else if (same) last.lines.push(last.lines.pop() + ' ' + line);
      else last.lines.push(line);
      same = true;
    }
  }
  return (
    <div className="note-sections">
      {sections.map(({ heading, lines }, i) => (
        <div key={i}>
          {heading && <h3>{heading}</h3>}
          {lines.filter(Boolean).map((line, n) => <p key={n}>{line}</p>)}
        </div>
      ))}
    </div>
  );
}
