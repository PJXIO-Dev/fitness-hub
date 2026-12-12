import React from 'react';
import { fmtDay } from '../lib/fitness.js';

function capitalize(line) {
  return line.charAt(0).toUpperCase() + line.slice(1);
}

// Keep free-form text, while lifting topic labels and follow-up actions into headings.
function topic(line) {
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
  for (const sentence of text.trim().split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)) {
    const [heading, body] = topic(sentence);
    const line = body.replace(/\b\d{4}-\d{2}-\d{2}\b/g, iso =>
      fmtDay(iso, { month: 'short', day: 'numeric', year: 'numeric' }));
    if (heading || !sections.at(-1)?.heading) sections.push({ heading, lines: [line] });
    else sections.at(-1).lines.push(line);
  }
  return (
    <div className="note-sections">
      {sections.map(({ heading, lines }, i) => (
        <div key={i}>
          {heading && <h3>{heading}</h3>}
          <p>{lines.join(' ')}</p>
        </div>
      ))}
    </div>
  );
}
