
import { logger } from '../../../lib/utils';
import axios from 'axios';
import crypto from 'crypto';
import { n8nLogger } from '../../../lib/n8n-logger';
import { getAgentName } from '../../../lib/supabase';

// Helper to mask Authorization headers in logs
const maskAuth = (hdrs = {}) => {
  const h = { ...hdrs };
  if (h.Authorization || h.authorization) {
    const v = h.Authorization || h.authorization;
    const tail = typeof v === 'string' ? v.slice(-6) : '';
    h.Authorization = `Bearer ****${tail}`;
    delete h.authorization;
  }
  return h;
};
// Helper to safely stringify
const j = (obj) => {
  try { return JSON.stringify(obj, null, 2); } catch { return String(obj); }
};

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
    
    // Log incoming request (headers and body as seen by the handler)
    logger.info('📥 Incoming request to /api/dialin/pinlessDialin');
    logger.info('↘︎ Request headers:\n' + j(req.headers));
    logger.info('↘︎ Request body:\n' + j(req.body));
    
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
      logger.info('🔐 Validating HMAC signature (optional)');
      const ok = validateSignature(rawBody, signature, timestamp, process.env.PINLESS_HMAC_SECRET);
      if (!ok) {
        logger.error('❌ Invalid HMAC signature');
        return res.status(401).json({ error: 'Invalid signature' });
      }
      logger.info('✅ HMAC signature valid');
    }

    // Test ping
    if (req.body?.test) {
      logger.info('🏓 Test ping received, echoing {"test":true}');
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ test: true });
    }

    const { To, From, callId, callDomain, sipHeaders, dialout_settings, voicemail_detection, call_transfer } = req.body;

    // Per Daily pinless dial‑in, these four fields are required
    if (!To || !From || !callId || !callDomain) {
      logger.error('❌ Missing required fields for dialin_settings', { To, From, callId, callDomain });
      res.setHeader('Content-Type', 'application/json');
      return res.status(400).json({ error: "Missing properties 'From', 'To', 'callId', 'callDomain'" });
    }

    const dialin_settings = {
      From,
      To,
      call_id: callId,
      call_domain: callDomain,
    };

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
    const agentName = await getAgentName();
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

    logger.info('🚀 Calling Pipecat Cloud API ' + url);
    logger.info('↗︎ Outgoing headers:\n' + j(maskAuth(headers)));
    logger.info('↗︎ Outgoing body:\n' + j(payload));
    
    const { data } = await axios.post(url, payload, { headers });
    
    logger.info('✅ Pipecat Cloud Response status: ' + (data?.status || '200'));
    logger.info('↙︎ Response body:\n' + j(data));
    
    // Send to n8n
    n8nLogger.info('pipecat_response', '✅ Received response from Pipecat Cloud', data, {
      endpoint: '/api/dialin/pinlessDialin',
      agentName: agentName
    });

    // Validate Pipecat /start payload matches Daily spec
    if (!data?.dailyRoom || !data?.dailyToken || !data?.sessionId) {
      logger.error('❌ Invalid Pipecat response, missing required fields', j(data));
      n8nLogger.error('pipecat_invalid_response', '❌ Missing fields in Pipecat response', data, {
        endpoint: '/api/dialin/pinlessDialin'
      });
      res.setHeader('Content-Type', 'application/json');
      return res.status(502).json({ error: 'Invalid upstream response' });
    }

    // Flat response for Daily (exactly as documented)
    const response = {
      dailyRoom: data.dailyRoom,
      dailyToken: data.dailyToken,
      sessionId: data.sessionId,
    };

    logger.info('📤 Sending response to Daily (flat payload):\n' + j(response));
    n8nLogger.info('api_response', '📤 Sending response to Daily/client', response, {
      endpoint: '/api/dialin/pinlessDialin',
      statusCode: 200
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(response);

  } catch (err) {
    logger.error('❌ Error occurred: ' + (err.message || 'unknown'));
    if (err?.response) {
      logger.error('↙︎ Upstream status: ' + err.response.status);
      logger.error('↙︎ Upstream headers:\n' + j(maskAuth(err.response.headers)));
      logger.error('↙︎ Upstream body:\n' + j(err.response.data));
    } else {
      logger.error('Stack:\n' + (err.stack || 'no stack'));
    }
    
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
    const detail = err?.response?.data || { error: err.message || 'internal_error' };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(status).json(detail);
  }
}

// BodyParser config (Next 13/14 pages router)
// NOTE: For cryptographic signature validation against the original raw body,
// Next.js would need a custom body parser with a `verify` hook to capture the raw bytes.
// We keep HMAC optional here; when enforcing HMAC, switch to a raw-body capture.
export const config = {
  api: { bodyParser: { sizeLimit: '1mb' } },
};