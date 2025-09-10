// Minimal n8n webhook test - no dependencies
export default async function handler(req, res) {
  const webhookUrl = 'https://henk.taxameter.nl/webhook/vercel-logs';
  
  try {
    // Super simple payload
    const payload = {
      test: true,
      time: new Date().toISOString(),
      message: 'Ping from Vercel'
    };
    
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    const text = await response.text();
    
    return res.status(200).json({
      success: response.ok,
      status: response.status,
      response: text,
      sentPayload: payload,
      webhookUrl
    });
  } catch (error) {
    return res.status(500).json({
      error: error.message,
      webhookUrl
    });
  }
}
