import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db/database.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
import { processRagQuery } from '../services/rag.service.js';

const router = express.Router();

// Get conversations list for authenticated user
router.get('/conversations', authenticateToken, (req, res) => {
  try {
    const convs = db
      .prepare(`
        SELECT c.*, COUNT(m.id) as message_count 
        FROM conversations c 
        LEFT JOIN messages m ON c.id = m.conversation_id 
        WHERE c.user_id = ? 
        GROUP BY c.id 
        ORDER BY c.updated_at DESC
      `)
      .all(req.user.id);

    res.json({ conversations: convs });
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Create new conversation
router.post('/conversations', authenticateToken, (req, res) => {
  try {
    const { title } = req.body;
    const convId = uuidv4();
    const convTitle = title || 'New College Inquiry';

    db.prepare('INSERT INTO conversations (id, user_id, title) VALUES (?, ?, ?)').run(convId, req.user.id, convTitle);

    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    res.status(201).json({ conversation: conv });
  } catch (err) {
    console.error('Create conversation error:', err);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

// Delete conversation
router.delete('/conversations/:id', authenticateToken, (req, res) => {
  try {
    const conv = db.prepare('SELECT id FROM conversations WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    db.prepare('DELETE FROM conversations WHERE id = ?').run(req.params.id);
    res.json({ message: 'Conversation deleted' });
  } catch (err) {
    console.error('Delete conversation error:', err);
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
});

// Get messages for a conversation
router.get('/conversations/:id/messages', authenticateToken, (req, res) => {
  try {
    const conv = db.prepare('SELECT id FROM conversations WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    const messages = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(req.params.id);

    const formatted = messages.map((msg) => ({
      ...msg,
      sources: msg.sources_json ? JSON.parse(msg.sources_json) : [],
    }));

    res.json({ messages: formatted });
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Send message & execute RAG search + generation
router.post('/messages', authenticateToken, async (req, res) => {
  try {
    const { conversationId, question, categoryFilter, departmentFilter } = req.body;

    if (!question || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question cannot be empty' });
    }

    let activeConvId = conversationId;

    // Create conversation automatically if not provided
    if (!activeConvId) {
      activeConvId = uuidv4();
      const generatedTitle = question.slice(0, 32) + (question.length > 32 ? '...' : '');
      db.prepare('INSERT INTO conversations (id, user_id, title) VALUES (?, ?, ?)').run(activeConvId, req.user.id, generatedTitle);
    } else {
      const conv = db.prepare('SELECT id FROM conversations WHERE id = ? AND user_id = ?').get(activeConvId, req.user.id);
      if (!conv) return res.status(404).json({ error: 'Conversation not found' });
    }

    // 1. Save User Question Message
    const userMsgId = uuidv4();
    db.prepare('INSERT INTO messages (id, conversation_id, sender, content) VALUES (?, ?, ?, ?)').run(
      userMsgId,
      activeConvId,
      'user',
      question.trim()
    );

    // 2. Process RAG Pipeline
    const ragResult = await processRagQuery(question.trim(), activeConvId, categoryFilter, departmentFilter);

    // 3. Save Assistant Answer Message
    const assistantMsgId = uuidv4();
    db.prepare(`
      INSERT INTO messages (id, conversation_id, sender, content, sources_json, is_insufficient) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      assistantMsgId,
      activeConvId,
      'assistant',
      ragResult.answer,
      JSON.stringify(ragResult.sources || []),
      ragResult.isInsufficient ? 1 : 0
    );

    // Update conversation timestamp
    db.prepare('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(activeConvId);

    const userMessage = { id: userMsgId, conversation_id: activeConvId, sender: 'user', content: question.trim() };
    const assistantMessage = {
      id: assistantMsgId,
      conversation_id: activeConvId,
      sender: 'assistant',
      content: ragResult.answer,
      sources: ragResult.sources || [],
      is_insufficient: ragResult.isInsufficient ? 1 : 0,
    };

    res.status(201).json({
      conversationId: activeConvId,
      userMessage,
      assistantMessage,
    });
  } catch (err) {
    console.error('Chat message processing error:', err);
    res.status(500).json({ error: 'An error occurred while answering your question.' });
  }
});

// Submit feedback (rating & comments) for assistant message
router.post('/feedback', authenticateToken, (req, res) => {
  try {
    const { messageId, rating, comment } = req.body;

    if (!messageId || !rating) {
      return res.status(400).json({ error: 'Message ID and rating (+1 or -1) are required' });
    }

    const msg = db.prepare('SELECT id FROM messages WHERE id = ?').get(messageId);
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    const feedbackId = uuidv4();
    db.prepare('INSERT INTO feedback (id, user_id, message_id, rating, comment) VALUES (?, ?, ?, ?, ?)').run(
      feedbackId,
      req.user.id,
      messageId,
      rating > 0 ? 1 : -1,
      comment || null
    );

    res.status(201).json({ message: 'Feedback recorded successfully' });
  } catch (err) {
    console.error('Feedback error:', err);
    res.status(500).json({ error: 'Failed to record feedback' });
  }
});

export default router;
