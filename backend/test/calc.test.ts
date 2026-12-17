import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, csvCell, isLate, overtime } from '../src/lib/calc.ts';

const rules = [{ min_work_minutes: 360, required_break_minutes: 30 }];
const at = (time: string) => `2026-12-17T${time}:00Z`;
const brk = (from: string, to: string) => ({ id: '1', start_at: at(from), end_at: at(to) });

test('subtracts breaks', () => {
  const r = calculate(at('08:00'), at('16:30'), [brk('12:00', '12:30')], rules);
  assert.equal(r.workedMinutes, 480);
  assert.equal(r.breakWarning, false);
});

test('deducts a missing required break on closed entries', () => {
  const r = calculate(at('08:00'), at('15:00'), [], rules);
  assert.equal(r.deductedMinutes, 30);
  assert.equal(r.workedMinutes, 390);
});

test('only warns while the entry is still running', () => {
  const r = calculate(at('08:00'), null, [], rules, new Date(at('15:00')));
  assert.equal(r.deductedMinutes, 0);
  assert.equal(r.breakWarning, true);
});

test('overtime, lateness and CSV safety', () => {
  assert.equal(overtime(510), 30);
  assert.equal(isLate(at('09:06'), at('09:00')), true);
  assert.equal(isLate(at('09:05'), at('09:00')), false);
  assert.equal(csvCell('=1+1'), `"'=1+1"`);
});
