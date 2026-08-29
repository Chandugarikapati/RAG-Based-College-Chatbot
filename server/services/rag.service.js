import db from '../db/database.js';
import { generateEmbedding, cosineSimilarity } from './embedding.service.js';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Perform Semantic Similarity Search over Vector Database
 */
export async function retrieveRelevantChunks(query, categoryFilter = null, departmentFilter = null) {
  const queryEmbedding = await generateEmbedding(query);
  const threshold = parseFloat(process.env.SIMILARITY_THRESHOLD || '0.35');
  const topK = parseInt(process.env.TOP_K || '5', 10);

  // Fetch all chunks from completed documents
  let sql = `
    SELECT 
      c.id AS chunk_id,
      c.document_id,
      c.chunk_index,
      c.content,
      c.embedding_json,
      c.page_number,
      c.section_title,
      d.title AS doc_title,
      d.category AS doc_category,
      d.department AS doc_department,
      d.file_name
    FROM document_chunks c
    JOIN documents d ON c.document_id = d.id
    WHERE d.status = 'completed'
  `;

  const params = [];
  if (categoryFilter) {
    sql += ` AND d.category = ?`;
    params.push(categoryFilter);
  }
  if (departmentFilter) {
    sql += ` AND d.department = ?`;
    params.push(departmentFilter);
  }

  const rows = db.prepare(sql).all(...params);

  const scoredChunks = [];

  for (const row of rows) {
    let chunkEmbedding = [];
    try {
      chunkEmbedding = JSON.parse(row.embedding_json);
    } catch (e) {
      continue;
    }

    const similarity = cosineSimilarity(queryEmbedding, chunkEmbedding);

    if (similarity >= threshold) {
      scoredChunks.push({
        chunkId: row.chunk_id,
        documentId: row.document_id,
        documentTitle: row.doc_title,
        category: row.doc_category,
        department: row.doc_department,
        fileName: row.file_name,
        pageNumber: row.page_number || 1,
        sectionTitle: row.section_title || 'General',
        content: row.content,
        similarity: parseFloat(similarity.toFixed(4)),
      });
    }
  }

  // Sort descending by similarity
  scoredChunks.sort((a, b) => b.similarity - a.similarity);

  // Return Top K
  return scoredChunks.slice(0, topK);
}

/**
 * Call External LLM (Gemini or OpenAI) with Grounded Context
 */
async function callLLMWithContext(query, contextString, conversationHistory = []) {
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const openaiApiKey = process.env.OPENAI_API_KEY;

  const systemPrompt = `You are the official AI College Information Assistant. Your job is to answer student questions ACCURATELY and ONLY using the provided college document context.

CRITICAL GROUNDING RULES:
1. Answer ONLY using the facts present in the RETRIEVED COLLEGE DOCUMENTS below.
2. DO NOT make up or assume any dates, fees, rules, course requirements, or guidelines.
3. If the context does not explicitly contain enough information to answer the question, reply EXACTLY with:
   "Reliable information about this topic could not be found in the current college knowledge base."
4. Be polite, clear, structured, and cite document names or sections when referencing specific facts.

RETRIEVED COLLEGE DOCUMENTS CONTEXT:
${contextString}`;

  if (geminiApiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              { role: 'user', parts: [{ text: systemPrompt + `\n\nUSER QUESTION: ${query}` }] },
            ],
          }),
        }
      );
      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text.trim();
      }
    } catch (err) {
      console.warn('Gemini LLM call failed, switching to local grounded synthesizer:', err.message);
    }
  }

  if (openaiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query },
          ],
          temperature: 0.2,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) return text.trim();
      }
    } catch (err) {
      console.warn('OpenAI LLM call failed, switching to local grounded synthesizer:', err.message);
    }
  }

  // Built-in Grounded Local Synthesizer: Synthesizes direct answer from retrieved context
  return generateLocalGroundedAnswer(query, contextString);
}

/**
 * Local Grounded Response Synthesizer (Ensures 100% working application without external API keys)
 */
function generateLocalGroundedAnswer(query, contextString) {
  if (!contextString || contextString.trim().length === 0) {
    return 'Reliable information about this topic could not be found in the current college knowledge base.';
  }

  // Extract key lines matching query keywords
  const queryWords = query
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['what', 'where', 'when', 'how', 'is', 'the', 'for', 'are', 'about'].includes(w));

  const contextBlocks = contextString.split('\n\n---');
  const relevantParagraphs = [];

  for (const block of contextBlocks) {
    const lines = block.split('\n');
    let header = lines[0] || '';
    let body = lines.slice(1).join('\n');

    let matchCount = 0;
    for (const word of queryWords) {
      if (body.toLowerCase().includes(word)) matchCount++;
    }

    if (matchCount > 0) {
      relevantParagraphs.push({ header, body: body.trim() });
    }
  }

  if (relevantParagraphs.length === 0) {
    return 'Reliable information about this topic could not be found in the current college knowledge base.';
  }

  let answer = `Based on the official college documents:\n\n`;
  relevantParagraphs.forEach((item, idx) => {
    answer += `${idx + 1}. **${item.header.replace('[', '').replace(']', '')}**:\n${item.body}\n\n`;
  });

  return answer.trim();
}

/**
 * Full End-to-End RAG Pipeline Function
 */
export async function processRagQuery(query, conversationId = null, categoryFilter = null, departmentFilter = null) {
  // 1. Semantic Retrieval
  const chunks = await retrieveRelevantChunks(query, categoryFilter, departmentFilter);

  // 2. Check Insufficient Evidence
  if (!chunks || chunks.length === 0) {
    return {
      answer: 'Reliable information about this topic could not be found in the current college knowledge base.',
      sources: [],
      isInsufficient: true,
    };
  }

  // 3. RAG Context Construction
  let contextString = '';
  const sources = [];

  chunks.forEach((chunk, index) => {
    contextString += `[Source ${index + 1}: ${chunk.documentTitle} | Page: ${chunk.pageNumber} | Section: ${chunk.sectionTitle}]\n${chunk.content}\n\n---`;

    sources.push({
      documentId: chunk.documentId,
      documentTitle: chunk.documentTitle,
      category: chunk.category,
      department: chunk.department,
      pageNumber: chunk.pageNumber,
      sectionTitle: chunk.sectionTitle,
      snippet: chunk.content.slice(0, 180) + '...',
      similarity: chunk.similarity,
    });
  });

  // Fetch optional conversation history for context continuity
  let conversationHistory = [];
  if (conversationId) {
    const prevMessages = db
      .prepare(`SELECT sender, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 6`)
      .all(conversationId);
    conversationHistory = prevMessages;
  }

  // 4. Answer Generation via LLM / Grounded Engine
  const answer = await callLLMWithContext(query, contextString, conversationHistory);

  // 5. Final Grounded Check
  const isInsufficient = answer.includes('Reliable information about this topic could not be found');

  return {
    answer,
    sources: isInsufficient ? [] : sources,
    isInsufficient,
  };
}
