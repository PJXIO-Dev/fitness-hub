import React, { useRef, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, FileUp, Pencil, Trash2, X } from 'lucide-react';
import './stages.css';
import { Card, SectionTitle } from './Card.jsx';
import { fmtDay, fmtLongDay } from '../lib/fitness.js';
import { duration } from '../lib/sleep.js';
import { parseMinutes, stages, summary, validDate } from '../lib/stages.js';

const clock = time => new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function Timeline({ timeline }) {
  const first = timeline[0][1];
  const last = timeline.at(-1)[2];
  const rows = stages.filter(s => s.id !== 'unspecified' || timeline.some(t => t[0] === s.id));
  const position = time => 100 * (time - first) / (last - first) + '%';
  return (
    <figure className="stage-plot" aria-label="Recorded sleep intervals">
      {rows.map(({ id, label, color }) => (
        <div key={id}>
          <span>{label}</span>
          <div className="stage-track">
            {timeline.map(([stage, start, end]) => stage === id && (
              <i key={start} title={label + ' · ' + clock(start) + ' – ' + clock(end)}
                style={{ background: color, left: position(start), width: position(first + end - start) }} />
            ))}
          </div>
        </div>
      ))}
      <figcaption><span>{clock(first)}</span><span>{clock((first + last) / 2)}</span><span>{clock(last)}</span></figcaption>
    </figure>
  );
}

function Breakdown({ value, total }) {
  const rows = stages.filter(s => s.id !== 'unspecified' || value?.unspecified);
  return (
    <>
      {value && <>
        <div className="stage-total"><strong>{duration(value.asleep)}</strong> asleep</div>
        {value.timeline.length > 0 ? <Timeline timeline={value.timeline} /> : (
          <div className="stage-bar" aria-label="Time asleep by stage">
            {rows.filter(s => s.id !== 'awake' && value[s.id]).map(({ id, color }) => (
              <span key={id} style={{ background: color, flex: value[id] }} />
            ))}
          </div>
        )}
      </>}
      <div className="stage-grid">
        {rows.map(({ id, label, color }) => (
          <div key={id}>
            <span><i style={{ background: color }} />{label}</span>
            <strong>{duration(value?.[id])}</strong>
            {id !== 'awake' && value?.[id] != null &&
              <small>{Math.round(value[id] * 100 / value.asleep)}%</small>}
          </div>
        ))}
      </div>
      <p className="stage-hint">
        {!value ? 'No stages recorded for this date. Add the readings from Apple Health.' :
          'Awake time is separate. Percentages use time asleep.'}
        {value && total != null && Math.abs(total - value.asleep) > 1 &&
          ' The daily total is ' + duration(total) + ' and may include different readings.'}
      </p>
    </>
  );
}

function Entry({ date, value, onSave, close }) {
  const [error, setError] = useState('');
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = {};
    for (const { id } of stages) {
      const raw = form.get(id);
      if (raw?.trim()) input[id] = parseMinutes(raw);
    }
    const day = form.get('date');
    const result = summary(input);
    if (!validDate(day) || !result || ['rem', 'core', 'deep'].some(id => result[id] == null)) {
      setError('Enter REM, Core and Deep in minutes or H:MM. Use 0 for a recorded zero. The total cannot exceed 24 hours.');
      return;
    }
    onSave(day, result);
  }
  return (
    <form className="stage-form" onSubmit={submit}>
      <label>Wake date<input type="date" name="date" defaultValue={date} required /></label>
      <p className="stage-hint">Enter minutes or H:MM, for example 85 or 1:25. Leave Awake blank if unavailable.</p>
      <div className="stage-inputs">
        {stages.filter(s => s.id !== 'unspecified' || value?.unspecified).map(({ id, label, color }) => (
          <label key={id}><span><i style={{ background: color }} />{label}</span>
            <input name={id} inputMode="numeric" placeholder="min" defaultValue={value?.[id] ?? ''}
              maxLength={5} required={id !== 'awake' && id !== 'unspecified'} />
          </label>
        ))}
      </div>
      {value?.timeline.length > 0 && <p className="stage-hint">Saving replaces this night’s local timeline with totals.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="stage-actions"><button type="button" onClick={close}>Cancel</button>
        <button className="stage-primary">Save stages</button></div>
    </form>
  );
}

