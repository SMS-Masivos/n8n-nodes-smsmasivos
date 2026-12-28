import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const req = require('../dist/nodes/SmsMasivosMexico/requests.js');
const res = require('../dist/nodes/SmsMasivosMexico/responses.js');

const node = {
	id: '1',
	name: 'Test',
	type: 'test',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};
const context = (params = {}) => ({
	getNode: () => node,
	getItemIndex: () => 0,
	getTimezone: () => 'America/Tijuana',
	getNodeParameter: (name, fallback) => params[name] ?? fallback,
});
const build = async (fn, params) => (await fn.call(context(params), { url: '/x' })).body;
const read = (fn, statusCode, body) => fn.call(context(), [], { statusCode, headers: {}, body });

const sms = { testMode: false, to: '5512345678', message: 'Hola' };
const otp = {
	testMode: false,
	channel: 'sms',
	phoneNumber: '+52 55 1234 5678',
	company: 'Acme',
	otpMessage: '{code} de {company}',
};

test('Send SMS builds the request', async () => {
	assert.deepEqual(
		await build(req.prepareSendSms, {
			...sms,
			to: '+52 55 1234 5678, 5587654321',
			testMode: true,
			options: {
				flash: true,
				shortenUrl: true,
				sender: 'ACME',
				scheduleDate: '2027-01-31T10:00:00',
			},
		}),
		{
			numbers: '5512345678,5587654321',
			message: 'Hola',
			country_code: '52',
			sandbox: 1,
			showCampaignId: 'true',
			sender: 'ACME',
			date: '2027-01-31 12:00:00',
			flash: 1,
			shorten_url: 1,
		},
	);
	assert.equal((await build(req.prepareSendSms, sms)).sandbox, 0);
});

test('Send SMS stops before the request when the input is not valid', async () => {
	await assert.rejects(build(req.prepareSendSms, { ...sms, to: '123' }), /not valid/);
	await assert.rejects(build(req.prepareSendSms, { ...sms, to: '' }), /empty/);
	await assert.rejects(
		build(req.prepareSendSms, { ...sms, to: Array(501).fill('5512345678').join(',') }),
		/limit is 500/,
	);
	await assert.rejects(
		build(req.prepareSendSms, { ...sms, to: '5512345678, +1 212 555 1234' }),
		/not valid: \+1 212/,
	);
	await assert.rejects(
		build(req.prepareSendOtp, { ...otp, phoneNumber: '+573001234567' }),
		/not valid/,
	);
});

const smsOptions = ['scheduleDate', 'sender', 'flash', 'shortenUrl'];
const otpOptions = [
	'customCode',
	'codeFormat',
	'codeLength',
	'newCode',
	'expirationDate',
	'returnCode',
];

test('A field or option without a value stops the node', async () => {
	for (const value of ['', '  ', null, undefined]) {
		await assert.rejects(
			build(req.prepareSendSms, { ...sms, message: value }),
			/'Message' is empty/,
		);
		await assert.rejects(
			build(req.prepareSendOtp, { ...otp, company: value }),
			/'Company' is empty/,
		);
		for (const name of smsOptions) {
			await assert.rejects(
				build(req.prepareSendSms, { ...sms, options: { [name]: value } }),
				/is empty/,
				name,
			);
		}
		for (const name of otpOptions) {
			await assert.rejects(
				build(req.prepareSendOtp, { ...otp, otpOptions: { [name]: value } }),
				/is empty/,
				name,
			);
		}
		for (const [fn, params] of [
			[req.prepareSendSms, sms],
			[req.prepareSendOtp, otp],
		]) {
			await assert.rejects(
				build(fn, { ...params, testMode: value }),
				/'Test Mode' must be true or false/,
			);
		}
	}
});

test('An object is not a message', async () => {
	for (const message of [{}, ['a']]) {
		await assert.rejects(build(req.prepareSendSms, { ...sms, message }), /must be text/);
	}
});

test('The text "false" is false', async () => {
	const body = await build(req.prepareSendSms, {
		...sms,
		testMode: 'false',
		options: { flash: 'false', shortenUrl: false },
	});
	assert.equal(body.sandbox, 0);
	assert.ok(!('flash' in body) && !('shorten_url' in body));
	assert.equal((await build(req.prepareSendSms, { ...sms, testMode: 'true' })).sandbox, 1);
	await assert.rejects(build(req.prepareSendSms, { ...sms, testMode: 'no' }), /true or false/);
});

test('Schedule Date accepts a JavaScript date', async () => {
	const scheduleDate = new Date('2027-01-31T16:00:00Z');
	const body = await build(req.prepareSendSms, { ...sms, options: { scheduleDate } });
	assert.equal(body.date, '2027-01-31 10:00:00');
});

test('Send OTP builds the request', async () => {
	const body = await build(req.prepareSendOtp, otp);
	assert.equal(body.phone_number, '5512345678');
	assert.equal(body.message, '{{code}} de {{company}}');
	assert.equal(body.code_in_response, false);
	assert.equal(
		(await build(req.prepareSendOtp, { ...otp, testMode: true })).code_in_response,
		true,
	);
	const custom = await build(req.prepareSendOtp, {
		...otp,
		otpOptions: { customCode: 'AB12', codeLength: 8, codeFormat: 'letters' },
	});
	assert.equal(custom.code_custom, 'AB12');
	assert.ok(!('code_length' in custom) && !('code_format' in custom));
	await assert.rejects(build(req.prepareSendOtp, { ...otp, otpMessage: 'Hola' }), /\{code\}/);
});

test('Send OTP needs {code} and {company}, except on WhatsApp', async () => {
	for (const otpMessage of ['Your code is {code}', 'Hello from {company}', '', undefined]) {
		await assert.rejects(build(req.prepareSendOtp, { ...otp, otpMessage }), /does not include/);
	}
	const { company, otpMessage, ...rest } = otp;
	const body = await build(req.prepareSendOtp, { ...rest, channel: 'whatsapp' });
	assert.equal(body.channel, 'whatsapp');
	assert.ok(body.company && body.message.includes('{{code}}'));
});

test('A failure never becomes a normal output', async () => {
	const cases = [
		[200, { success: false, code: 'sms_07', message: 'Saldo insuficiente' }, /sms_07/],
		[401, { success: false, code: 'auth_05', message: 'API Key inválida' }, /auth_05/],
		[429, { success: false, code: 'rate_01', message: 'Too many' }, /rate_01/],
		[502, '<html>bad gateway</html>', /unexpected response/],
		[200, '', /unexpected response/],
		[200, {}, /unexpected response/],
		[500, { success: true }, /unexpected response/],
	];
	for (const [status, body, expected] of cases) {
		await assert.rejects(read(res.handleResponse, status, body), expected);
		await assert.rejects(read(res.handleVerifyResponse, status, body), expected);
	}
});

test('Verify OTP tells apart a wrong code from a failed request', async () => {
	const [ok] = await read(res.handleVerifyResponse, 200, { success: true, state: 'verified' });
	assert.equal(ok.json.verified, true);
	for (const status of [200, 401]) {
		const [wrong] = await read(res.handleVerifyResponse, status, {
			success: false,
			error: 'otp_incorrect_code',
		});
		assert.equal(wrong.json.verified, false);
	}
	await assert.rejects(
		read(res.handleVerifyResponse, 400, {
			success: false,
			error: 'otp_invalid_param',
			message: 'x',
		}),
		/otp_invalid_param/,
	);
});
