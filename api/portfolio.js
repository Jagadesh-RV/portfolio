const portfolioData = require('../backend/portfolio-data');

module.exports = (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  res.status(200).json(portfolioData);
};
