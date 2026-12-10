import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TIME_SUGGESTIONS, formatTime, isSlotBooked, normalizeAvailability, normalizeTime,
} from '../src/utils/availability.js';

test('normalizes and formats both 24-hour and legacy 12-hour times', () => {
  assert.equal(normalizeTime('2:15 PM'), '14:15');
  assert.equal(normalizeTime('18:45'), '18:45');
  assert.equal(normalizeTime('13:75'), null);
  assert.equal(formatTime('00:00'), '12:00 AM');
  assert.equal(formatTime('19:00'), '07:00 PM');
});

test('normalizes legacy flat availability and groups slots by date', () => {
  assert.deepEqual(normalizeAvailability([
    { date: '2026-12-15', time: '09:00 AM' },
    { date: '2026-12-15', time: '14:15' },
    { date: '2026-12-16', slots: ['18:45', '09:00', 'invalid'] },
    { date: 'not-a-date', slots: ['10:00'] },
  ]), [
    { date: '2026-12-15', slots: ['09:00', '14:15'] },
    { date: '2026-12-16', slots: ['09:00', '18:45'] },
  ]);
});

test('only active bookings reserve slots and suggestions remain optional', () => {
  assert.deepEqual(DEFAULT_TIME_SUGGESTIONS, ['09:00', '12:00', '16:00', '19:00']);
  assert.equal(isSlotBooked([{ date: '2026-12-15', time: '02:15 PM', status: 'PENDING' }], '2026-12-15', '14:15'), true);
  assert.equal(isSlotBooked([{ date: '2026-12-15', time: '14:15', status: 'REJECTED' }], '2026-12-15', '14:15'), false);
});
