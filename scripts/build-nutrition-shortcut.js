// Builds the "Fitness Hub Nutrition" iPhone shortcut, which adds nutrition.json to Apple Health. Needs a Mac.
// Usage: node scripts/build-nutrition-shortcut.js <folder for the signed file>
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/build-nutrition-shortcut.js <folder>');
const name = 'Fitness Hub Nutrition';
const feedUrl = 'https://pjxio-dev.github.io/fitness-hub/nutrition.json';
const listName = 'fitness-hub-health-log';

// The names and units are the ones Shortcuts uses in Log Health Sample.
const nutrients = [
  ['kcal', 'Dietary Calories', 'kcal'],
  ['proteinG', 'Protein', 'g'],
  ['carbsG', 'Carbohydrates', 'g'],
  ['fatG', 'Total Fat', 'g'],
];

const actions = [];
const add = (id, parameters = {}, output) => {
  const UUID = randomUUID().toUpperCase();
  actions.push({ WFWorkflowActionIdentifier: 'is.workflow.actions.' + id, WFWorkflowActionParameters: { UUID, ...parameters } });
  return { Type: 'ActionOutput', OutputUUID: UUID, OutputName: output };
};
const variable = (VariableName) => ({ Type: 'Variable', VariableName });
const value = (token) => ({ Value: token, WFSerializationType: 'WFTextTokenAttachment' });
const text = (...parts) => {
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
const when = (token, condition, then, { is, otherwise } = {}) => {
  const GroupingIdentifier = randomUUID().toUpperCase();
  const step = (WFControlFlowMode, rest) => add('conditional', { GroupingIdentifier, WFControlFlowMode, ...rest });
  step(0, { WFCondition: condition, WFInput: { Type: 'Variable', Variable: value(token) }, ...(is && { WFConditionalActionString: is }) });
  then();
  if (otherwise) { step(1); otherwise(); }
  step(2);
};
const HAS_VALUE = 100;
const LACKS_TEXT = 999;
const note = (WFCommentActionText) => add('comment', { WFCommentActionText });
const setText = (WFVariableName, ...parts) => {
  const output = add('gettext', { WFTextActionText: text(...parts) }, 'Text');
  add('setvariable', { WFVariableName, WFInput: value(output) });
};
const read = (from, WFDictionaryKey) => add('getvalueforkey', { WFDictionaryKey, WFInput: value(from) }, 'Dictionary Value');
const notify = (title, ...body) => add('notification', { WFNotificationActionTitle: text(title), WFNotificationActionBody: text(...body) });
const saveList = () => {
  const file = add('setitemname', { WFInput: value(variable('Already added')), WFName: text(listName + '.txt') }, 'Renamed Item');
  add('documentpicker.save', { WFInput: value(file), WFAskWhereToSave: false, WFSaveFileOverwrite: true, WFFileDestinationPath: listName + '.txt' }, 'Saved File');
};

note('Adds the meals of the last 7 days from Fitness Hub to Apple Health. Run it as often as you like: ' +
  `${listName}.txt in iCloud Drive > Shortcuts remembers what was added. Keep that file, or those meals are added again.`);

const random = add('number.random', { WFRandomNumberMinimum: '1', WFRandomNumberMaximum: '999999999' }, 'Random Number');
const feed = add('downloadurl', { WFURL: text(feedUrl + '?t=', random) }, 'Contents of URL');
const dictionary = add('detect.dictionary', { WFInput: value(feed) }, 'Dictionary');
when(read(dictionary, 'updated'), HAS_VALUE, () => {
  const file = add('documentpicker.open', { WFGetFilePath: listName + '.txt', WFShowFilePicker: false, WFFileErrorIfNotFound: false }, 'File');
  when(file, HAS_VALUE, () => {
    const saved = add('detect.text', { WFInput: value(file) }, 'Text');
    setText('Already added', saved);
  }, { otherwise: () => setText('Already added', 'Added to Apple Health. Keep this file.') });
  note('Saving first proves the list can be written before anything goes to Health.');
  saveList();

  const loop = randomUUID().toUpperCase();
  add('repeat.each', { GroupingIdentifier: loop, WFControlFlowMode: 0, WFInput: value(read(dictionary, 'meals')) });
  const meal = variable('Repeat Item');
  const id = read(meal, 'id');
  const mealName = read(meal, 'name');
  const date = add('detect.date', { WFInput: value(read(meal, 'date')) }, 'Dates');
  for (const [key, type, unit] of nutrients) {
    const amount = read(meal, key);
    const entry = add('gettext', { WFTextActionText: text(id, ' ' + key) }, 'Text');
    when(amount, HAS_VALUE, () => when(variable('Already added'), LACKS_TEXT, () => {
      add('health.quantity.log', {
        WFQuantitySampleType: type,
        WFQuantitySampleQuantity: { Value: { Magnitude: amount, Unit: unit }, WFSerializationType: 'WFQuantityFieldValue' },
        WFQuantitySampleDate: text(date),
      }, 'Health Sample');
      setText('Already added', variable('Already added'), '\n', entry);
      saveList();
      if (key === 'kcal') add('appendvariable', { WFVariableName: 'New meals', WFInput: value(mealName) });
    }, { is: text(entry) }));
  }
  add('repeat.each', { GroupingIdentifier: loop, WFControlFlowMode: 2 });

  when(variable('New meals'), HAS_VALUE, () => notify('Nutrition added to Health', variable('New meals')));
}, { otherwise: () => notify('Nutrition not added', 'Fitness Hub could not be read. Try again in a few minutes.') });

const workflow = {
  WFWorkflowName: name,
  WFWorkflowClientVersion: '2700.0.4',
  WFWorkflowMinimumClientVersion: 900,
  WFWorkflowMinimumClientVersionString: '900',
  WFWorkflowIcon: { WFWorkflowIconGlyphNumber: 62337, WFWorkflowIconStartColor: 4292093695 },
  WFWorkflowImportQuestions: [],
  WFWorkflowInputContentItemClasses: [],
  WFWorkflowOutputContentItemClasses: [],
  WFWorkflowTypes: [],
  WFWorkflowActions: actions,
};
const work = mkdtempSync(join(tmpdir(), 'nutrition-shortcut-'));
try {
  const source = join(work, name + '.shortcut');
  writeFileSync(source, JSON.stringify(workflow));
  execFileSync('plutil', ['-convert', 'binary1', source]);
  const signed = join(folder, name + '.shortcut');
  execFileSync('shortcuts', ['sign', '--mode', 'anyone', '--input', source, '--output', signed], { stdio: ['ignore', 'ignore', 'pipe'] });
  console.log(`${signed}: ${actions.length} actions`);
} finally {
  rmSync(work, { recursive: true });
}
