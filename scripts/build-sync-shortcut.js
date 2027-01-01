// Adds yesterday's final steps and weight to the "Fitness Hub Sync" shortcut. Both go into health.json with today's steps and sleep.
// Usage: node scripts/build-sync-shortcut.js <unsigned sync shortcut as JSON, without its token> <folder for the signed file> <Watch name> <iPhone name>
// Both names exactly as Health shows them under Steps > Data Sources & Access.
import { readFileSync } from 'node:fs';
import { ABOVE, HAS_VALUE, shortcut, sign, text, value, variable } from './shortcut.js';

const [source, folder, watch, phone] = process.argv.slice(2);
if (!phone) throw new Error('Usage: node scripts/build-sync-shortcut.js <sync.json> <folder> <Watch name> <iPhone name>');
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

const { actions: extra, add, when, each, note, write } = shortcut();
// Health search. The date is needed: without one the search finds nothing.
const is = (Property, name) => ({
  Bounded: true, Operator: 4, Property, Removable: Property !== 'Type', Values: { Enumeration: { Value: name, WFSerializationType: 'WFStringSubstitutableState' } },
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

note('F1. Yesterday: steps walked after its last sync are missing. The Watch counts first, the iPhone only in hours without Watch steps. The number never goes down.');
const yesterday = dated(add('adjustdate', {
  WFDate: text(variable('Now')), WFAdjustOperation: 'Subtract',
  WFDuration: { Value: { Magnitude: '1', Unit: 'days' }, WFSerializationType: 'WFQuantityFieldValue' },
}, 'Adjusted Date'), 'yyyy-MM-dd');
// Health searches add up every device, so each one is asked for on its own: "W08|512" is 512 Watch steps between 8 and 9.
const hourly = (letter, name) => {
  const hours = find('Steps', [between(yesterday, variable('Today')), is('Source', name)], { WFHKSampleFilteringGroupBy: 'Hour' });
  return joined(each(hours, (hour) => write(letter, dated(detail(hour, 'Start Date'), 'HH'), '|', detail(hour, 'Value'))), '\n');
};
// Apple writes names with a curly apostrophe; one typed by hand can have a straight one.
const watchNames = [...new Set([watch, watch.replace(/['\u2019]/g, '\u2019'), watch.replace(/['\u2019]/g, "'")])];
const lines = [hourly('P', phone), ...watchNames.map((name) => hourly('W', name))].flatMap((part) => [part, '\n']);
const counted = add('text.match', {
  WFMatchTextPattern: text('(?m)^(?:W\\d\\d|P(\\d\\d)(?![\\s\\S]*^W\\1\\|[0.]*[1-9]))\\|[\\d.]+$'), text: text(write(...lines)),
}, 'Matches');
when(counted, HAS_VALUE, () => {
  const sum = replaced(joined(counted, '+'), '[WP]\\d\\d\\|', '');
  const steps = add('round', { WFInput: value(add('calculateexpression', { Input: text(sum) }, 'Calculation Result')), WFRoundMode: 'Normal' }, 'Rounded Number');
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
});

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
sync[token].WFWorkflowActionParameters.WFTextActionText = '';
sign('Fitness Hub Sync', sync, folder, {
  // The iPhone asks for the token when the shortcut is added, so it never passes through a file.
  questions: [{
    ActionIndex: token, Category: 'Parameter', ParameterKey: 'WFTextActionText', DefaultValue: '',
    Text: 'Paste your GitHub token. It stays inside this shortcut.',
  }],
});
