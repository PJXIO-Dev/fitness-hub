// Adds weight to the "Fitness Hub Sync" shortcut: Apple Health weigh-ins go into health.json with the steps and sleep.
// Usage: node scripts/build-sync-shortcut.js <unsigned sync shortcut as JSON, without its token> <folder for the signed file>
import { readFileSync } from 'node:fs';
import { HAS_VALUE, shortcut, sign, text, value, variable } from './shortcut.js';

const [source, folder] = process.argv.slice(2);
if (!source || !folder) throw new Error('Usage: node scripts/build-sync-shortcut.js <sync.json> <folder>');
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

const { actions: weight, add, when, each, note, write } = shortcut();

note('F2. Weight: adds the latest weigh-ins to PayloadJSON');
const samples = add('filter.health.quantity', {
  WFContentItemFilter: {
    Value: {
      WFActionParameterFilterPrefix: 1,
      WFContentPredicateBoundedDate: false,
      WFActionParameterFilterTemplates: [{
        Bounded: true, Operator: 4, Property: 'Type', Removable: false,
        Values: { Enumeration: { Value: 'Weight', WFSerializationType: 'WFStringSubstitutableState' } },
      }, {
        // "is in the last … days". Without a date the search finds nothing.
        Bounded: true, Operator: 1001, Property: 'Start Date', Removable: true, Values: { Number: days, Unit: 16 },
      }],
    },
    WFSerializationType: 'WFContentPredicateTableTemplate',
  },
  WFContentItemSortProperty: 'Start Date',
  WFContentItemSortOrder: 'Latest First',
  WFContentItemLimitEnabled: true,
  WFContentItemLimitNumber: weighIns,
}, 'Health Samples');

// Without a weigh-in the JSON stays as it is.
when(samples, HAS_VALUE, () => {
  const lines = each(samples, (sample) => {
    const detail = (name) => add('properties.health.quantity', { WFContentItemPropertyName: name, WFInput: value(sample) }, name);
    // The fixed locale keeps the date Gregorian on every iPhone.
    const time = add('format.date', {
      WFDate: text(detail('Start Date')), WFDateFormatStyle: 'Custom', WFDateFormat: 'yyyy-MM-dd HH:mm', WFLocale: 'en_US',
    }, 'Formatted Date');
    write('"', time, '|', detail('Value'), '|', detail('Unit'), '"');
  });
  const list = add('text.combine', { WFTextSeparator: 'Custom', WFTextCustomSeparator: ',', text: value(lines) }, 'Combined Text');
  const updated = add('text.replace', {
    WFInput: text(payload), WFReplaceTextRegularExpression: true,
    WFReplaceTextFind: '\\}\\s*$', // the last } of the JSON
    WFReplaceTextReplace: text(',"weights":[', list, ']}'),
  }, 'Updated Text');
  add('setvariable', { WFVariableName: payload.VariableName, WFInput: value(updated) });
});

sync.splice(payloadSet + 1, 0, ...weight);
sync[token].WFWorkflowActionParameters.WFTextActionText = '';
sign('Fitness Hub Sync', sync, folder, {
  // The iPhone asks for the token when the shortcut is added, so it never passes through a file.
  questions: [{
    ActionIndex: token, Category: 'Parameter', ParameterKey: 'WFTextActionText', DefaultValue: '',
    Text: 'Paste your GitHub token. It stays inside this shortcut.',
  }],
});
