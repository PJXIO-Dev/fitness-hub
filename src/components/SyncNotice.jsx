import React from 'react';
import { CircleAlert, CircleCheck, LoaderCircle, X } from 'lucide-react';
import { syncNotice } from '../lib/syncNotice.js';
import './sync-notice.css';

const icons = { ok: CircleCheck, idle: LoaderCircle, late: CircleAlert, failed: CircleAlert };

/** What the iPhone shortcut just updated, item by item. */
export default function SyncNotice({ sync, health, today, onClose }) {
  const notice = syncNotice(sync, health, today);
  if (!notice) return null;
  const { tone, title, items } = notice;
  const Icon = icons[tone];
  return (
    <section className={'sync-notice is-' + tone} aria-label="iPhone sync">
      <Icon size={20} aria-hidden="true" />
      <div role="status">
        <b>{title}</b>
        <ul>
          {items.map(item => (
            <li key={item.name} className={'is-' + item.tone}><i aria-hidden="true" /><p><span>{item.name}</span> {item.text}</p></li>
          ))}
        </ul>
      </div>
      <button type="button" onClick={onClose} aria-label="Dismiss"><X size={17} /></button>
    </section>
  );
}
