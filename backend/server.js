const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const routes = require('./routes');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));
app.use(express.json({ limit: '10kb' }));

// Serve static frontend
app.use(express.static(path.join(__dirname, '../frontend')));
app.get('/downloads/resume', (req, res) => {
  res.download(path.join(__dirname, '../pictures/Jagadesh_Resume (5).pdf'), 'Jagadesh_Resume.pdf');
});

app.use('/api', routes);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  ◈ Portfolio server running on http://localhost:${PORT}`);
  console.log(`  ◈ API available at http://localhost:${PORT}/api\n`);
});

  if (message.length < 2 || message.length > 2000) {
    return res.status(400).json({ success: false, message: 'Message must be at least 2 characters.' });
  }

  try {
    const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;
    if (smtpConfigured) {
      const transporter = nodemailer.createTransporter({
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

    // Save message locally to messages.json
    const messagesFile = path.join(__dirname, 'messages.json');
    const newMessage = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      name, email, subject, message
    };
    
    let existingMessages = [];
    try {
      const data = await fs.readFile(messagesFile, 'utf8');
      existingMessages = JSON.parse(data);
    } catch (err) {
      // File doesn't exist yet, which is fine
    }
    
    existingMessages.push(newMessage);
    await fs.writeFile(messagesFile, JSON.stringify(existingMessages, null, 2));

    // Log to console in development
    if (process.env.NODE_ENV !== 'production') {
      console.log('[Contact Form]', { name, email, subject, message: message.substring(0, 100) });
    }

    res.json({ success: true, message: 'Message sent successfully! I\'ll get back to you soon.' });
  } catch (error) {
    console.error('[Contact Error]', error);
    res.status(500).json({ success: false, message: 'Failed to send message. Please try again.' });
  }
});

// Catch-all: serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  ◈ Portfolio server running on http://localhost:${PORT}`);
  console.log(`  ◈ API available at http://localhost:${PORT}/api\n`);
});

module.exports = app;
