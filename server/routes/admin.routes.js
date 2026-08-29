import express from 'express';
import db from '../db/database.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.middleware.js';
import { runRagEvaluationBenchmark } from '../services/eval.service.js';

const router = express.Router();

// Get system analytics (Admin only)
router.get('/analytics', authenticateToken, requireAdmin, (req, res) => {
  try {
    const totalDocs = db.prepare('SELECT COUNT(*) as count FROM documents').get().count;
    const completedDocs = db.prepare("SELECT COUNT(*) as count FROM documents WHERE status = 'completed'").get().count;
    const processingDocs = db.prepare("SELECT COUNT(*) as count FROM documents WHERE status = 'processing'").get().count;
    const failedDocs = db.prepare("SELECT COUNT(*) as count FROM documents WHERE status = 'failed'").get().count;

    const totalChunks = db.prepare('SELECT COUNT(*) as count FROM document_chunks').get().count;
    const totalQueries = db.prepare("SELECT COUNT(*) as count FROM messages WHERE sender = 'user'").get().count;
    const insufficientQueries = db.prepare("SELECT COUNT(*) as count FROM messages WHERE sender = 'assistant' AND is_insufficient = 1").get().count;

    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;

    const positiveFeedback = db.prepare('SELECT COUNT(*) as count FROM feedback WHERE rating = 1').get().count;
    const negativeFeedback = db.prepare('SELECT COUNT(*) as count FROM feedback WHERE rating = -1').get().count;

    // Categories breakdown
    const categories = db.prepare('SELECT category, COUNT(*) as count FROM documents GROUP BY category').all();

    res.json({
      analytics: {
        documents: {
          total: totalDocs,
          completed: completedDocs,
          processing: processingDocs,
          failed: failedDocs,
        },
        vectorStore: {
          totalChunks,
        },
        activity: {
          totalQueries,
          insufficientQueries,
          groundedQueryRate: totalQueries > 0 ? `${Math.round(((totalQueries - insufficientQueries) / totalQueries) * 100)}%` : '100%',
          totalUsers,
        },
        feedback: {
          positive: positiveFeedback,
          negative: negativeFeedback,
        },
        categories,
      },
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to compute analytics' });
  }
});

// Run RAG Evaluation Benchmark Suite (Admin only)
router.post('/eval', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const report = await runRagEvaluationBenchmark();
    res.json({ report });
  } catch (err) {
    console.error('Evaluation run error:', err);
    res.status(500).json({ error: 'Failed to execute evaluation suite' });
  }
});

export default router;
