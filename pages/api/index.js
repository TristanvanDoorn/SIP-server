import { logger } from '../../lib/utils';
import { n8nLogger } from '../../lib/n8n-logger';

export default function handler(req, res) {
  logger.info('Received request to /api');
  
  // Send to n8n for testing
  n8nLogger.info('test_request', '🏓 Test request to /api', {
    method: req.method,
    headers: req.headers,
    query: req.query,
    body: req.body
  }, {
    endpoint: '/api',
    method: req.method
  });
  
  res.status(200).json({ message: 'Hello, World! from ᓚᘏᗢ' });
}
