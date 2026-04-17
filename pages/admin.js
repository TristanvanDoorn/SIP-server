import { useState, useEffect } from 'react';

export default function Admin() {
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [newName, setNewName] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const headers = { 'x-admin-password': password, 'Content-Type': 'application/json' };

  async function login(e) {
    e.preventDefault();
    setLoading(true);
    setStatus('');
    try {
      const res = await fetch('/api/config/get', { headers: { 'x-admin-password': password } });
      if (!res.ok) {
        setStatus('Verkeerd wachtwoord');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setAgentName(data.agent_name);
      setNewName(data.agent_name);
      setLoggedIn(true);
    } catch {
      setStatus('Verbindingsfout');
    }
    setLoading(false);
  }

  async function save(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setStatus('');
    try {
      const res = await fetch('/api/config/set', {
        method: 'POST',
        headers,
        body: JSON.stringify({ agent_name: newName.trim() }),
      });
      if (!res.ok) {
        setStatus('Opslaan mislukt');
        setLoading(false);
        return;
      }
      setAgentName(newName.trim());
      setStatus('Opgeslagen!');
    } catch {
      setStatus('Verbindingsfout');
    }
    setLoading(false);
  }

  if (!loggedIn) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>SIP Server Admin</h1>
          <form onSubmit={login}>
            <input
              type="password"
              placeholder="Wachtwoord"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              autoFocus
            />
            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? 'Laden...' : 'Inloggen'}
            </button>
          </form>
          {status && <p style={styles.error}>{status}</p>}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>SIP Server Admin</h1>
        <p style={styles.label}>Huidige agent:</p>
        <p style={styles.current}>{agentName}</p>
        <form onSubmit={save}>
          <label style={styles.label}>Nieuwe agent naam:</label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={styles.input}
          />
          <button type="submit" disabled={loading || newName.trim() === agentName} style={styles.button}>
            {loading ? 'Opslaan...' : 'Opslaan'}
          </button>
        </form>
        {status && <p style={status === 'Opgeslagen!' ? styles.success : styles.error}>{status}</p>}
        <button onClick={() => { setLoggedIn(false); setPassword(''); }} style={styles.logout}>
          Uitloggen
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0a',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  card: {
    background: '#1a1a1a',
    padding: '2rem',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '400px',
    border: '1px solid #333',
  },
  title: {
    color: '#fff',
    fontSize: '1.5rem',
    marginBottom: '1.5rem',
    textAlign: 'center',
  },
  label: {
    color: '#999',
    fontSize: '0.875rem',
    display: 'block',
    marginBottom: '0.5rem',
  },
  current: {
    color: '#4ade80',
    fontSize: '1.125rem',
    fontWeight: 600,
    marginBottom: '1.5rem',
    fontFamily: 'monospace',
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    borderRadius: '8px',
    border: '1px solid #333',
    background: '#0a0a0a',
    color: '#fff',
    fontSize: '1rem',
    marginBottom: '1rem',
    boxSizing: 'border-box',
  },
  button: {
    width: '100%',
    padding: '0.75rem',
    borderRadius: '8px',
    border: 'none',
    background: '#3b82f6',
    color: '#fff',
    fontSize: '1rem',
    cursor: 'pointer',
    fontWeight: 600,
  },
  logout: {
    width: '100%',
    padding: '0.5rem',
    borderRadius: '8px',
    border: '1px solid #333',
    background: 'transparent',
    color: '#999',
    fontSize: '0.875rem',
    cursor: 'pointer',
    marginTop: '1rem',
  },
  error: { color: '#f87171', textAlign: 'center', marginTop: '1rem' },
  success: { color: '#4ade80', textAlign: 'center', marginTop: '1rem' },
};
