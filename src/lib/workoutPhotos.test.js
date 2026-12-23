import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DEFAULT_PHOTO, PHOTO_KEYS, sessionPhotos } from './workoutPhotos.js';

const check = (cases) => {
  for (const [title, photos] of Object.entries(cases)) assert.equal(sessionPhotos(title).join(' + '), photos, title);
};

test('my own workouts show the first two muscles in the title', () => check({
  'Chest - Biceps & Shrug M2': 'chest + arms',
  'Back & Hamstring M2': 'back + hamstrings',
  'Quads - Calvs & ABS M2': 'legs + abs',
  'Shoulders - Tri & ABS M2': 'shoulders + triceps',
  'Arms & abs M3': 'arms + abs',
}));

test('a title with one muscle shows one photo', () => check({
  'Upper body': 'back', 'Leg day': 'legs', 'LOWER': 'legs', 'Delt & Traps': 'shoulders', 'Core & Abs': 'abs',
  'Glutes and hams': 'hamstrings', 'Full-Body A': 'fullbody', 'Morning run': 'running', 'Cardio': 'running',
  'Spin class': 'cycling', 'Swimming laps': 'swimming', 'HIIT 20 min': 'hiit', 'Kickboxing': 'boxing', 'Yoga & stretching': 'mobility',
}));

test('combinations keep the order of the title and never show more than two photos', () => check({
  'Push - Chest & Delts': 'chest + shoulders', 'Pull - Back & Biceps': 'back + arms',
  'Biceps/Triceps': 'arms + triceps', 'Triceps + Biceps': 'triceps + arms', 'Push Pull Legs': 'chest + back',
  // Two workouts on the same day share one card.
  'Leg day · Morning run': 'legs + running',
}));

test('the full body photo only joins a pair when it is named first', () => check({
  'Full body & abs': 'fullbody + abs', 'Leg strength': 'legs', 'Chest strength & abs': 'chest + abs',
}));

test('keys match whole words, and longer keys win at the same word', () => check({
  'Back squat': 'legs', 'Pull-ups': 'back',
  // 'tri', 'bi' and 'ab' must not match inside other words.
  'Triathlon': DEFAULT_PHOTO, 'Bike ride': 'cycling', 'About': DEFAULT_PHOTO,
}));

test('a title without a key, or no title, shows the default photo', () => {
  check({ 'Workout M4': DEFAULT_PHOTO, '': DEFAULT_PHOTO });
  assert.deepEqual(sessionPhotos(undefined), [DEFAULT_PHOTO]);
  assert.deepEqual(sessionPhotos(null), [DEFAULT_PHOTO]);
});

test('every photo has a file, a style and keys used only once', async () => {
  const css = await readFile(new URL('../overview.css', import.meta.url), 'utf8');
  for (const photo of Object.keys(PHOTO_KEYS)) {
    const file = css.match(new RegExp(`\\.photo-${photo} \\{ --session-photo: url\\('\\./([^']+)'\\)`))?.[1];
    assert.ok(file, 'overview.css has no style for ' + photo);
    await access(new URL('../' + file, import.meta.url));
  }
  const keys = Object.values(PHOTO_KEYS).flat();
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(PHOTO_KEYS[DEFAULT_PHOTO]);
});
