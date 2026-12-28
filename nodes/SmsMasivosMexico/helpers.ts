/** The API reads dates as Mexico City local time. */
export const API_TIMEZONE = 'America/Mexico_City';

/** SMS Masivos only delivers to phone numbers in Mexico. */
export const COUNTRY_CODE = '52';

/**
 * Returns the 10 digits of a Mexican phone number. The input is 10 digits, or the same number with
 * the country code: "+52 55 1234 5678", or "521..." in the old mobile format. Returns undefined
 * for anything else, such as a number with the country code of another country.
 */
export function normalizePhoneNumber(input: string): string | undefined {
	const digits = input.trim().replace(/[\s().+-]/g, '');
	if (!/^\d+$/.test(digits)) return undefined;
	// A number with a + includes its country code, so 10 digits are not enough: "(+65) 9123 4567".
	if (digits.length === 10 && !input.includes('+')) return digits;

	for (const prefix of [COUNTRY_CODE, `${COUNTRY_CODE}1`]) {
		if (digits.startsWith(prefix) && digits.length === prefix.length + 10) {
			return digits.slice(prefix.length);
		}
	}
	return undefined;
}

export function splitPhoneNumbers(input: string): string[] {
	return input
		.split(/[,;\n]/)
		.map((value) => value.trim())
		.filter((value) => value !== '');
}

/** Turns {code} and {company} into the {{code}} and {{company}} placeholders of the API. */
export function toApiTemplate(message: string): string {
	return message.replace(/\{+\s*(code|company)\s*\}+/g, '{{$1}}');
}

function wallClock(instant: number, timeZone: string): string {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	}).formatToParts(new Date(instant));
	const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
	return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * Converts an n8n date to "YYYY-MM-DD HH:mm:ss" in Mexico City time. A date with an offset is an
 * exact instant. A date without one is read in the time zone of the workflow, as n8n shows it.
 * Returns undefined if the value is not a date.
 */
export function toApiDate(value: string, workflowTimezone: string): string | undefined {
	const match =
		/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i.exec(
			value.trim(),
		);
	if (!match) return undefined;
	const [, day, time = '00:00', seconds = '00', offset] = match;
	const local = `${day}T${time}:${seconds}`;
	// Date.parse moves impossible dates, such as February 30, to the next month.
	const check = new Date(`${local}Z`);
	if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 19) !== local) return undefined;

	if (offset) {
		const zone = /^[+-]\d{2}$/.test(offset) ? `${offset}:00` : offset;
		const instant = Date.parse(`${local}${zone}`);
		return Number.isNaN(instant) ? undefined : wallClock(instant, API_TIMEZONE);
	}

	const target = Date.parse(`${local}Z`);
	if (Number.isNaN(target)) return undefined;
	let instant = target;
	// Two passes settle the offset, also next to a daylight saving change.
	for (let pass = 0; pass < 2; pass++) {
		const shown = Date.parse(`${wallClock(instant, workflowTimezone).replace(' ', 'T')}Z`);
		instant += target - shown;
	}
	return wallClock(instant, API_TIMEZONE);
}
