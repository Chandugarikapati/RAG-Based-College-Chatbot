import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import db from '../db/database.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.middleware.js';
import { processDocumentPipeline } from '../services/document.service.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${uuidv4().slice(0, 8)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB limit
  fileFilter: (req, file, cb) => {
    const allowedExts = ['.pdf', '.docx', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, and TXT files are permitted.'));
    }
  },
});

const router = express.Router();

// Upload document (Admin only)
router.post('/upload', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No document file uploaded' });
    }

    const { title, category, department, version } = req.body;
    const documentId = uuidv4();

    const docTitle = title || req.file.originalname;
    const docCategory = category || 'general';
    const docDepartment = department || 'General';
    const docVersion = version || '1.0';

    db.prepare(`
      INSERT INTO documents (
        id, title, category, department, version, file_name, file_path, file_type, file_size, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploaded')
    `).run(
      documentId,
      docTitle,
      docCategory,
      docDepartment,
      docVersion,
      req.file.originalname,
      req.file.path,
      req.file.mimetype,
      req.file.size
    );

    // Trigger async processing pipeline
    processDocumentPipeline(documentId).catch((err) => {
      console.error(`Background ingestion pipeline error for ${documentId}:`, err);
    });

    const createdDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);

    res.status(201).json({
      message: 'Document uploaded and processing job initiated',
      document: createdDoc,
    });
  } catch (err) {
    console.error('Document upload error:', err);
    res.status(500).json({ error: err.message || 'Failed to upload document' });
  }
});

// List all documents (Authenticated users)
router.get('/', authenticateToken, (req, res) => {
  try {
    const { category, status } = req.query;
    let sql = `
      SELECT 
        d.*,
        COUNT(c.id) AS chunk_count
      FROM documents d
      LEFT JOIN document_chunks c ON d.id = c.document_id
    `;
    const params = [];
    const conditions = [];

    if (category) {
      conditions.push('d.category = ?');
      params.push(category);
    }
    if (status) {
      conditions.push('d.status = ?');
      params.push(status);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' GROUP BY d.id ORDER BY d.uploaded_at DESC';

    const docs = db.prepare(sql).all(...params);
    res.json({ documents: docs });
  } catch (err) {
    console.error('List documents error:', err);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
});

// Get document detail and chunks (Admin only)
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const chunks = db
      .prepare('SELECT id, chunk_index, page_number, section_title, char_count, content FROM document_chunks WHERE document_id = ? ORDER BY chunk_index ASC')
      .all(req.params.id);

    res.json({ document: doc, chunks });
  } catch (err) {
    console.error('Get document detail error:', err);
    res.status(500).json({ error: 'Failed to retrieve document details' });
  }
});

// Reprocess document pipeline (Admin only)
router.post('/:id/reprocess', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const doc = db.prepare('SELECT id FROM documents WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    processDocumentPipeline(req.params.id).catch((err) => console.error(err));

    res.json({ message: 'Document reprocessing initiated' });
  } catch (err) {
    console.error('Reprocess error:', err);
    res.status(500).json({ error: 'Failed to trigger reprocessing' });
  }
});

// Delete document (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    // Remove file from disk
    if (fs.existsSync(doc.file_path)) {
      try {
        fs.unlinkSync(doc.file_path);
      } catch (e) {
        console.warn('File unlink warning:', e);
      }
    }

    db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);

    res.json({ message: 'Document deleted successfully' });
  } catch (err) {
    console.error('Delete document error:', err);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// Download original document
router.get('/:id/download', authenticateToken, (req, res) => {
  try {
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!doc || !fs.existsSync(doc.file_path)) {
      return res.status(404).json({ error: 'Document file not found' });
    }
    res.download(doc.file_path, doc.file_name);
  } catch (err) {
    res.status(500).json({ error: 'Download failed' });
  }
});

export default router;
