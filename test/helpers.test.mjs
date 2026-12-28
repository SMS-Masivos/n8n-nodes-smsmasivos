import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const h = require('../dist/nodes/SmsMasivosMexico/helpers.js');

test('normalizePhoneNumber keeps or extracts 10 digits', () => {
	for (const input of [
		'5512345678',
		'+52 55 1234 5678',
		'52-5512345678',
		'521 5512345678',
		'(55) 1234.5678',
		'(+52) 55 1234 5678',
	]) {
		assert.equal(h.normalizePhoneNumber(input), '5512345678', input);
	}
});

test('normalizePhoneNumber rejects what it cannot read', () => {
	for (const input of [
		'',
		'551234567',
		'55123456789',
		'+1 5512345678',
		'1 5512345678',
		'573001234567',
		'(+65) 9123 4567',
		'(+45) 12 34 56 78',
		'abc',
		'55123x5678',
		'+45 12 34 56 78',
		'+52 55 1234 56',
	]) {
		assert.equal(h.normalizePhoneNumber(input), undefined, input);
	}
});

test('splitPhoneNumbers accepts commas, semicolons and lines', () => {
	assert.deepEqual(h.splitPhoneNumbers('1, 2;3\n4,,'), ['1', '2', '3', '4']);
});

test('toApiTemplate writes double braces', () => {
	assert.equal(h.toApiTemplate('{code} de {company}'), '{{code}} de {{company}}');
	assert.equal(h.toApiTemplate('{{code}} {{ company }}'), '{{code}} {{company}}');
	assert.equal(h.toApiTemplate('{other}'), '{other}');
});

test('toApiDate converts to Mexico City time', () => {
	const tz = 'America/Mexico_City';
	assert.equal(h.toApiDate('2027-01-31T10:00:00', tz), '2027-01-31 10:00:00');
	assert.equal(h.toApiDate('2027-01-31 10:00', tz), '2027-01-31 10:00:00');
	assert.equal(h.toApiDate('2027-01-31T16:00:00.000Z', tz), '2027-01-31 10:00:00');
	assert.equal(h.toApiDate('2027-01-31T10:00:00.000-06:00', 'UTC'), '2027-01-31 10:00:00');
	assert.equal(h.toApiDate('2027-01-31T10:00:00-06', 'UTC'), '2027-01-31 10:00:00');
	assert.equal(h.toApiDate('2027-01-31T10:00:00', 'America/Tijuana'), '2027-01-31 12:00:00');
	assert.equal(h.toApiDate('2027-01-31T10:00:00', 'Europe/Madrid'), '2027-01-31 03:00:00');
	assert.equal(h.toApiDate('2027-07-15T10:00:00', 'America/New_York'), '2027-07-15 08:00:00');
	assert.equal(h.toApiDate('2027-01-31T00:30:00', tz), '2027-01-31 00:30:00');
	for (const value of ['tomorrow', '2027-02-30T10:00:00', '2027-04-31', '2027-01-31T25:00:00Z']) {
		assert.equal(h.toApiDate(value, tz), undefined, value);
	}
});
