import test from 'node:test';
import assert from 'node:assert/strict';
import { countMeals, dayAt, initial, mealOn, respond, unclear } from '../public/orders.js';

const instant = new Date('2026-11-28T16:00:00Z');
const tomorrow = dayAt(1, instant);
const command = 'Kal Neha ka lunch band, dinner chalu';
const run = (state, text, book = {}) => respond(state, book, text, instant);

test('asks which Neha and saves only after confirmation', () => {
  const question = run(initial(), command);
  assert.deepEqual(question.choices.map(person => person.name), ['Neha Sharma', 'Neha Gupta']);
  assert.equal(question.book, undefined);
  const readback = run(question.state, 'Gupta');
  assert.match(readback.text, /Neha Gupta.*29 November.*lunch is paused.*dinner stays on/);
  assert.equal(readback.book, undefined);
  const saved = run(readback.state, 'हाँ');
  assert.deepEqual(countMeals(saved.book, tomorrow), { lunch: 5, dinner: 6 });
  assert.deepEqual(countMeals(saved.book, dayAt(2, instant)), { lunch: 6, dinner: 6 });
  assert.equal(mealOn(saved.book, tomorrow, 'neha-sharma', 'lunch'), true);
  assert.match(run(saved.state, 'कल lunch के कितने डब्बे', saved.book).text, /5 lunch/);
  assert.match(run(saved.state, 'Kal lunch ke kitne dabbe?', saved.book).text, /5 lunch/);
  const repeat = run(run(initial(), command, saved.book).state, 'Gupta', saved.book);
  assert.deepEqual(run(repeat.state, 'yes', saved.book).book, saved.book);
  assert.equal(run(saved.state, 'yes', saved.book).book, undefined);
});

test('corrects the customer and can discard a pending change', () => {
  const question = run(initial(), command);
  const readback = run(question.state, 'Gupta');
  const corrected = run(readback.state, 'नहीं, Sharma');
  assert.match(corrected.text, /Neha Sharma.*lunch is paused/);
  assert.equal(corrected.book, undefined);
  assert.equal(run(corrected.state, 'रहने दो').state.phase, 'idle');
  const saved = run(corrected.state, 'yes');
  assert.equal(mealOn(saved.book, tomorrow, 'neha-sharma', 'lunch'), false);
  assert.equal(mealOn(saved.book, tomorrow, 'neha-gupta', 'lunch'), true);
});

test('keeps the request through unclear replies and confirms a nearby name', () => {
  const question = run(initial(), command);
  const first = unclear(question.state);
  const second = run(first.state, 'um');
  assert.equal(second.state.misses, 2);
  assert.equal(second.choices.length, 2);
  const readback = run(second.state, 'Neha Sharma');
  assert.match(readback.text, /Neha Sharma.*29 November/);
  const approximate = run(initial(), 'tomorrow Gupat lunch off');
  assert.notEqual(approximate.state.phase, 'confirm');
  const nearby = run(initial(), 'tomorrow Gupt lunch off');
  assert.deepEqual(nearby.choices.map(person => person.name), ['Neha Gupta']);
  assert.equal(nearby.book, undefined);
});

test('uses the kitchen date in India and accepts a Hindi meal command', () => {
  assert.equal(dayAt(0, new Date('2026-11-28T18:29:59Z')), '2026-11-28');
  assert.equal(dayAt(0, new Date('2026-11-28T18:30:00Z')), '2026-11-29');
  const readback = run(initial(), 'कल नेहा गुप्ता का लंच बंद, डिनर चालू');
  assert.equal(readback.state.phase, 'confirm');
  assert.deepEqual(readback.state.draft.actions, { lunch: false, dinner: true });
});

test('keeps a meal or action between separate replies', () => {
  const mealFirst = run(initial(), 'Kal Neha Gupta ka lunch');
  assert.equal(mealFirst.state.phase, 'details');
  const readback = run(mealFirst.state, 'band');
  assert.equal(readback.state.phase, 'confirm');
  assert.deepEqual(readback.state.draft.actions, { lunch: false });
  assert.equal(readback.state.draft.date, tomorrow);

  const actionFirst = run(initial(), 'Kal Neha Gupta ka band');
  assert.equal(actionFirst.state.phase, 'details');
  assert.deepEqual(run(actionFirst.state, 'lunch').state.draft.actions, { lunch: false });
});
