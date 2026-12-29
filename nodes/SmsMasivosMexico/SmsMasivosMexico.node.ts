import type { INodeType, INodeTypeDescription } from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { prepareSendOtp, prepareSendSms, prepareVerifyOtp } from './requests';
import { handleResponse, handleVerifyResponse } from './responses';

export class SmsMasivosMexico implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'SMS Masivos México',
		name: 'smsMasivosMexico',
		icon: { light: 'file:smsMasivosMexico.svg', dark: 'file:smsMasivosMexico.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle:
			'={{ $parameter["resource"] === "sms" ? "Send SMS" : $parameter["resource"] === "account" ? "Get balance" : $parameter["operation"] === "verify" ? "Verify code" : "Send code" }}',
		description:
			'Send SMS and one-time passwords to phone numbers in Mexico with SMS Masivos México (smsmasivos.com.mx)',
		defaults: { name: 'SMS Masivos México' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'smsMasivosMexicoApi', required: true }],
		requestDefaults: {
			baseURL: 'https://api.smsmasivos.com.mx',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'X-Api-Http-Semantics': '1',
			},
			// Failures are read from the response body, which explains the reason.
			ignoreHttpStatusErrors: true,
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'One-Time Password', value: 'otp' },
					{ name: 'SMS', value: 'sms' },
				],
				default: 'sms',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['sms'] } },
				options: [
					{
						name: 'Send',
						value: 'send',
						action: 'Send SMS',
						description: 'Send an SMS to one or more phone numbers in Mexico',
						routing: {
							request: { method: 'POST', url: '/sms/send' },
							send: { preSend: [prepareSendSms] },
							output: { postReceive: [handleResponse] },
						},
					},
				],
				default: 'send',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['otp'] } },
				options: [
					{
						name: 'Send',
						value: 'send',
						action: 'Send one time password',
						description: 'Send a verification code, or send it again to the same number',
						routing: {
							request: { method: 'POST', url: '/v2/otp' },
							send: { preSend: [prepareSendOtp] },
							output: { postReceive: [handleResponse] },
						},
					},
					{
						name: 'Verify',
						value: 'verify',
						action: 'Verify one time password',
						description: 'Check the verification code that a person typed',
						routing: {
							request: { method: 'POST', url: '/v2/otp/verify' },
							send: { preSend: [prepareVerifyOtp] },
							output: { postReceive: [handleVerifyResponse] },
						},
					},
				],
				default: 'send',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['account'] } },
				options: [
					{
						name: 'Get Balance',
						value: 'getBalance',
						action: 'Get account balance',
						description: 'Retrieve the credits available in the account',
						routing: {
							request: { method: 'POST', url: '/credits/consult', body: {} },
							output: { postReceive: [handleResponse] },
						},
					},
				],
				default: 'getBalance',
			},

			{
				displayName: 'To',
				name: 'to',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. 5512345678, 5587654321',
				description:
					'Phone numbers in Mexico, 10 digits each, separated by commas. Up to 500. Other countries are not available.',
				hint: 'Only Mexico, 10 digits each. Separate several numbers with commas.',
				displayOptions: { show: { resource: ['sms'], operation: ['send'] } },
			},
			{
				displayName: 'Message',
				name: 'message',
				type: 'string',
				typeOptions: { rows: 3 },
				required: true,
				default: '',
				placeholder: 'e.g. Your order is on its way',
				description:
					'Text of the SMS, up to 160 characters. SMS Masivos sends it without accents, emoji or symbols such as €, and changes quotation marks to spaces.',
				hint: 'Up to 160 characters. Accents and emoji are removed.',
				displayOptions: { show: { resource: ['sms'], operation: ['send'] } },
			},
			{
				displayName: 'Phone Number',
				name: 'phoneNumber',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. 5512345678',
				description: 'Phone number in Mexico, 10 digits. Other countries are not available.',
				hint: 'Only Mexico, 10 digits',
				displayOptions: { show: { resource: ['otp'] } },
			},
			{
				displayName: 'Channel',
				name: 'channel',
				type: 'options',
				required: true,
				options: [
					{ name: 'SMS', value: 'sms' },
					{ name: 'Voice Call', value: 'voice' },
					{ name: 'WhatsApp', value: 'whatsapp' },
				],
				default: 'sms',
				description:
					'How to deliver the code. WhatsApp uses a fixed text, so it has no company or message.',
				displayOptions: { show: { resource: ['otp'], operation: ['send'] } },
			},
			{
				displayName: 'Company',
				name: 'company',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. Acme',
				description:
					'Name of your company, up to 40 characters. It replaces {company} in the message. Write it without emoji or the letters á, í, ó, ú and ñ: the API rejects them.',
				hint: 'Without the letters á, í, ó, ú and ñ',
				displayOptions: {
					show: { resource: ['otp'], operation: ['send'] },
					hide: { channel: ['whatsapp'] },
				},
			},
			{
				displayName: 'Message',
				name: 'otpMessage',
				type: 'string',
				typeOptions: { rows: 2 },
				required: true,
				default: 'Tu clave de {company} es {code}',
				description:
					'Text of the message, in Spanish by default ("Your {company} code is {code}"). It must include {code}, where the code goes, and {company}, where the company name goes. Up to 160 characters, without emoji or the letters á, í, ó, ú and ñ.',
				hint: 'Must include {code} and {company}',
				displayOptions: {
					show: { resource: ['otp'], operation: ['send'] },
					hide: { channel: ['whatsapp'] },
				},
			},
			{
				displayName: 'Code',
				name: 'code',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. 123456',
				description: 'Code that the person typed',
				displayOptions: { show: { resource: ['otp'], operation: ['verify'] } },
			},
			{
				displayName: 'Test Mode',
				name: 'testMode',
				type: 'boolean',
				required: true,
				default: false,
				description:
					'Whether to simulate the message. Nothing is delivered and no credits are used. Accounts have a daily limit of test messages.',
				hint: 'Turn on to try the node. Nothing is delivered and no credits are used.',
				displayOptions: { show: { resource: ['sms', 'otp'], operation: ['send'] } },
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				displayOptions: { show: { resource: ['sms'], operation: ['send'] } },
				options: [
					{
						displayName: 'Flash Message',
						name: 'flash',
						type: 'boolean',
						default: false,
						description: 'Whether to show the SMS directly on the screen of the phone',
					},
					{
						displayName: 'Schedule Date',
						name: 'scheduleDate',
						type: 'dateTime',
						default: '',
						description:
							'When to send the SMS, in the time zone of the workflow. The node stops if this date is empty. Test mode ignores the date.',
					},
					{
						displayName: 'Sender',
						name: 'sender',
						type: 'string',
						default: '',
						description:
							'Sender registered in your account. If it is not registered, the SMS is sent without it. Remove this option to use the default one.',
					},
					{
						displayName: 'Shorten URL',
						name: 'shortenUrl',
						type: 'boolean',
						default: false,
						description:
							'Whether to shorten the URL in the message. The message must have only one.',
					},
				],
			},
			{
				displayName: 'Options',
				name: 'otpOptions',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				displayOptions: { show: { resource: ['otp'], operation: ['send'] } },
				options: [
					{
						displayName: 'Code Format',
						name: 'codeFormat',
						type: 'options',
						options: [
							{ name: 'Letters', value: 'letters' },
							{ name: 'Letters and Numbers', value: 'alphanumeric' },
							{ name: 'Numbers', value: 'numeric' },
						],
						default: 'numeric',
						description: 'Characters to use in the code',
					},
					{
						displayName: 'Code Length',
						name: 'codeLength',
						type: 'number',
						typeOptions: { minValue: 4, maxValue: 10 },
						default: 6,
						description: 'Number of characters in the code, from 4 to 10',
					},
					{
						displayName: 'Custom Code',
						name: 'customCode',
						type: 'string',
						default: '',
						description:
							'Your own code, from 4 to 10 letters or numbers. It replaces the code format and length. The node stops if this field is empty.',
					},
					{
						displayName: 'Expiration Date',
						name: 'expirationDate',
						type: 'dateTime',
						default: '',
						description:
							'When the code stops working, in the time zone of the workflow. The default is 24 hours and the maximum is 3 days.',
					},
					{
						displayName: 'New Code',
						name: 'newCode',
						type: 'boolean',
						default: false,
						description: 'Whether to create a new code instead of sending the current one again',
					},
					{
						displayName: 'Return Code',
						name: 'returnCode',
						type: 'boolean',
						default: false,
						description:
							'Whether to include the code in the output. Anyone who can see the execution can read it. Test mode always includes it.',
					},
				],
			},
		],
	};
}
