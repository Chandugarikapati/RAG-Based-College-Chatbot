import React, { useState } from 'react';
import { LogIn, UserPlus, ShieldAlert, Sparkles } from 'lucide-react';
import { API_BASE } from '../apiConfig.js';

export default function AuthModal({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('student');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const endpoint = isRegister ? `${API_BASE}/api/auth/register` : `${API_BASE}/api/auth/login`;
    const payload = isRegister ? { email, password, name, role } : { email, password };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      localStorage.setItem('rag_token', data.token);
      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillQuickAccount = (quickEmail, quickPass) => {
    setEmail(quickEmail);
    setPassword(quickPass);
    setIsRegister(false);
    setError(null);
  };

  return (
    <div className="modal-overlay">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <img src="/logo.png" alt="College Logo" style={{ width: '64px', height: '64px', borderRadius: '16px', objectFit: 'cover', margin: '0 auto 0.75rem auto', display: 'block', boxShadow: '0 4px 15px rgba(79,70,229,0.25)' }} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {isRegister ? 'Create College Account' : 'Welcome Back'}
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Access grounded RAG college assistant & document portal
          </p>
        </div>

        {error && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: '8px', color: '#fca5a5', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Ananya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label>College Email Address</label>
            <input
              type="email"
              className="input-field"
              placeholder="e.g. student@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <div className="form-group">
              <label>Account Role</label>
              <select className="input-field" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="student">Student Account</option>
                <option value="admin">Administrator Account</option>
              </select>
            </div>
          )}

          <button type="submit" className="btn-btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }} disabled={loading}>
            {loading ? 'Authenticating...' : isRegister ? 'Register Account' : 'Log In'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {isRegister ? 'Already have an account? ' : "Don't have an account? "}
          <button
            style={{ background: 'none', border: 'none', color: '#818cf8', fontWeight: 600, cursor: 'pointer' }}
            onClick={() => {
              setIsRegister(!isRegister);
              setError(null);
            }}
          >
            {isRegister ? 'Log In' : 'Register Now'}
          </button>
        </div>

        {/* Quick Demo Logins Box */}
        <div className="quick-accounts-box">
          <div className="quick-accounts-title">⚡ Instant Demo Credentials</div>
          <div className="quick-buttons">
            <button
              type="button"
              className="btn-btn btn-secondary"
              style={{ flex: 1, fontSize: '0.78rem', padding: '0.4rem 0.6rem' }}
              onClick={() => fillQuickAccount('student@college.edu', 'student123')}
            >
              🎓 Student Demo
            </button>
            <button
              type="button"
              className="btn-btn btn-secondary"
              style={{ flex: 1, fontSize: '0.78rem', padding: '0.4rem 0.6rem' }}
              onClick={() => fillQuickAccount('admin@college.edu', 'admin123')}
            >
              🔑 Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
