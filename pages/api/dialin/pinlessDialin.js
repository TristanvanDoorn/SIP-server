
import { logger } from '../../../lib/utils';
import axios from 'axios';
import crypto from 'crypto';
import { addLog } from '../../debug/logs';
import { n8nLogger } from '../../../lib/n8n-logger';

const validateSignature = (body, signature, timestamp, secret) => {
  if (!signature || !timestamp || !secret) return true; // optioneel overslaan
  try {
    const decodedSecret = Buffer.from(secret, 'base64');
    const hmac = crypto.createHmac('sha256', decodedSecret);
    const sigData = `${timestamp}.${body}`;
    const computed = hmac.update(sigData).digest('base64');
    return computed === signature;
  } catch {
    return true;
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const rawBody = JSON.stringify(req.body);
    
    // Log incoming request
    logger.info('📥 Incoming request to /api/dialin/pinlessDialin');
    logger.info('Headers:', req.headers);
    logger.info('Body:', req.body);
    
    // Also add to debug logs
    addLog('request', '📥 Incoming request', { headers: req.headers, body: req.body });
    
    // Send to n8n
    n8nLogger.info('incoming_request', '📥 Incoming request to pinlessDialin', {
      headers: req.headers,
      body: req.body,
      rawBody: rawBody
    }, {
      endpoint: '/api/dialin/pinlessDialin',
      method: req.method
    });

    // (optioneel) HMAC-check
    const signature = req.headers['x-pinless-signature'];
    const timestamp = req.headers['x-pinless-timestamp'];
    if (signature && timestamp) {
      logger.info('🔐 Validating HMAC signature');
      const ok = validateSignature(rawBody, signature, timestamp, process.env.PINLESS_HMAC_SECRET);
      if (!ok) {
        logger.error('❌ Invalid HMAC signature');
        return res.status(401).json({ error: 'Invalid signature' });
      }
      logger.info('✅ HMAC signature valid');
    }

    // Test ping
    if (req.body?.test === 'test') {
      logger.info('🏓 Test ping received');
      return res.status(200).json({ test: true });
    }

    const { To, From, callId, callDomain, sipHeaders, dialout_settings, voicemail_detection, call_transfer } = req.body;

    // dialin_settings invullen als de velden er zijn
    let dialin_settings = null;
    if ([To, From, callId, callDomain].every(v => v !== undefined && v !== null)) {
      dialin_settings = {
        From,
        To,
        call_id: callId,
        call_domain: callDomain,
      };
    }

    // Room-properties (optioneel)
    const daily_room_properties = {
      enable_dialout: dialout_settings != null,
      exp: Math.floor(Date.now() / 1000) + (5 * 60),
      ...(dialin_settings && {
        sip: {
          display_name: From,
          sip_mode: 'dial-in',
          num_endpoints: (call_transfer != null) ? 2 : 1,
          codecs: { audio: ['OPUS'] },
        }
      })
    };

    // Call naar Pipecat Cloud {agent}/start
    const pccApiKey = process.env.PIPECAT_CLOUD_API_KEY;
    const agentName = process.env.AGENT_NAME || 'my-first-agent';
    const url = `https://api.pipecat.daily.co/v1/public/${agentName}/start`;

    const payload = {
      createDailyRoom: true,
      dailyRoomProperties: daily_room_properties,
      body: {
        dialin_settings,
        dialout_settings,
        voicemail_detection,
        call_transfer,
        sip_headers: sipHeaders,
      },
    };

    const headers = {
      Authorization: `Bearer ${pccApiKey}`,
      'Content-Type': 'application/json',
    };

    logger.info('🚀 Calling Pipecat Cloud API:', url);
    logger.info('Payload:', JSON.stringify(payload, null, 2));
    
    const { data } = await axios.post(url, payload, { headers });
    
    logger.info('✅ Pipecat Cloud Response:', JSON.stringify(data, null, 2));
    addLog('pipecat_response', '✅ Pipecat Cloud Response', data);
    
    // Send to n8n
    n8nLogger.info('pipecat_response', '✅ Received response from Pipecat Cloud', data, {
      endpoint: '/api/dialin/pinlessDialin',
      agentName: agentName
    });

// BELANGRIJK: vlakke response voor Daily
    const response = {
      dailyRoom: data.dailyRoom,
      dailyToken: data.dailyToken,
      sessionId: data.sessionId,
    };
    
    logger.info('📤 Sending response to client:', JSON.stringify(response, null, 2));
    addLog('response', '📤 Response sent to client', response);
    
    // Send to n8n
    n8nLogger.info('api_response', '📤 Sending response to Daily/client', response, {
      endpoint: '/api/dialin/pinlessDialin',
      statusCode: 200
    });
    
    return res.status(200).json(response);

  } catch (err) {
    logger.error('❌ Error occurred:', err.message);
    logger.error('Error details:', err?.response?.data || err.stack);
    addLog('error', '❌ Error occurred', { 
      message: err.message, 
      details: err?.response?.data || err.stack 
    });
    
    // Send error to n8n
    n8nLogger.error('api_error', '❌ Error in pinlessDialin endpoint', {
      message: err.message,
      statusCode: err?.response?.status,
      details: err?.response?.data,
      stack: err.stack
    }, {
      endpoint: '/api/dialin/pinlessDialin'
    });
    
    const status = err?.response?.status || 500;
    const detail = err?.response?.data || { error: err.message };
    return res.status(status).json(detail);
  }
}

// BodyParser config (Next 13/14 pages router)
export const config = {
  api: { bodyParser: { sizeLimit: '1mb' } },
};