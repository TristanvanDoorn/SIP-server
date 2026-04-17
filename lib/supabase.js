import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://cxtdzrxilbvjyqirszpn.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY;

let supabase = null;

function getSupabase() {
  if (!supabase && supabaseKey) {
    supabase = createClient(supabaseUrl, supabaseKey);
  }
  return supabase;
}

export async function getAgentName() {
  const client = getSupabase();
  if (!client) {
    return process.env.AGENT_NAME || 'my-first-agent';
  }

  try {
    const { data, error } = await client
      .from('config')
      .select('value')
      .eq('key', 'agent_name')
      .single();

    if (error || !data) {
      return process.env.AGENT_NAME || 'my-first-agent';
    }
    return data.value;
  } catch {
    return process.env.AGENT_NAME || 'my-first-agent';
  }
}

export async function setAgentName(name) {
  const client = getSupabase();
  if (!client) throw new Error('Supabase not configured');

  const { error } = await client
    .from('config')
    .update({ value: name, updated_at: new Date().toISOString() })
    .eq('key', 'agent_name');

  if (error) throw error;
}

export default getSupabase;
