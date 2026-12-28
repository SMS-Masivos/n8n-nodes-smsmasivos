import type { IDataObject, IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	COUNTRY_CODE,
	normalizePhoneNumber,
	splitPhoneNumbers,
	toApiDate,
	toApiTemplate,
} from './helpers';

const MAX_RECIPIENTS = 500;

function invalid(context: IExecuteSingleFunctions, message: string, description: string): never {
	throw new NodeOperationError(context.getNode(), message, {
		description,
		itemIndex: context.getItemIndex(),
	});
}

function getText(context: IExecuteSingleFunctions, name: string): string {
	return String(context.getNodeParameter(name, '') ?? '').trim();
}

function getPhoneNumber(context: IExecuteSingleFunctions, value: string, field: string): string {
	const phoneNumber = normalizePhoneNumber(value);
	if (!phoneNumber) {
		invalid(
			context,
			`'${field}' has a phone number that is not valid: ${value || '(empty)'}`,
			'Use the 10 digits of a phone number in Mexico, for example 5512345678. Other countries are not available.',
		);
	}
	return phoneNumber;
}

function isEmpty(value: unknown): boolean {
	return value === undefined || value === null || String(value).trim() === '';
}

/**
 * Reads an option. Returns undefined only if the option was not added. An option that was added but
 * has no value stops the node: to ignore it would send something else than what was asked.
 */
function getOption(
	context: IExecuteSingleFunctions,
	options: IDataObject,
	name: string,
	field: string,
): unknown {
	if (!Object.prototype.hasOwnProperty.call(options, name)) return undefined;
	const value = options[name];
	if (isEmpty(value)) invalid(context, `'${field}' is empty`, 'Add a value, or remove the option.');
	return value;
}

/** An expression can give the text "false", which JavaScript reads as true. */
function toBoolean(context: IExecuteSingleFunctions, value: unknown, field: string): boolean {
	const text = String(value).trim().toLowerCase();
	if (text === 'true' || text === '1') return true;
	if (text === 'false' || text === '0') return false;
	return invalid(
		context,
		`'${field}' must be true or false`,
		'Check the expression of this field.',
	);
}

function getFlag(
	context: IExecuteSingleFunctions,
	options: IDataObject,
	name: string,
	field: string,
): boolean {
	const value = getOption(context, options, name, field);
	return value === undefined ? false : toBoolean(context, value, field);
}

function getDateOption(
	context: IExecuteSingleFunctions,
	options: IDataObject,
	name: string,
	field: string,
): string | undefined {
	const value = getOption(context, options, name, field);
	if (value === undefined) return undefined;
	const text = value instanceof Date ? value.toISOString() : String(value);
	const date = toApiDate(text, context.getTimezone());
	if (!date)
		invalid(context, `'${field}' is not a valid date`, 'For example: 2027-01-31T10:00:00.');
	return date;
}

export async function prepareSendSms(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const recipients = splitPhoneNumbers(getText(this, 'to'));
	if (recipients.length === 0) {
		invalid(this, "'To' is empty", 'Add at least one phone number.');
	}
	if (recipients.length > MAX_RECIPIENTS) {
		invalid(
			this,
			`'To' has ${recipients.length} phone numbers and the limit is ${MAX_RECIPIENTS}`,
			'Split the list into several items.',
		);
	}

	const message = this.getNodeParameter('message', '');
	if (typeof message === 'object' && message !== null) {
		invalid(this, "'Message' must be text", 'Check the expression of this field.');
	}
	if (isEmpty(message)) invalid(this, "'Message' is empty", 'Write the text of the SMS.');

	const options = this.getNodeParameter('options', {}) as IDataObject;
	const body: IDataObject = {
		numbers: recipients.map((value) => getPhoneNumber(this, value, 'To')).join(','),
		message: String(message),
		country_code: COUNTRY_CODE,
		sandbox: toBoolean(this, this.getNodeParameter('testMode'), 'Test Mode') ? 1 : 0,
		showCampaignId: 'true',
	};
	const sender = getOption(this, options, 'sender', 'Sender');
	if (sender !== undefined) body.sender = String(sender).trim();
	const date = getDateOption(this, options, 'scheduleDate', 'Schedule Date');
	if (date) body.date = date;
	if (getFlag(this, options, 'flash', 'Flash Message')) body.flash = 1;
	if (getFlag(this, options, 'shortenUrl', 'Shorten URL')) body.shorten_url = 1;

	return { ...requestOptions, body };
}

export async function prepareSendOtp(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const channel = getText(this, 'channel');
	if (!channel) invalid(this, "'Channel' is empty", 'Use sms, voice or whatsapp.');

	// WhatsApp ignores these two texts, but the API requires them.
	let company = 'n8n';
	let message = '{{code}} {{company}}';
	if (channel !== 'whatsapp') {
		company = getText(this, 'company');
		if (!company) invalid(this, "'Company' is empty", 'Write the name of your company.');
		message = toApiTemplate(getText(this, 'otpMessage'));
		for (const name of ['code', 'company']) {
			if (!message.includes(`{{${name}}}`)) {
				invalid(
					this,
					`'Message' does not include {${name}}`,
					'Write both {code} and {company}. For example: {code} is your {company} verification code.',
				);
			}
		}
	}

	const testMode = toBoolean(this, this.getNodeParameter('testMode'), 'Test Mode');
	const options = this.getNodeParameter('otpOptions', {}) as IDataObject;
	const returnCode = getFlag(this, options, 'returnCode', 'Return Code');
	const body: IDataObject = {
		phone_number: getPhoneNumber(this, getText(this, 'phoneNumber'), 'Phone Number'),
		country_code: COUNTRY_CODE,
		company,
		message,
		channel,
		sandbox: testMode,
		// Nothing is delivered in test mode, so the API requires the code to come back.
		code_in_response: testMode || returnCode,
	};

	const customCode = getOption(this, options, 'customCode', 'Custom Code');
	const codeFormat = getOption(this, options, 'codeFormat', 'Code Format');
	const codeLength = getOption(this, options, 'codeLength', 'Code Length');
	if (customCode !== undefined) {
		body.code_custom = String(customCode).trim();
	} else {
		if (codeFormat !== undefined) body.code_format = String(codeFormat);
		if (codeLength !== undefined) body.code_length = String(codeLength);
	}
	if (getFlag(this, options, 'newCode', 'New Code')) body.code_rotate = true;
	const expiration = getDateOption(this, options, 'expirationDate', 'Expiration Date');
	if (expiration) body.expiration_date = expiration;

	return { ...requestOptions, body };
}

export async function prepareVerifyOtp(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const code = getText(this, 'code');
	if (!code) invalid(this, "'Code' is empty", 'Add the code that the person typed.');

	return {
		...requestOptions,
		body: {
			phone_number: getPhoneNumber(this, getText(this, 'phoneNumber'), 'Phone Number'),
			country_code: COUNTRY_CODE,
			code,
		},
	};
}
