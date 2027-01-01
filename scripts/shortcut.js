// The pieces the shortcut builders share. Signing needs a Mac.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ABOVE = 2;
export const HAS_TEXT = 99;
export const HAS_VALUE = 100;
export const LACKS_TEXT = 999;

const id = () => randomUUID().toUpperCase();
export const variable = (VariableName) => ({ Type: 'Variable', VariableName });
export const value = (token) => ({ Value: token, WFSerializationType: 'WFTextTokenAttachment' });
export const text = (...parts) => {
  let string = '';
  const attachmentsByRange = {};
  for (const part of parts) {
    if (typeof part === 'string') string += part;
    else {
      attachmentsByRange[`{${string.length}, 1}`] = part;
      string += '\ufffc';
    }
  }
  return { Value: { string, attachmentsByRange }, WFSerializationType: 'WFTextTokenString' };
};

/** Collects actions in order. Everything that produces something returns a token for later actions. */
export function shortcut() {
  const actions = [];
  const add = (name, parameters = {}, output) => {
    const UUID = id();
    actions.push({ WFWorkflowActionIdentifier: 'is.workflow.actions.' + name, WFWorkflowActionParameters: { UUID, ...parameters } });
    return { Type: 'ActionOutput', OutputUUID: UUID, OutputName: output };
  };
  const when = (token, condition, then, { is, number, otherwise } = {}) => {
    const GroupingIdentifier = id();
    const step = (WFControlFlowMode, rest) => add('conditional', { GroupingIdentifier, WFControlFlowMode, ...rest });
    step(0, { WFCondition: condition, WFInput: { Type: 'Variable', Variable: value(token) }, ...(is && { WFConditionalActionString: is }),
      ...(number != null && { WFNumberValue: number }) });
    then();
    if (otherwise) { step(1); otherwise(); }
    step(2);
  };
  const each = (list, body) => {
    const GroupingIdentifier = id();
    add('repeat.each', { GroupingIdentifier, WFControlFlowMode: 0, WFInput: value(list) });
    body(variable('Repeat Item'));
    return add('repeat.each', { GroupingIdentifier, WFControlFlowMode: 2 }, 'Repeat Results');
  };
  const note = (WFCommentActionText) => add('comment', { WFCommentActionText });
  const write = (...parts) => add('gettext', { WFTextActionText: text(...parts) }, 'Text');
  const setText = (WFVariableName, ...parts) => add('setvariable', { WFVariableName, WFInput: value(write(...parts)) });
  const notify = (title, ...body) => add('notification', { WFNotificationActionTitle: text(title), WFNotificationActionBody: text(...body) });
  return { actions, add, when, each, note, write, setText, notify };
}

/** Writes `<folder>/<name>.shortcut`, signed so any iPhone can add it. */
export function sign(name, actions, folder, { outputs = [], questions = [] } = {}) {
  const work = mkdtempSync(join(tmpdir(), 'fitness-hub-shortcut-'));
  try {
    const source = join(work, name + '.shortcut');
    writeFileSync(source, JSON.stringify({
      WFWorkflowName: name,
      WFWorkflowClientVersion: '2700.0.4',
      WFWorkflowMinimumClientVersion: 900,
      WFWorkflowMinimumClientVersionString: '900',
      WFWorkflowIcon: { WFWorkflowIconGlyphNumber: 62337, WFWorkflowIconStartColor: 4292093695 },
      WFWorkflowImportQuestions: questions,
      WFWorkflowInputContentItemClasses: [],
      WFWorkflowOutputContentItemClasses: outputs,
      WFWorkflowTypes: [],
      WFWorkflowActions: actions,
    }));
    execFileSync('plutil', ['-convert', 'binary1', source]);
    const signed = join(folder, name + '.shortcut');
    execFileSync('shortcuts', ['sign', '--mode', 'anyone', '--input', source, '--output', signed], { stdio: ['ignore', 'ignore', 'pipe'] });
    console.log(`${signed}: ${actions.length} actions`);
  } finally {
    rmSync(work, { recursive: true });
  }
}
