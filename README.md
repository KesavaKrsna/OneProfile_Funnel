# OneProfile

Consumer-owned identity for South Africa. Build one verified profile — ID, address, employment, banking, documents — and apply to any bank, insurer or telco in under 5 minutes.

This repository holds the public funnel plus a small **server-side Resend** service. The API key stays on the server. Other OneProfile apps send mail through this service instead of embedding the key.

## Will a Resend API key work here?

Yes — only if the key never goes in `index.html` or any frontend JavaScript. Anyone can view page source, so a browser key would let the world send mail as you.

| Approach | Works? |
| --- | --- |
| Paste `re_...` into the landing page | No — the key is public |
| GitHub Pages only (static files) | No — Pages cannot keep a secret or call Resend for you |
| This Node server / Vercel API routes | Yes — key lives in environment variables |

To email real customers you must also [verify a sending domain](https://resend.com/domains) in Resend. Until then, Resend only delivers to the account owner's address (using `onboarding@resend.dev`).

## Local preview with email

```bash
cp .env.example .env
# put your Resend key and from-address in .env
npm start
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). The **Start free** form posts to `POST /api/waitlist`, which sends the invite through Resend.

```bash
npm test
```

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes, to send | Resend API key (`re_...`) |
| `RESEND_FROM` | Yes, for production | `OneProfile <hello@your-verified-domain>` |
| `NOTIFY_EMAIL` | Optional | Inbox that receives each waitlist signup |
| `APP_SEND_SECRET` | Yes, for other apps | Shared secret for `POST /api/send` |
| `PORT` | Optional | Defaults to `8080` |

Never commit `.env`. On Vercel, add the same names under Project → Settings → Environment Variables.

## Send mail from other applications

Do **not** copy `RESEND_API_KEY` into those apps. Call this service with `APP_SEND_SECRET`:

```bash
curl -X POST http://127.0.0.1:8080/api/send \
  -H "Authorization: Bearer $APP_SEND_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "member@example.com",
    "subject": "Your OneProfile update",
    "text": "Your disclosure was revoked.",
    "html": "<p>Your disclosure was revoked.</p>"
  }'
```

`POST /api/waitlist` is public and can only send the waitlist template. `POST /api/send` is for trusted backends only.

`GET /api/health` reports whether Resend and the app secret are configured. It never returns the key.

## Publish

Deploy somewhere that can run Node and hold secrets (Vercel, Railway, Render). GitHub Pages cannot host the API.
