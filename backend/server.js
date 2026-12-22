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

// Clean URL support for dedicated project pages when running Express directly
const frontendDir = path.join(__dirname, '../frontend');
app.use(express.static(frontendDir, { extensions: ['html'] }));

app.get('/downloads/resume', (req, res) => {
  res.download(path.join(__dirname, '../pictures/Jagadesh_Resume (5).pdf'), 'Jagadesh_Resume.pdf');
});

app.use('/api', routes);

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n  ◈ Portfolio server running on http://localhost:${PORT}`);
    console.log(`  ◈ API available at http://localhost:${PORT}/api\n`);
  });
}

module.exports = app;
