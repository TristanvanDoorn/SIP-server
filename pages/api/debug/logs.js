// Simple in-memory log storage for debugging
// WARNING: Only use this for development/debugging!

const logs = [];
const MAX_LOGS = 100;

// Helper to add logs
export function addLog(type, message, data) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    type,
    message,
    data,
  };
  
  logs.unshift(logEntry); // Add to beginning
  if (logs.length > MAX_LOGS) {
    logs.pop(); // Remove oldest
  }
}

export default function handler(req, res) {
  // Check for simple auth (add your own secret)
  const debugKey = req.headers['x-debug-key'] || req.query.key;
  const expectedKey = process.env.DEBUG_KEY || 'your-secret-debug-key';
  
  if (debugKey !== expectedKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  if (req.method === 'GET') {
    // Return logs
    return res.status(200).json({
      logs,
      count: logs.length,
      maxLogs: MAX_LOGS,
    });
  } else if (req.method === 'DELETE') {
    // Clear logs
    logs.length = 0;
    return res.status(200).json({ message: 'Logs cleared' });
  }
  
  return res.status(405).json({ error: 'Method not allowed' });
}
