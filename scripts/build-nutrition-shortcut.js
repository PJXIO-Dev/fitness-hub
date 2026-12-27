// Builds the "Fitness Hub Nutrition" iPhone shortcut, which adds nutrition.json to Apple Health. Needs a Mac.
// Usage: node scripts/build-nutrition-shortcut.js <folder for the signed file>
import { HAS_VALUE, LACKS_TEXT, shortcut, sign, text, value, variable } from './shortcut.js';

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

const { actions, add, when, each, note, write, setText, notify } = shortcut();
const read = (from, WFDictionaryKey) => add('getvalueforkey', { WFDictionaryKey, WFInput: value(from) }, 'Dictionary Value');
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

  each(read(dictionary, 'meals'), (meal) => {
    const id = read(meal, 'id');
    const mealName = read(meal, 'name');
    const date = add('detect.date', { WFInput: value(read(meal, 'date')) }, 'Dates');
    for (const [key, type, unit] of nutrients) {
      const amount = read(meal, key);
      const entry = write(id, ' ' + key);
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
  });

  when(variable('New meals'), HAS_VALUE, () => notify('Nutrition added to Health', variable('New meals')));
}, { otherwise: () => notify('Nutrition not added', 'Fitness Hub could not be read. Try again in a few minutes.') });

sign(name, actions, folder);
