// Adds steps counted like the Health app and weight to the "Fitness Hub Sync" shortcut. Both go into health.json with the sleep.
// Usage: node scripts/build-sync-shortcut.js <unsigned sync shortcut as JSON, without its token> <folder for the signed file>
import { readFileSync } from 'node:fs';
import { ABOVE, HAS_TEXT, HAS_VALUE, shortcut, sign, text, value, variable } from './shortcut.js';

const [source, folder] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node scripts/build-sync-shortcut.js <sync.json> <folder>');
const days = 60;
const weighIns = 40; // more than the four weeks the coach compares
const payload = variable('PayloadJSON'); // the health.json text

const sync = JSON.parse(readFileSync(source, 'utf8')).WFWorkflowActions;
const only = (what, test) => {
  const found = sync.flatMap((action, index) => (test(action.WFWorkflowActionParameters) ? [index] : []));
  if (found.length !== 1) throw new Error(`Expected one ${what}, found ${found.length}`);
  return found[0];
};
const token = only('token placeholder', (step) => step.WFTextActionText === 'PASTE_GH_TOKEN_HERE');
const payloadSet = only('PayloadJSON step', (step) => step.WFVariableName === payload.VariableName);
const oldCount = only('start of B', (step) => step.WFCommentActionText?.startsWith('B. '));
const sleep = only('start of C', (step) => step.WFCommentActionText?.startsWith('C. '));

const { actions: extra, add, when, each, note, setText, write } = shortcut();
// Health search. The date is needed: without one the search finds nothing.
const is = (Property, name) => ({
  Bounded: true, Operator: 4, Property, Removable: false, Values: { Enumeration: { Value: name, WFSerializationType: 'WFStringSubstitutableState' } },
});
const started = (when) => ({ Bounded: true, Property: 'Start Date', Removable: true, ...when });
const inLast = (days) => started({ Operator: 1001, Values: { Number: days, Unit: 16 } });
const between = (from, to) => started({ Operator: 1003, Values: { Date: text(from), AnotherDate: text(to), Unit: 4 } });
const find = (type, filters, rest) => add('filter.health.quantity', {
  WFContentItemFilter: {
    Value: {
      WFActionParameterFilterPrefix: 1,
      WFContentPredicateBoundedDate: false,
      WFActionParameterFilterTemplates: [is('Type', type), ...filters],
    },
    WFSerializationType: 'WFContentPredicateTableTemplate',
  },
  ...rest,
}, 'Health Samples');
const detail = (sample, name) => add('properties.health.quantity', { WFContentItemPropertyName: name, WFInput: value(sample) }, name);
// The fixed locale keeps dates Gregorian on every iPhone.
const dated = (date, WFDateFormat) => add('format.date', {
  WFDate: text(date), WFDateFormatStyle: 'Custom', WFDateFormat, WFLocale: 'en_US',
}, 'Formatted Date');
const replaced = (input, find, ...by) => add('text.replace', {
  WFInput: text(input), WFReplaceTextRegularExpression: true, WFReplaceTextFind: find, WFReplaceTextReplace: text(...by),
}, 'Updated Text');
const replace = (find, ...by) => add('setvariable', { WFVariableName: payload.VariableName, WFInput: value(replaced(payload, find, ...by)) });
const joined = (list, separator) => add('text.combine', { WFTextSeparator: 'Custom', WFTextCustomSeparator: separator, text: value(list) }, 'Combined Text');

// One detail of all samples, as text with a line for each. A loop over the samples takes more than a minute for two days.
const linesOf = (samples, PropertyName, ...format) => write({ ...samples, Aggrandizements: [{ Type: 'WFPropertyVariableAggrandizement', PropertyName }, ...format] });
const ISO_TIME = { Type: 'WFDateFormatVariableAggrandizement', WFDateFormatStyle: 'ISO 8601', WFISO8601IncludeTime: true };
const dayFromNow = (WFAdjustOperation) => dated(add('adjustdate', {
  WFDate: text(variable('Now')), WFAdjustOperation, WFDuration: { Value: { Magnitude: '1', Unit: 'days' }, WFSerializationType: 'WFQuantityFieldValue' },
}, 'Adjusted Date'), 'yyyy-MM-dd');

