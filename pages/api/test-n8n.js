import { n8nLogger } from '../../lib/n8n-logger';

export default async function handler(req, res) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL || 'https://henk.taxameter.nl/webhook/vercel-logs';
  
  console.log('Testing n8n webhook:', webhookUrl);
  
  // Direct test to n8n
  try {
    const testPayload = {
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'test_n8n_connection',
      message: '🧪 Testing n8n webhook connection',
      data: {
        test: true,
        method: req.method,
        query: req.query,
        headers: req.headers
      },
      metadata: {
        environment: process.env.NODE_ENV || 'production',
        endpoint: '/api/test-n8n',
        projectName: 'nextjs-webhook-server'
      }
    };
    
    console.log('Sending test payload:', JSON.stringify(testPayload, null, 2));
    
    // Direct fetch call for testing
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testPayload)
    });
    
    const responseText = await response.text();
    console.log('n8n response status:', response.status);
    console.log('n8n response:', responseText);
    
    // Also use the logger
    n8nLogger.info('test_connection', '🧪 Testing n8n webhook', {
      webhookUrl,
      testTime: new Date().toISOString()
    }, {
      endpoint: '/api/test-n8n'
    });
    
    return res.status(200).json({ 
      message: 'Test sent to n8n',
      webhookUrl,
      n8nResponse: {
        status: response.status,
        statusText: response.statusText,
        body: responseText
      }
    });
  } catch (error) {
    console.error('Error testing n8n:', error);
    return res.status(500).json({ 
      error: 'Failed to test n8n',
      message: error.message,
      webhookUrl
    });
  }
}
