import { setAgentName } from '../../../lib/supabase';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const password = req.headers['x-admin-password'];
  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { agent_name } = req.body;
  if (!agent_name || typeof agent_name !== 'string' || agent_name.trim().length === 0) {
    return res.status(400).json({ error: 'Invalid agent_name' });
  }

  try {
    await setAgentName(agent_name.trim());
    return res.status(200).json({ success: true, agent_name: agent_name.trim() });
  } catch (error) {
    console.error('Failed to update agent name:', error);
    return res.status(500).json({ error: 'Failed to update agent name', details: error.message || String(error) });
  }
}
