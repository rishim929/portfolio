# Rishim-Saplota

This is a lightweight personal portfolio scaffold.

## Enabling automatic contact emails (EmailJS — client-side)

This project stores contact submissions locally by default and includes optional client-side hooks
so you can forward form submissions to an email address using EmailJS. Email delivery is disabled by
default so the repository contains no API keys.

Steps to enable EmailJS (safe, client-side):

1. Sign up at https://www.emailjs.com/ and follow the quick start to create a `service`, `template`, and
	 obtain your **User ID** (public) and **Service ID** and **Template ID**.

2. Add the EmailJS SDK script to your `index.html` before the main script include (example):

```html
<script src="https://cdn.jsdelivr.net/npm/emailjs-com@3/dist/email.min.js"></script>
```

3. Provide a small configuration snippet (example) anywhere above `script.js` in `index.html`:

```html
<script>
	window.__EMAIL_CONFIG__ = {
		emailjs: {
			userId: 'YOUR_EMAILJS_USER_ID',       // optional: emailjs.init(userId)
			serviceId: 'YOUR_SERVICE_ID',         // required
			templateId: 'YOUR_TEMPLATE_ID',       // required
			toEmail: 'rishimsapkota@gmail.com'    // optional: can be part of template too
		}
	};
</script>
```

4. Configure your EmailJS template to accept `from_name`, `reply_to`, `message` (these are used in
	 the default client-side code inside `script.js`). 

5. Submit the contact form on the site — `script.js` will detect EmailJS and attempt to send. The UI will
	 show success/error messages and still save the submission in `localStorage` as a fallback.

Security note: Do not commit secret keys or private credentials to version control. Keep credentials
in your deployed environment or use server-side delivery for production security.

If you'd like I can also scaffold a serverless function (Netlify/Vercel) for server-side sending which is more secure.

## Optional: serverless function (recommended, secure)

If you prefer not to use EmailJS client-side, deploy a serverless function that sends email with SMTP (or SendGrid). This keeps credentials hidden as environment variables.

Two example functions are included in this repo:

- `netlify/functions/send-contact.js` — example Netlify Function using `nodemailer` and environment variables: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE, TO_EMAIL
- `api/send-contact.js` — Vercel API Route example (same env vars) compatible with Vercel deployments at `/api/send-contact`.

How to use one of the serverless functions:

1. Add the environment variables to your hosting provider (Netlify site settings or Vercel project settings):

	- SMTP_HOST: your SMTP host (e.g. smtp.gmail.com)
	- SMTP_PORT: usually 587
	- SMTP_SECURE: 'true' for TLS or 'false'
	- SMTP_USER: your SMTP username
	- SMTP_PASS: your SMTP password or app password
	- TO_EMAIL: rishimsapkota@gmail.com (or your target recipient)

2. Deploy the site and functions to your provider.
	- Netlify: deploy the site and the function will be available at `/.netlify/functions/send-contact`.
	- Vercel: deploy the site and the function will be available at `/api/send-contact`.

3. The frontend automatically attempts common serverless endpoints (Vercel/Netlify) or you can set `window.__EMAIL_CONFIG__ = { serverless: { endpoint: 'https://your-site.com/api/send-contact' } }`.

4. Test by submitting the contact form — the function will forward the message to the configured `TO_EMAIL`.

Security note: keep SMTP credentials in the hosting environment settings — do not commit them to source control.