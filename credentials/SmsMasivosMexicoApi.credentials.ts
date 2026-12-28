import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class SmsMasivosMexicoApi implements ICredentialType {
	name = 'smsMasivosMexicoApi';

	displayName = 'SMS Masivos México API';

	icon: Icon = {
		light: 'file:../nodes/SmsMasivosMexico/smsMasivosMexico.svg',
		dark: 'file:../nodes/SmsMasivosMexico/smsMasivosMexico.dark.svg',
	};

	documentationUrl =
		'https://github.com/SMS-Masivos/n8n-nodes-smsmasivos?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'API key of your smsmasivos.com.mx account. Find it in the web app, under Integraciones. smsmasivos.com.ar (Argentina) is a different company: do not use its keys here.',
			hint: 'Find it at app.smsmasivos.com.mx, under Integraciones',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				apikey: '={{$credentials.apiKey}}',
			},
		},
	};

	// Reading the balance is free, so it is safe to use as the credential test.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.smsmasivos.com.mx',
			url: '/credits/consult',
			method: 'POST',
			headers: { 'X-Api-Http-Semantics': '1' },
			body: {},
			json: true,
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'success',
					value: false,
					message: 'SMS Masivos México did not accept this API key',
				},
			},
		],
	};
}
