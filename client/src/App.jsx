import React, { useState, useEffect } from 'react';
import { MessageSquare, Database, Sparkles, LogOut, ShieldCheck, User } from 'lucide-react';
import AuthModal from './components/AuthModal.jsx';
import ChatInterface from './components/ChatInterface.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import RagEvaluator from './components/RagEvaluator.jsx';
import { API_BASE } from './apiConfig.js';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('rag_token') || null);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat', 'admin', 'eval'
  const [loadingUser, setLoadingUser] = useState(true);

  const fetchCurrentUser = async (authToken) => {
    try {
      setLoadingUser(true);
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
      } else {
        localStorage.removeItem('rag_token');
        setToken(null);
      }
    } catch (err) {
      console.error(err);
      setToken(null);
    } finally {
      setLoadingUser(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchCurrentUser(token);
    } else {
      setLoadingUser(false);
    }
  }, [token]);

  const handleLoginSuccess = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    if (userData.role === 'admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('chat');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('rag_token');
    setToken(null);
    setUser(null);
  };

  if (!token || !user) {
    return <AuthModal onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-wrapper">
      {/* Top Navbar */}
      <header className="navbar">
        <div className="brand-section">
          <img src="/logo.png" alt="College Logo" style={{ width: '42px', height: '42px', borderRadius: '10px', objectFit: 'cover', boxShadow: '0 2px 8px rgba(79,70,229,0.2)' }} />
          <div>
            <span className="brand-title">College RAG AI</span>
            <span className="brand-badge" style={{ marginLeft: '0.5rem' }}>Grounded AI</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <nav className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={16} />
            <span>Student Chat</span>
          </button>

          {user.role === 'admin' && (
            <>
              <button
                className={`nav-tab ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveTab('admin')}
              >
                <Database size={16} />
                <span>Admin Portal</span>
              </button>

              <button
                className={`nav-tab ${activeTab === 'eval' ? 'active' : ''}`}
                onClick={() => setActiveTab('eval')}
              >
                <ShieldCheck size={16} />
                <span>RAG Benchmark</span>
              </button>
            </>
          )}
        </nav>

        {/* User Profile & Logout */}
        <div className="user-profile-controls">
          <div className="user-pill">
            <User size={14} color="#818cf8" />
            <span style={{ fontWeight: 600 }}>{user.name}</span>
            <span className={`role-tag ${user.role}`}>{user.role}</span>
          </div>

          <button className="btn-btn btn-secondary" onClick={handleLogout} style={{ padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}>
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <main className="main-content">
        {activeTab === 'chat' && <ChatInterface token={token} />}
        {activeTab === 'admin' && user.role === 'admin' && <AdminDashboard token={token} />}
        {activeTab === 'eval' && user.role === 'admin' && <RagEvaluator token={token} />}
      </main>
    </div>
  );
}
