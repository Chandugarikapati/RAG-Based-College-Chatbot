import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  RefreshCw,
  Trash2,
  CheckCircle,
  AlertCircle,
  Database,
  BarChart3,
  Layers,
  Search,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import { API_BASE } from '../apiConfig.js';

export default function AdminDashboard({ token }) {
  const [analytics, setAnalytics] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Upload Form State
  const [uploadFile, setUploadFile] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('academics');
  const [department, setDepartment] = useState('Academic Affairs');
  const [version, setVersion] = useState('1.0');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState(null);

  // Chunk Inspector State
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [docChunks, setDocChunks] = useState([]);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, docsRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/analytics`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/documents`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const analyticsData = await analyticsRes.json();
      const docsData = await docsRes.json();

      if (analyticsRes.ok) setAnalytics(analyticsData.analytics);
      if (docsRes.ok) setDocuments(docsData.documents || []);
    } catch (err) {
      console.error('Fetch dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 8000); // Poll status updates
    return () => clearInterval(interval);
  }, []);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    setUploadMsg(null);

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('title', title);
    formData.append('category', category);
    formData.append('department', department);
    formData.append('version', version);

    try {
      const res = await fetch(`${API_BASE}/api/documents/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setUploadMsg({ type: 'success', text: 'Document uploaded successfully! Pipeline processing initiated.' });
      setUploadFile(null);
      setTitle('');
      fetchDashboardData();
    } catch (err) {
      setUploadMsg({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleReprocess = async (docId) => {
    try {
      await fetch(`${API_BASE}/api/documents/${docId}/reprocess`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchDashboardData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document and all vector chunks?')) return;
    try {
      await fetch(`${API_BASE}/api/documents/${docId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchDashboardData();
    } catch (err) {
      console.error(err);
    }
  };

  const inspectChunks = async (docId) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${docId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedDoc(data.document);
        setDocChunks(data.chunks);
        setInspectorOpen(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="admin-container">
      {/* Analytics Overview Cards */}
      <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <BarChart3 color="#818cf8" />
        <span>Knowledge Base Analytics & System Overview</span>
      </h2>

      {analytics && (
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-icon">
              <FileText size={24} />
            </div>
            <div>
              <div className="metric-value">{analytics.documents.total}</div>
              <div className="metric-label">Total Uploaded Documents</div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-icon" style={{ background: 'rgba(16,185,129,0.15)', color: '#6ee7b7' }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <div className="metric-value" style={{ color: '#6ee7b7' }}>{analytics.documents.completed}</div>
              <div className="metric-label">Ingested & Active</div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-icon" style={{ background: 'rgba(6,182,212,0.15)', color: '#67e8f9' }}>
              <Layers size={24} />
            </div>
            <div>
              <div className="metric-value">{analytics.vectorStore.totalChunks}</div>
              <div className="metric-label">Vector Chunks Stored</div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-icon" style={{ background: 'rgba(245,158,11,0.15)', color: '#fcd34d' }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="metric-value" style={{ color: '#fcd34d' }}>{analytics.activity.groundedQueryRate}</div>
              <div className="metric-label">Grounded Query Accuracy</div>
            </div>
          </div>
        </div>
      )}

      {/* Document Upload Section */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', marginBottom: '2rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Upload size={20} color="#818cf8" />
          <span>Upload Official College Document</span>
        </h3>

        {uploadMsg && (
          <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem', background: uploadMsg.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.15)', color: uploadMsg.type === 'success' ? '#6ee7b7' : '#fca5a5' }}>
            {uploadMsg.text}
          </div>
        )}

        <form onSubmit={handleUploadSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div className="form-group">
            <label>Document Title</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Admission Brochure 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Category</label>
            <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="academics">Academics & Examination</option>
              <option value="fees">Fees & Scholarships</option>
              <option value="hostel">Hostel & Housing</option>
              <option value="admissions">Admissions</option>
              <option value="placements">Placements</option>
              <option value="general">General Policies</option>
            </select>
          </div>

          <div className="form-group">
            <label>Department</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Student Welfare"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Version Tag</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. 2026.1"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Select Document File (PDF, DOCX, TXT - Max 25MB)</label>
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="input-field"
              onChange={(e) => setUploadFile(e.target.files[0])}
              required
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn-btn btn-primary" disabled={uploading}>
              {uploading ? <RefreshCw className="animate-spin" size={16} /> : <Upload size={16} />}
              <span>{uploading ? 'Processing Ingestion Pipeline...' : 'Upload & Start RAG Ingestion'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Document List Table */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Database size={20} color="#818cf8" />
          <span>Knowledge Base Document Registry</span>
        </h3>

        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Department</th>
              <th>Version</th>
              <th>Status</th>
              <th>Chunks</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-dim)' }}>
                  No documents uploaded yet.
                </td>
              </tr>
            ) : (
              documents.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <div style={{ fontWeight: 600, color: '#f3f4f6' }}>{doc.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{doc.file_name}</div>
                  </td>
                  <td><span style={{ textTransform: 'capitalize' }}>{doc.category}</span></td>
                  <td>{doc.department}</td>
                  <td>{doc.version}</td>
                  <td>
                    <span className={`status-badge ${doc.status}`}>{doc.status}</span>
                  </td>
                  <td>{doc.chunk_count} chunks</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        className="btn-btn btn-secondary"
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                        title="Inspect Chunks"
                        onClick={() => inspectChunks(doc.id)}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        className="btn-btn btn-secondary"
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                        title="Reprocess Pipeline"
                        onClick={() => handleReprocess(doc.id)}
                      >
                        <RefreshCw size={14} />
                      </button>
                      <button
                        className="btn-btn btn-danger"
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                        title="Delete Document"
                        onClick={() => handleDeleteDoc(doc.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Chunk Inspector Modal */}
      {inspectorOpen && selectedDoc && (
        <div className="modal-overlay">
          <div className="auth-card" style={{ maxWidth: '720px', width: '90%' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Inspect Vector Chunks: {selectedDoc.title}
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Showing {docChunks.length} chunk(s) generated by the text extraction and boundary-aware chunker.
            </p>

            <div style={{ maxHeight: '400px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {docChunks.map((chunk) => (
                <div key={chunk.id} className="citation-card" style={{ background: 'var(--bg-primary)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#a5b4fc' }}>
                    Chunk #{chunk.chunk_index + 1} | Page {chunk.page_number} | Section: {chunk.section_title}
                  </div>
                  <p style={{ fontSize: '0.82rem', marginTop: '0.3rem', whiteSpace: 'pre-wrap' }}>
                    {chunk.content}
                  </p>
                </div>
              ))}
            </div>

            <button
              className="btn-btn btn-secondary"
              style={{ width: '100%', marginTop: '1rem', justifyContent: 'center' }}
              onClick={() => setInspectorOpen(false)}
            >
              Close Inspector
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
