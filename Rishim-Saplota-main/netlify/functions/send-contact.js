const nodemailer = require('nodemailer');

// This Netlify Function sends contact form data via SMTP using nodemailer.
// Configure the following environment variables in Netlify:
// - SMTP_HOST (eg smtp.gmail.com)
// - SMTP_PORT (eg 587)
// - SMTP_SECURE (true/false) - whether to use TLS
// - SMTP_USER
// - SMTP_PASS
// - TO_EMAIL (eg rishimsapkota@gmail.com)

exports.handler = async function (event, context) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch (err) {
    return { statusCode: 400, body: 'Invalid JSON' };
  }

  const { name, email, message } = body;
  if (!name || !email || !message) {
    return { statusCode: 400, body: 'Missing required fields' };
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false') === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const toEmail = process.env.TO_EMAIL || 'rishimsapkota@gmail.com';

  if (!host || !user || !pass) {
    return { statusCode: 500, body: 'SMTP not configured' };
  }

  const transporter = nodemailer.createTransport({
    host, port, secure, auth: { user, pass }
  });

  const mail = {
    from: `${name} <${email}>`,
    to: toEmail,
    subject: `Portfolio contact from ${name}`,
    text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
    html: `<p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><pre>${message}</pre>`
  };

  try {
    await transporter.sendMail(mail);
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error('sendMail error', err);
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: String(err) }) };
  }
};
