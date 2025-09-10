
import { logger } from '../../../lib/utils';
import axios from 'axios';
import crypto from 'crypto';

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

    // (optioneel) HMAC-check
    const signature = req.headers['x-pinless-signature'];
    const timestamp = req.headers['x-pinless-timestamp'];
    if (signature && timestamp) {
      const ok = validateSignature(rawBody, signature, timestamp, process.env.PINLESS_HMAC_SECRET);
      if (!ok) return res.status(401).json({ error: 'Invalid signature' });
    }

    // Test ping
    if (req.body?.test === 'test') return res.status(200).json({ test: true });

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

    const { data } = await axios.post(url, payload, { headers });

// BELANGRIJK: vlakke response voor Daily
    return res.status(200).json({
      dailyRoom: data.dailyRoom,
      dailyToken: data.dailyToken,
      sessionId: data.sessionId,
    });

  } catch (err) {
    const status = err?.response?.status || 500;
    const detail = err?.response?.data || { error: err.message };
    return res.status(status).json(detail);
  }
}

// BodyParser config (Next 13/14 pages router)
export const config = {
  api: { bodyParser: { sizeLimit: '1mb' } },
};