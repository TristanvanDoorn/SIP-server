// n8n webhook logger helper
// Sends logs to n8n workflow for processing

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'https://henk.taxameter.nl/webhook/vercel-logs';

/**
 * Send log data to n8n webhook
 * @param {string} level - Log level (info, error, debug, warning)
 * @param {string} event - Event name (request, response, error, etc.)
 * @param {string} message - Human readable message
 * @param {object} data - Additional data to log
 * @param {object} metadata - Extra metadata (endpoint, method, etc.)
 */
export async function logToN8n(level, event, message, data = {}, metadata = {}) {
  try {
    const webhookUrl = N8N_WEBHOOK_URL;
    
    // Log the webhook URL for debugging
    console.log(`[n8n-logger] Sending to webhook: ${webhookUrl}`);
    
    const logPayload = {
      timestamp: new Date().toISOString(),
      level,
      event,
      message,
      data,
      metadata: {
        ...metadata,
        environment: process.env.NODE_ENV || 'production',
        endpoint: metadata.endpoint || 'unknown',
        projectName: 'nextjs-webhook-server'
      }
    };

    console.log(`[n8n-logger] Payload size: ${JSON.stringify(logPayload).length} bytes`);

    // Fire and forget - don't await to avoid slowing down the API
    fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(logPayload)
    }).then(response => {
      console.log(`[n8n-logger] Response status: ${response.status}`);
      if (!response.ok) {
        console.error(`[n8n-logger] HTTP error! status: ${response.status}`);
      }
    }).catch(err => {
      console.error('[n8n-logger] Failed to send log to n8n:', err.message);
      console.error('[n8n-logger] Error details:', err);
    });
  } catch (error) {
    // Never let logging errors break the main flow
    console.error('[n8n-logger] Exception in logToN8n:', error);
  }
}

// Convenience methods
export const n8nLogger = {
  info: (event, message, data, metadata) => logToN8n('info', event, message, data, metadata),
  error: (event, message, data, metadata) => logToN8n('error', event, message, data, metadata),
  debug: (event, message, data, metadata) => logToN8n('debug', event, message, data, metadata),
  warning: (event, message, data, metadata) => logToN8n('warning', event, message, data, metadata)
};
