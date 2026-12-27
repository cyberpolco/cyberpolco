# WhatsApp service

Sends the site's WhatsApp messages from the company number, as a linked device
(like WhatsApp Web), with the unofficial [Baileys](https://github.com/WhiskeySockets/Baileys)
library. **WhatsApp doesn't allow this and can ban the number.** Emails never
depend on it.

It runs on Fly.io as exactly one always-on machine. The site calls `POST /send`,
`POST /check` (is this number on WhatsApp?), `GET /status` and `POST /logout`; the service reports back to
`/api/messaging/callback`.

It receives all chats of the number. It stores and logs none of them: incoming
messages are only compared with "STOP".

## First deployment

From this folder, signed in with `fly auth login`:

```sh
fly apps create cpc-whatsapp-bridge
fly volumes create whatsapp_data --region fra --size 1
fly secrets set WHATSAPP_GATEWAY_SECRET=<openssl rand -hex 32>
fly deploy --ha=false
```

On Vercel (Production), set `WHATSAPP_GATEWAY_SECRET` to the same value and
`WHATSAPP_GATEWAY_URL=https://cpc-whatsapp-bridge.fly.dev`, then redeploy. Then, in the
portal under WhatsApp:

1. Scan the QR code with the company phone. Back up its chats first.
2. Choose "Staff only", and test for a week.
3. Choose "Everyone", then send the invitation email.

The phone must go online at least every two weeks, or WhatsApp unlinks the service.

## Changing it

- `npm run check` and `npm test` (Node 24 or newer).
- `fly deploy` after changes: pushing to GitHub only deploys the site.
- Baileys is pinned. Read its security advisories before changing the version.
  Don't use 7.1.1 to 7.2.1 (critical vulnerability, GHSA-gr39-hf76-ppfv).
- Never run two machines: they sign each other out.
