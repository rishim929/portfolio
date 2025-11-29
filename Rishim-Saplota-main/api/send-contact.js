const nodemailer = require('nodemailer');

// Vercel-style API route (Node) — use on Vercel deployments at /api/send-contact
// Environment variables required:
// SMTP_HOST, SMTP_PORT, SMTP_SECURE (true|false), SMTP_USER, SMTP_PASS, TO_EMAIL

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');

  const { name, email, message } = req.body || {};
  if (!name || !email || !message) return res.status(400).json({error: 'Missing required fields'});

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false') === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const toEmail = process.env.TO_EMAIL || 'rishimsapkota@gmail.com';

  if (!host || !user || !pass) {
    return res.status(500).json({error: 'SMTP not configured on server'});
  }

  const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });

  const mail = {
    from: `${name} <${email}>`,
    to: toEmail,
    subject: `Portfolio contact from ${name}`,
    text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
    html: `<p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><pre>${message}</pre>`
  };

  try {
    await transporter.sendMail(mail);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('sendMail error', err);
    return res.status(502).json({ ok:false, error: String(err) });
  }
};
