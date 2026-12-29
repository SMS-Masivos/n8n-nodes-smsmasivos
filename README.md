# @smsmasivos/n8n-nodes-smsmasivos

Official [n8n](https://n8n.io) node for **SMS Masivos México** ([smsmasivos.com.mx](https://www.smsmasivos.com.mx)). Send SMS and one-time passwords to phone numbers in Mexico, verify the codes, and check your credit balance.

> **Only for phone numbers in Mexico.** Write each number with its 10 digits, for example `5512345678`. The node cannot send to other countries.

> **This node is for smsmasivos.com.mx (Mexico).** SMS Masivos of Argentina (smsmasivos.com.ar) is a different company with its own API. This node only connects to `api.smsmasivos.com.mx`, so use an API key from a smsmasivos.com.mx account.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Example workflows](#example-workflows) · [Good to know](#good-to-know) · [Resources](#resources)

## Installation

In n8n, go to **Settings > Community Nodes > Install** and enter:

```
@smsmasivos/n8n-nodes-smsmasivos
```

See the [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) for other methods.

## Credentials

1. Sign in to [app.smsmasivos.com.mx](https://app.smsmasivos.com.mx) and open **Integraciones**.
2. Copy your API key.
3. In n8n, create a credential of type **SMS Masivos México API** and paste the key.

n8n checks the key by reading your balance, which is free.

If your account only accepts requests from certain IP addresses, add the public IP address of your n8n instance to that list. Otherwise the API answers `auth_04`.

## Operations

| Resource          | Operation   | What it does                                                         |
| ----------------- | ----------- | -------------------------------------------------------------------- |
| SMS               | Send        | Sends an SMS to one or more phone numbers, up to 500 per item        |
| One-Time Password | Send        | Creates and sends a verification code by SMS, WhatsApp or voice call |
| One-Time Password | Verify      | Checks the code that a person typed                                  |
| Account           | Get Balance | Returns the available credits                                        |

**Phone numbers:** use the 10 digits of a number in Mexico, for example `5512345678`. If your data already has the country code of Mexico, as in `+52 55 1234 5678`, the node removes it. A number with the country code of another country stops the node and nothing is sent for that item.

### Test mode

Turn on **Test Mode** in the Send operations to try your workflow. Nothing is delivered and no credits are used. Accounts have a daily limit of test messages (100 by default). For one-time passwords, the output includes the code so you can test the Verify operation.

### Verify output

The Verify operation returns `verified: true` or `verified: false`, so you can connect it to an **If** node. It returns `verified: false` when the code is wrong, expired, already used or blocked by too many attempts, and when the phone number has no active code. The reason is in `error`. Other problems, such as an API key that is not valid, stop the node.

## Example workflows

**Confirm a phone number**

1. **SMS Masivos México**: One-Time Password > Send, with the phone number from your form.
2. Wait for the person to type the code, for example with a second form page.
3. **SMS Masivos México**: One-Time Password > Verify, with the same phone number and the code.
4. **If**: `{{ $json.verified }}` is true.

**Send an order notification**

1. A trigger from your store.
2. **SMS Masivos México**: SMS > Send, with the message `Your order {{ $json.order_id }} is on its way`.

## Good to know

- **Do not turn on "Retry On Fail" for Send operations.** If a connection drops after the API received the request, a retry can send and charge the message again. The node itself never repeats a request.
- **If one item fails, the others may already be sent.** Turn on **On Error > Continue** to see the result of each item, and send again only the ones that failed.
- **Text of an SMS:** up to 160 characters. SMS Masivos cleans the text before it sends it: it removes accents (`ó` becomes `o`), emoji and symbols such as `€`, and changes quotation marks to spaces. The response does not say what was removed, so check your text. A message with only emoji or removed symbols is rejected. A few characters that stay, such as the backtick, lower the limit to 70. The API rejects a text that is too long.
- **Text of a one-time password:** up to 160 characters. The API rejects emoji and the letters `á`, `í`, `ó`, `ú` and `ñ`, also in the company name. The suggested text is in Spanish, because the people who receive it are in Mexico; you can change it. WhatsApp uses a fixed text, so the node does not ask for a company or a message.
- **Empty values stop the node.** If an expression gives no value for the message or for an option that you added, nothing is sent.
- **AI agents:** this node can be used as a tool. An agent with access to it can send messages and use your credits.
- **Message text for one-time passwords:** it must include `{code}` and `{company}`, with single braces. n8n reads double braces as an expression.
- **Dates** without a time zone are read in the time zone of the workflow.
- **Sending a code again** to the same number sends the same code. Turn on **New Code** to replace it with a different one. In both cases, wait 30 seconds between messages.
- **Return Code** puts the code in the execution data. Leave it off in production.
- When a request fails, the node shows the message and the code of the API, for example `sms_07`. See the [list of codes](https://app.smsmasivos.com.mx/api-docs/errors).

## Compatibility

Tested with n8n 2.50.20.

## Resources

- [SMS Masivos API documentation](https://app.smsmasivos.com.mx/api-docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)

## License

[MIT](LICENSE)
