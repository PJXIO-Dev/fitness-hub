import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sessionPhoto } from './session.js';

test('session card photo follows the workout name', () => {
  assert.equal(sessionPhoto('Push - Chest & Delts'), 'chest');
  assert.equal(sessionPhoto('Chest - Biceps & Shrug M2'), 'chest');
  assert.equal(sessionPhoto('Pull - Back & Biceps'), 'back');
  assert.equal(sessionPhoto('Back & Hamstring M2'), 'back');
  assert.equal(sessionPhoto('Leg day'), 'legs');
  assert.equal(sessionPhoto('Quads - Calvs & ABS M2'), 'legs');
  assert.equal(sessionPhoto('Shoulders - Tri & ABS M2'), 'shoulders');
  assert.equal(sessionPhoto('Delt & Traps'), 'shoulders');
  assert.equal(sessionPhoto('Full body'), 'back');
  assert.equal(sessionPhoto(undefined), 'back');
});
