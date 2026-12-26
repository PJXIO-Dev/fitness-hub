import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { answer, pending, subscribe } from '../lib/confirm.js';
import './confirm-dialog.css';

function Question({ id, icon: Icon, tone = 'danger', title, name, text, yes, no = 'Cancel', must }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    dialog.current.focus(); // Neither button starts selected.
  }, []);
  // Answer from the tap itself: the close event only arrives with the next painted frame.
  function reply(accepted) {
    dialog.current.close();
    answer(accepted, id);
  }
  return (
    <dialog className={'confirm is-' + tone} ref={dialog} role="alertdialog" tabIndex={-1}
      aria-labelledby="confirm-title" aria-describedby="confirm-text"
      onClose={() => answer(false, id)}
      onClick={event => { if (!must && event.target === dialog.current) reply(false); }}>
      <div className="confirm-sheet">
        <span className="confirm-icon"><Icon size={22} aria-hidden="true" /></span>
        <h2 id="confirm-title">{title}</h2>
        <div id="confirm-text">
          {name && <b>{name}</b>}
          <p>{text}</p>
        </div>
        <div className="confirm-actions">
          <button type="button" onClick={() => reply(false)}>{no}</button>
          <button type="button" className="confirm-yes" onClick={() => reply(true)}>{yes}</button>
        </div>
      </div>
    </dialog>
  );
}

/** Shows whatever ask() from lib/confirm.js is waiting on. */
export default function ConfirmDialog() {
  const question = useSyncExternalStore(subscribe, pending, () => null);
  return question && <Question key={question.id} {...question} />;
}