// Health cuts a day into blocks of 15 minutes. In each block it counts the first device under Data Sources, and the other one only when
// the first has no steps there. A walk over the edge of a block is split by time. Searches in Shortcuts add up both devices instead.
note('B1. Steps of yesterday and today, merged like the Health app. The text below is the first device under Data Sources, at the bottom of Health > Steps > Data Sources & Access: iPhone or Watch.');
const first = add('gettext', { WFTextActionText: 'iPhone' }, 'Text');
when(first, HAS_TEXT, () => { setText('WatchRank', '1'); setText('PhoneRank', '2'); }, {
  is: 'atch', otherwise: () => { setText('WatchRank', '2'); setText('PhoneRank', '1'); },
});
const yesterday = dayFromNow('Subtract');
const walks = find('Steps', [between(yesterday, dayFromNow('Add'))]);
for (const name of ['StepsYesterday', 'StepsToday']) add('setvariable', { WFVariableName: name, WFInput: value(add('number', { WFNumberActionNumber: '0' }, 'Number')) });
when(walks, HAS_VALUE, () => {
  const ranks = replaced(replaced(linesOf(walks, 'Source'), text('(?m)^.*', variable('WatchName'), '.*$'), variable('WatchRank')), '(?m)^..+$', variable('PhoneRank'));
  let lines = write(linesOf(walks, 'Start Date', ISO_TIME), '\n', linesOf(walks, 'End Date', ISO_TIME), '\n', linesOf(walks, 'Value'), '\n', ranks);
  const change = (find, ...by) => { lines = replaced(lines, find, ...by); };
  // Every line gets 19 characters, as long as a time. Then the end, steps and rank of a walk are always equally far behind its start.
  change('(?m)^(.*)$', '$1' + ' '.repeat(19));
  change('(?m)^(.{19}).*$', '$1');
  const amount = add('count', { Input: value(walks), WFCountType: 'Items' }, 'Count');
  const times = (input, WFMathOperation, WFMathOperand) => add('math', { WFInput: value(input), WFMathOperation, WFMathOperand }, 'Calculation Result');
  const gap = write(times(times(amount, '×', '20'), '-', '19'));
  change(text('(?m)^(\\d{4}-.{14})(?=[\\s\\S]{', gap, '}(.{19})[\\s\\S]{', gap, '}(?=(\\S+)).{19}[\\s\\S]{', gap, '}(\\d))'), '$4 $1 $2 $3');
  change('(?m)^(?!\\d \\d{4}-).*\\n?', '');
  // "1 2026-12-31T08:03:21 2026-12-31T08:07:32 438" becomes "1 y08a (3*60+21) y08a (7*60+32) 438":
  // rank of the device, block and seconds into it at the start, the same at the end, steps.
  change(text(yesterday, 'T'), 'y');
  change(text(variable('Today'), 'T'), 't');
  [['a', '\\d|1[0-4]', ''], ['b', '1[5-9]|2\\d', '-900'], ['c', '3\\d|4[0-4]', '-1800'], ['d', '4[5-9]|5\\d', '-2700']].forEach(([block, minutes, before]) => {
    change(`([yt]\\d\\d):0?(${minutes}):0?(\\d+)`, `$1${block} ($2*60+$3${before})`);
  });
  // Within one block all steps count there: "1 y08a 438".
  change('(?m)^(\\d) (\\S+) \\S+ \\2 \\S+ (\\S+)$', '$1 $2 $3');
  // Otherwise every block gets its share of the time. The blocks in between come from a list of all blocks.
  const blocks = ['y', 't'].flatMap((day) => Array.from({ length: 96 }, (_, block) => day + String(block >> 2).padStart(2, '0') + 'abcd'[block % 4]));
  lines = write(lines, '\n#', blocks.join(' '));
  for (const edges of [1, 2, 3, 4]) {
    const middle = Array.from({ length: edges - 1 }, (_, index) => '$' + (index + 7));
    const time = `/(${900 * edges}+$5-$3)`;
    change(`(?m)^(\\d) (\\w{4}) (\\S+) (\\w{4}) (\\S+) (\\S+)$(?=[^#]*#.*\\2 ${'(\\w{4}) '.repeat(edges - 1)}\\4)`,
      [`$1 $2 $6*(900-$3)${time}`, ...middle.map((block) => `$1 ${block} $6*900${time}`), `$1 $4 $6*$5${time}`].join('\n'));
  }
  // A single walk of more than an hour counts where it began.
  change('(?m)^(\\d) (\\w{4}) \\S+ \\w{4} \\S+ (\\S+)$', '$1 $2 $3');
  const twice = write(lines, '\n=\n', lines); // the second copy lets a line see the lines above it
  for (const [day, name] of [['y', 'StepsYesterday'], ['t', 'StepsToday']]) {
    const counted = add('text.match', {
      WFMatchTextPattern: text(`(?m)^(?:1 ${day}\\w{3} \\S+|2 (${day}\\w{3}) \\S+(?![\\s\\S]*^1 \\1 ))$(?=[^=]*=)`), text: text(twice),
    }, 'Matches');
    when(counted, HAS_VALUE, () => {
      // Calculate Expression refuses long texts, so it gets ten lines at a time.
      const tens = add('text.match', { WFMatchTextPattern: text('(?:.+\\n?){1,10}'), text: text(replaced(joined(counted, '\n'), '(?m)^\\d \\w{4} ', '')) }, 'Matches');
      const sums = each(tens, (ten) => add('calculateexpression', { Input: text(replaced(replaced(ten, '\\n$', ''), '\\n', '+')) }, 'Calculation Result'));
      const sum = add('statistics', { WFStatisticsOperation: 'Sum', Input: value(sums) }, 'Statistics');
      // Health rounds down. The small extra keeps 437.9999999 from becoming 437.
      const steps = add('round', { WFInput: value(times(sum, '+', '0.001')), WFRoundMode: 'Always Round Down' }, 'Rounded Number');
      add('setvariable', { WFVariableName: name, WFInput: value(steps) });
    });
  }
});
when(variable('StepsToday'), ABOVE, () => add('setvariable', { WFVariableName: 'Steps', WFInput: value(variable('StepsToday')) }), {
  number: 0, otherwise: () => extra.push(...sync.slice(oldCount, sleep)), // the older count, if this one finds nothing
});
const stepActions = extra.splice(0);

