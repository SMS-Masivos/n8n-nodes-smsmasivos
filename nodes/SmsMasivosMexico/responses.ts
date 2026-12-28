import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** Answers to a code check. They are results of the check, not failures of the request. */
const CODE_NOT_ACCEPTED = new Set([
	'otp_incorrect_code',
	'otp_not_found',
	'otp_already_verified',
	'otp_code_expired',
	'otp_max_attempts',
]);

const ADVICE: Record<string, string> = {
	auth_01: 'Check the API key in the credential. Find it in the web app, under Integraciones.',
	auth_05: 'Check the API key in the credential. Find it in the web app, under Integraciones.',
	auth_04:
		'Your account only accepts requests from certain IP addresses. Add the public IP address of this n8n instance to that list.',
	sms_07: 'Add credits to your SMS Masivos México account.',
	sms_17: 'You reached the daily limit of test messages. Try again tomorrow.',
	otp_insufficient_credits: 'Add credits to your SMS Masivos México account.',
	otp_throttled: 'Wait about 30 seconds before you send another code to this number.',
};

function getBody(response: IN8nHttpFullResponse): IDataObject | undefined {
	let body: unknown = response.body;
	if (typeof body === 'string') {
		try {
			body = JSON.parse(body);
		} catch {
			return undefined;
		}
	}
	return body !== null && typeof body === 'object' && !Array.isArray(body)
		? (body as IDataObject)
		: undefined;
}

function getErrorCode(body: IDataObject | undefined): string {
	return String(body?.error ?? body?.code ?? '');
}

function isSuccess(response: IN8nHttpFullResponse, body: IDataObject | undefined): boolean {
	// The API can report a failure inside an HTTP 200, so the status alone is not enough.
	return response.statusCode >= 200 && response.statusCode < 300 && body?.success === true;
}

function fail(
	context: IExecuteSingleFunctions,
	response: IN8nHttpFullResponse,
	body: IDataObject | undefined,
): never {
	const code = getErrorCode(body);
	const reason = body?.message ? String(body.message) : 'The API sent an unexpected response';
	const details = [
		ADVICE[code] ?? (body?.hint ? String(body.hint) : ''),
		code ? `Code: ${code}` : '',
		body?.number ? `Phone number: ${String(body.number)}` : '',
		`HTTP status: ${response.statusCode}`,
	];
	throw new NodeApiError(
		context.getNode(),
		(body ?? { statusCode: response.statusCode }) as JsonObject,
		{
			message: code ? `${reason} [${code}]` : reason,
			description: details
				.filter((detail) => detail !== '')
				.map((detail) => detail.replace(/\.$/, ''))
				.join('. '),
			httpCode: String(response.statusCode),
			itemIndex: context.getItemIndex(),
		},
	);
}

export async function handleResponse(
	this: IExecuteSingleFunctions,
	_items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = getBody(response);
	if (!body || !isSuccess(response, body)) fail(this, response, body);
	return [{ json: body }];
}

export async function handleVerifyResponse(
	this: IExecuteSingleFunctions,
	_items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = getBody(response);
	if (body && isSuccess(response, body)) return [{ json: { verified: true, ...body } }];
	if (body && CODE_NOT_ACCEPTED.has(getErrorCode(body))) {
		return [{ json: { verified: false, ...body } }];
	}
	return fail(this, response, body);
}
