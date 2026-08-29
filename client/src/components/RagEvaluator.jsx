import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, ShieldCheck, Target, Award, RefreshCw, Zap } from 'lucide-react';
import { API_BASE } from '../apiConfig.js';

export default function RagEvaluator({ token }) {
  const [report, setReport] = useState(null);
  const [running, setRunning] = useState(false);

  const runEvaluation = async () => {
    setRunning(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/eval`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setReport(data.report);
      }
    } catch (err) {
      console.error('Eval error:', err);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="eval-container">
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.4rem', background: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          RAG Pipeline Quality & Hallucination Benchmark
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', maxWidth: '650px', margin: '0 auto' }}>
          Evaluate document retrieval precision, citation accuracy, and verify that the LLM strictly refuses to hallucinate when questions are out of scope.
        </p>

        <button
          className="btn-btn btn-primary"
          onClick={runEvaluation}
          disabled={running}
          style={{ margin: '1.25rem auto 0 auto', padding: '0.75rem 1.5rem', fontSize: '1rem' }}
        >
          {running ? <RefreshCw className="animate-spin" size={20} /> : <Play size={20} />}
          <span>{running ? 'Running Benchmark Test Suite...' : 'Execute RAG Benchmark Suite'}</span>
        </button>
      </div>

      {report && (
        <>
          {/* Metrics Overview Cards */}
          <div className="metrics-grid" style={{ marginBottom: '2rem' }}>
            <div className="metric-card" style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(168,85,247,0.2) 100%)', border: '1px solid rgba(99,102,241,0.4)' }}>
              <div className="metric-icon" style={{ background: 'var(--accent-gradient)', color: 'white' }}>
                <Award size={26} />
              </div>
              <div>
                <div className="metric-value" style={{ color: '#ffffff' }}>{report.summary.overallScore}</div>
                <div className="metric-label" style={{ color: '#c7d2fe' }}>Overall RAG Quality Score</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon" style={{ color: '#67e8f9' }}>
                <Target size={24} />
              </div>
              <div>
                <div className="metric-value">{report.summary.retrievalPrecision}</div>
                <div className="metric-label">Retrieval Precision</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon" style={{ background: 'rgba(16,185,129,0.15)', color: '#6ee7b7' }}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <div className="metric-value" style={{ color: '#6ee7b7' }}>{report.summary.hallucinationRefusalRate}</div>
                <div className="metric-label">Hallucination Refusal Rate</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon" style={{ color: '#fcd34d' }}>
                <Zap size={24} />
              </div>
              <div>
                <div className="metric-value">{report.summary.citationAccuracy}</div>
                <div className="metric-label">Citation Accuracy</div>
              </div>
            </div>
          </div>

          {/* Test Breakdown Cards */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
              Benchmark Test Execution Log ({report.details.length} Test Cases)
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {report.details.map((test) => (
                <div
                  key={test.id}
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-primary)',
                    border: `1px solid ${test.passed ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.3)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {test.passed ? (
                        <CheckCircle size={18} color="#6ee7b7" />
                      ) : (
                        <XCircle size={18} color="#fda4af" />
                      )}
                      <span style={{ fontWeight: 600, fontSize: '0.92rem', color: '#f3f4f6' }}>
                        {test.query}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          background: test.type === 'in_scope' ? 'rgba(99,102,241,0.2)' : 'rgba(245,158,11,0.2)',
                          color: test.type === 'in_scope' ? '#a5b4fc' : '#fcd34d',
                        }}
                      >
                        {test.type.replace('_', ' ')}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                        {test.latencyMs} ms
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '1.6rem' }}>
                    {test.answerSnippet}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
