// Test endpoint om webhook.site te gebruiken voor logging
// Ga naar https://webhook.site om een gratis URL te krijgen

export default function handler(req, res) {
  const webhookUrl = process.env.WEBHOOK_SITE_URL;
  
  if (!webhookUrl) {
    return res.status(200).json({
      message: "Webhook.site URL not configured",
      instructions: [
        "1. Ga naar https://webhook.site",
        "2. Kopieer je unieke URL",
        "3. Voeg toe aan .env.local: WEBHOOK_SITE_URL=your-url",
        "4. Herstart de server"
      ]
    });
  }
  
  // Forward request data to webhook.site
  fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: req.body,
      query: req.query
    })
  }).catch(err => console.error('Webhook forward failed:', err));
  
  return res.status(200).json({ 
    message: "Request logged to webhook.site",
    webhookUrl 
  });
}