export default function SleepStages({ date, dates, nights, total, select, saved, update }) {
  const [mode, setMode] = useState('');
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState('');
  const fileInput = useRef(null);
  const index = dates.indexOf(date);
  const current = nights[date];
  const busy = progress != null;

  function commit(next, selected, confirmation) {
    const persisted = update(next);
    select(selected);
    setMode('');
    setMessage(persisted ? confirmation : 'Browser storage is unavailable. Changes apply to this session only.');
  }
  async function readFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setProgress(0);
    setMessage('');
    try {
      const { importAppleSleep } = await import('../lib/appleSleep.js');
      const imported = await importAppleSleep(file, setProgress);
      const keys = Object.keys(imported).sort();
      if (!keys.length) {
        setMessage('No REM, Core or Deep samples found. Check that the export includes sleep stages.');
        return;
      }
      commit({ ...saved, ...imported }, keys.at(-1), 'Imported ' + keys.length + (keys.length === 1 ? ' night.' : ' nights.'));
    } catch {
      setMessage('Could not read this export. Choose the original Apple Health ZIP or export.xml, or enter totals manually.');
    } finally {
      setProgress(null);
    }
  }

  return (
    <Card id="sleep-stages" tabIndex={-1} className="wide-card stages-card">
      <SectionTitle icon={Activity} tone="sleep" aside={current?.local ? 'On this device' : 'Apple Health'}>
        Sleep stages
      </SectionTitle>
      {!mode && <>
        <div className="stage-date">
          <button aria-label="Previous night" disabled={index <= 0} onClick={() => select(dates[index - 1])}><ChevronLeft size={18} /></button>
          <label>
            <time dateTime={date}>{fmtLongDay(date)}</time>
            <select aria-label="Choose sleep date" value={date} onChange={e => select(e.target.value)}>
              {dates.slice().reverse().map(d => <option key={d} value={d}>
                {fmtDay(d, { month: 'short', day: 'numeric', year: 'numeric' })}{nights[d] ? ' · Stages' : ''}
              </option>)}
            </select>
          </label>
          <button aria-label="Next night" disabled={index >= dates.length - 1} onClick={() => select(dates[index + 1])}><ChevronRight size={18} /></button>
        </div>
        <Breakdown value={current} total={total} />
        <div className="stage-actions">
          <button className="stage-primary" onClick={() => { setMode('import'); setMessage(''); }}><FileUp size={16} />Import</button>
          <button onClick={() => { setMode('entry'); setMessage(''); }}><Pencil size={15} />{current ? 'Edit totals' : 'Add manually'}</button>
        </div>
      </>}
      {mode === 'entry' && <Entry key={date} value={current} date={date} close={() => setMode('')}
        onSave={(day, result) => commit({ ...saved, [day]: result }, day, 'Saved in this browser.')} />}
      {mode === 'import' && <>
        <div className="stage-help">
          <b>Import from Apple Health</b>
          <button aria-label="Close import" disabled={busy} onClick={() => setMode('')}><X size={18} /></button>
        </div>
        <p className="stage-hint">On iPhone, open Health → Summary → your profile → Export All Health Data. Save to Files, then choose the ZIP or export.xml.</p>
        <p className="stage-hint">Only the latest 30 nights with stages are saved in this browser. Matching local nights are replaced. Nothing is uploaded.</p>
        <input hidden type="file" accept=".zip,.xml,application/zip,application/xml,text/xml" ref={fileInput} onChange={readFile} />
        <div className="stage-actions">
          <button className="stage-primary" disabled={busy} onClick={() => fileInput.current.click()}>
            {busy ? 'Reading ' + progress + '%' : 'Choose Health export'}
          </button>
        </div>
      </>}
      {message && <p role="status" className="stage-hint">{message}</p>}
      {!mode && Object.keys(saved).length > 0 &&
        <button className="stage-clear" onClick={() => setMode('remove')}><Trash2 size={14} />Manage local data</button>}
      {mode === 'remove' && <>
        <p className="stage-hint">Remove sleep stages from this browser? Apple Health and published readings will stay unchanged.</p>
        <div className="stage-actions">
          <button onClick={() => setMode('')}>Cancel</button>
          {current?.local && <button onClick={() => {
            const next = { ...saved };
            delete next[date];
            commit(next, null, 'Removed this night.');
          }}>Remove {fmtDay(date)}</button>}
          <button onClick={() => commit({}, null, 'Local readings removed.')}>Remove all</button>
        </div>
      </>}
    </Card>
  );
}
