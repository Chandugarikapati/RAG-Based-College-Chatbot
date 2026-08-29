import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquarePlus,
  Send,
  BookOpen,
  FileText,
  ThumbsUp,
  ThumbsDown,
  Check,
  Sparkles,
  Search,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
} from 'lucide-react';
import { API_BASE } from '../apiConfig.js';

export default function ChatInterface({ token }) {
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [ragStep, setRagStep] = useState(''); // RAG status step description
  const [expandedSources, setExpandedSources] = useState({});
  const [feedbackSent, setFeedbackSent] = useState({});

  const messagesEndRef = useRef(null);

  const fetchConversations = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/chat/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(data.conversations || []);
        if (!activeConvId && data.conversations.length > 0) {
          setActiveConvId(data.conversations[0].id);
        }
      }
    } catch (err) {
      console.error('Fetch conversations error:', err);
    }
  };

  const fetchMessages = async (convId) => {
    if (!convId) return;
    try {
      const res = await fetch(`${API_BASE}/api/chat/conversations/${convId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages || []);
      }
    } catch (err) {
      console.error('Fetch messages error:', err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (activeConvId) {
      fetchMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, ragStep]);

  const createNewChat = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/chat/conversations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: 'New College Inquiry' }),
      });
      const data = await res.json();
      if (res.ok) {
        setConversations([data.conversation, ...conversations]);
        setActiveConvId(data.conversation.id);
        setMessages([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteChat = async (convId, e) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${API_BASE}/api/chat/conversations/${convId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const remaining = conversations.filter((c) => c.id !== convId);
        setConversations(remaining);
        if (activeConvId === convId) {
          setActiveConvId(remaining.length > 0 ? remaining[0].id : null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendMessage = async (textToSend = null) => {
    const query = (textToSend || inputQuery).trim();
    if (!query || loading) return;

    setInputQuery('');
    setLoading(true);
    setRagStep('Embedding question vector...');

    // Optimistic User Message
    const tempUserMsg = { id: `temp-${Date.now()}`, sender: 'user', content: query };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      setTimeout(() => setRagStep('Searching college vector database...'), 300);
      setTimeout(() => setRagStep('Constructing grounded context & evaluating threshold...'), 600);

      const res = await fetch(`${API_BASE}/api/chat/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId: activeConvId,
          question: query,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'RAG query failed');

      if (!activeConvId) {
        setActiveConvId(data.conversationId);
        fetchConversations();
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserMsg.id),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch (err) {
      console.error('Chat error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          content: 'An error occurred while connecting to the college knowledge base.',
          sources: [],
          is_insufficient: 1,
        },
      ]);
    } finally {
      setLoading(false);
      setRagStep('');
    }
  };

  const handleFeedback = async (messageId, rating) => {
    try {
      await fetch(`${API_BASE}/api/chat/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId, rating }),
      });
      setFeedbackSent((prev) => ({ ...prev, [messageId]: rating }));
    } catch (err) {
      console.error(err);
    }
  };

  const toggleSources = (msgId) => {
    setExpandedSources((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const suggestedQuestions = [
    'What is the annual tuition fee for B.Tech CSE?',
    'What is the minimum attendance required for SEE exams?',
    'What are the night curfew timings for hostels?',
    'What is the fee for supplementary exams?',
  ];

  return (
    <div className="chat-container">
      {/* Sidebar - Conversations */}
      <div className="chat-sidebar">
        <button className="btn-btn btn-primary" onClick={createNewChat} style={{ width: '100%', marginBottom: '1rem', justifyContent: 'center' }}>
          <MessageSquarePlus size={18} />
          <span>New Inquiry</span>
        </button>

        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
          Recent Conversations
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {conversations.length === 0 ? (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-dim)', textAlign: 'center', marginTop: '2rem' }}>
              No previous chats
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setActiveConvId(conv.id)}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: activeConvId === conv.id ? 'var(--bg-tertiary)' : 'transparent',
                  border: activeConvId === conv.id ? '1px solid var(--border-focus)' : '1px solid transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
                  <FileText size={16} color={activeConvId === conv.id ? '#818cf8' : '#9ca3af'} />
                  <span style={{ fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: activeConvId === conv.id ? 'var(--accent-primary)' : 'var(--text-main)', fontWeight: activeConvId === conv.id ? 700 : 500 }}>
                    {conv.title}
                  </span>
                </div>
                <button
                  onClick={(e) => deleteChat(conv.id, e)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '2px' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="chat-main">
        {/* Messages List */}
        <div className="messages-list">
          {messages.length === 0 && !loading && (
            <div style={{ margin: 'auto', textAlign: 'center', maxWidth: '540px' }}>
              <img src="/logo.png" alt="College Logo" style={{ width: '72px', height: '72px', borderRadius: '18px', objectFit: 'cover', margin: '0 auto 1rem auto', display: 'block', boxShadow: '0 6px 20px rgba(79,70,229,0.25)' }} />
              <h2 style={{ fontSize: '1.6rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                College Information Assistant
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Ask questions about fees, academic regulations, hostel guidelines, or official policies. Answers are strictly grounded in retrieved college documents.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', textAlign: 'left' }}>
                {suggestedQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSendMessage(q)}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #c7d2fe',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.85rem 1rem',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      color: '#3730a3',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--accent-primary)')}
                    onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border-subtle)')}
                  >
                    💬 "{q}"
                  </div>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`message-row ${msg.sender}`}>
              <div className={`avatar ${msg.sender}`}>
                {msg.sender === 'assistant' ? <img src="/logo.png" alt="AI" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} /> : 'U'}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="message-bubble">
                  {msg.is_insufficient ? (
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', color: '#fca5a5' }}>
                      <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <strong>Information Not Available:</strong>
                        <p style={{ marginTop: '0.2rem', color: 'var(--text-main)' }}>{msg.content}</p>
                      </div>
                    </div>
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                  )}
                </div>

                {/* Sources & Citations Section */}
                {msg.sender === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="citations-wrapper">
                    <button
                      onClick={() => toggleSources(msg.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-cyan)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        cursor: 'pointer',
                      }}
                    >
                      <BookOpen size={14} />
                      <span>{msg.sources.length} Grounded Source Citation(s)</span>
                      {expandedSources[msg.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {expandedSources[msg.id] && (
                      <div style={{ marginTop: '0.5rem' }}>
                        {msg.sources.map((src, sIdx) => (
                          <div key={sIdx} className="citation-card">
                            <div className="citation-title">📄 {src.documentTitle}</div>
                            <div className="citation-meta">
                              <span>Page: {src.pageNumber}</span>
                              <span>Section: {src.sectionTitle}</span>
                              <span>Similarity Score: {(src.similarity * 100).toFixed(1)}%</span>
                            </div>
                            {src.snippet && (
                              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.3rem', fontStyle: 'italic' }}>
                                "{src.snippet}"
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Feedback rating controls */}
                {msg.sender === 'assistant' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                    <span>Was this grounded answer helpful?</span>
                    <button
                      onClick={() => handleFeedback(msg.id, 1)}
                      style={{
                        background: feedbackSent[msg.id] === 1 ? 'rgba(16,185,129,0.2)' : 'none',
                        border: 'none',
                        color: feedbackSent[msg.id] === 1 ? '#6ee7b7' : 'var(--text-dim)',
                        cursor: 'pointer',
                        padding: '2px 4px',
                        borderRadius: '4px',
                      }}
                    >
                      <ThumbsUp size={14} />
                    </button>
                    <button
                      onClick={() => handleFeedback(msg.id, -1)}
                      style={{
                        background: feedbackSent[msg.id] === -1 ? 'rgba(244,63,94,0.2)' : 'none',
                        border: 'none',
                        color: feedbackSent[msg.id] === -1 ? '#fda4af' : 'var(--text-dim)',
                        cursor: 'pointer',
                        padding: '2px 4px',
                        borderRadius: '4px',
                      }}
                    >
                      <ThumbsDown size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="message-row assistant">
              <div className="avatar assistant">
                <Sparkles size={18} />
              </div>
              <div className="message-bubble" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-muted)' }}>
                <Search className="animate-spin" size={16} color="#818cf8" />
                <span>{ragStep || 'Retrieving college knowledge base...'}</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="chat-input-area">
          <form className="chat-input-form" onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}>
            <input
              type="text"
              className="input-field"
              placeholder="Ask a question about fees, regulations, hostel rules, or scholarships..."
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn-btn btn-primary" disabled={loading || !inputQuery.trim()}>
              <Send size={16} />
              <span>Ask</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
