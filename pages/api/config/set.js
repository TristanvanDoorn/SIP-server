import { createClient } from '@supabase/supabase-js';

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

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: 'Supabase not configured',
      hasUrl: !!supabaseUrl,
      hasKey: !!supabaseKey,
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data, error } = await supabase
      .from('config')
      .update({ value: agent_name.trim(), updated_at: new Date().toISOString() })
      .eq('key', 'agent_name')
      .select();

    if (error) {
      return res.status(500).json({ error: 'Supabase error', details: error.message, code: error.code });
    }

    return res.status(200).json({ success: true, agent_name: agent_name.trim(), data });
  } catch (error) {
    return res.status(500).json({ error: 'Unexpected error', details: error.message, stack: error.stack });
  }
}