note('F1. Yesterday: steps walked after its last sync are missing. The number never goes down.');
const steps = variable('StepsYesterday');
when(steps, ABOVE, () => {
  const day = add('text.match', { WFMatchTextPattern: text('\\{[^{}]*"date":"', yesterday, '"[^{}]*\\}'), text: text(payload) }, 'Matches');
  when(day, HAS_VALUE, () => {
    const before = add('getvalueforkey', { WFDictionaryKey: 'steps', WFInput: value(day) }, 'Dictionary Value');
    const more = add('math', { WFInput: value(steps), WFMathOperation: '-', WFMathOperand: value(before) }, 'Calculation Result');
    when(more, ABOVE, () => replace(text('(\\{(?=[^{}]*"date":"', yesterday, '")[^{}]*)"steps":\\d+'), '$1"steps":', steps), { number: 0 });
  }, {
    // No sync at all yesterday: it goes behind today, the first day of the list.
    otherwise: () => replace('("days":\\[\\{[^{}]*\\})', '$1,{"date":"', yesterday, '","steps":', steps, '}'),
  });
}, { number: 0 });

note('F2. Weight: adds the latest weigh-ins to PayloadJSON');
const samples = find('Weight', [inLast(days)], {
  WFContentItemSortProperty: 'Start Date', WFContentItemSortOrder: 'Latest First', WFContentItemLimitEnabled: true, WFContentItemLimitNumber: weighIns,
});

// Without a weigh-in the JSON stays as it is.
when(samples, HAS_VALUE, () => {
  const lines = each(samples, (sample) => {
    write('"', dated(detail(sample, 'Start Date'), 'yyyy-MM-dd HH:mm'), '|', detail(sample, 'Value'), '|', detail(sample, 'Unit'), '"');
  });
  replace('\\}\\s*$', ',"weights":[', joined(lines, ','), ']}'); // the last } of the JSON
});

sync.splice(payloadSet + 1, 0, ...extra);
sync.splice(oldCount, sleep - oldCount, ...stepActions);
sync[token].WFWorkflowActionParameters.WFTextActionText = '';
sign('Fitness Hub Sync', sync, folder, {
  // The iPhone asks for the token when the shortcut is added, so it never passes through a file.
  questions: [{
    ActionIndex: token, Category: 'Parameter', ParameterKey: 'WFTextActionText', DefaultValue: '',
    Text: 'Paste your GitHub token. It stays inside this shortcut.',
  }, {
    ActionIndex: sync.findIndex((action) => action.WFWorkflowActionParameters.UUID === first.OutputUUID),
    Category: 'Parameter', ParameterKey: 'WFTextActionText', DefaultValue: 'iPhone',
    Text: 'Open Health > Steps > Data Sources & Access and scroll to Data Sources at the bottom. Which device is first there? Type iPhone or Watch.',
  }],
});
