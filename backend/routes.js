const path = require('path');
const fs = require('fs/promises');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const express = require('express');
const { escapeHtml } = require('./utils');
const portfolioData = require('./portfolio-data');

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/portfolio', (req, res) => {
  res.json(portfolioData);
});

router.post('/contact', contactLimiter, async (req, res) => {
  const { name, email, subject, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Invalid email address.' });
  }

  if (message.length < 2 || message.length > 2000) {
    return res.status(400).json({ success: false, message: 'Message must be at least 2 characters.' });
  }

  try {
    const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;
    if (smtpConfigured) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"Portfolio Contact" <${process.env.SMTP_USER}>`,
        to: process.env.CONTACT_EMAIL || process.env.SMTP_USER,
        replyTo: email,
        subject: `[Portfolio] ${subject || 'New Message'} from ${name}`,
        html: `
          <div style="font-family: 'Courier New', monospace; max-width: 600px; background: #0a0a0a; color: #f0f0f0; padding: 40px; border-radius: 8px;">
            <h2 style="color: #00ff87; margin-top: 0;">New Portfolio Message</h2>
            <p><strong style="color: #888;">From:</strong> ${escapeHtml(name)}</p>
            <p><strong style="color: #888;">Email:</strong> ${escapeHtml(email)}</p>
            <p><strong style="color: #888;">Subject:</strong> ${escapeHtml(subject || 'N/A')}</p>
            <hr style="border-color: #222; margin: 24px 0;">
            <p style="line-height: 1.7;">${escapeHtml(message).replace(/\n/g, '<br>')}</p>
          </div>
        `
      });
    }

    const messagesFile = path.join(__dirname, 'messages.json');
    const newMessage = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      name,
      email,
      subject,
      message
    };

    let existingMessages = [];
    try {
      const data = await fs.readFile(messagesFile, 'utf8');
      existingMessages = JSON.parse(data);
    } catch (err) {
      // ignore if file does not exist
    }

    existingMessages.push(newMessage);
    await fs.writeFile(messagesFile, JSON.stringify(existingMessages, null, 2));

    if (process.env.NODE_ENV !== 'production') {
      console.log('[Contact Form]', { name, email, subject, message: message.substring(0, 100) });
    }

    res.json({ success: true, message: 'Message sent successfully! I\'ll get back to you soon.' });
  } catch (error) {
    console.error('[Contact Error]', error);
    res.status(500).json({ success: false, message: 'Failed to send message. Please try again.' });
  }
});

module.exports = router;
