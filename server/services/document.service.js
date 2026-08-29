import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { v4 as uuidv4 } from 'uuid';
import db from '../db/database.js';
import { generateEmbedding } from './embedding.service.js';

/**
 * Extract raw text and structural page data from document
 */
export async function extractDocumentText(filePath, fileType) {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === '.pdf' || fileType === 'application/pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);

    // Extract pages if available
    const pages = [];
    const rawPages = pdfData.text.split(/\f|\n(?=Page \d+)/i);
    if (rawPages.length > 1) {
      rawPages.forEach((pg, index) => {
        pages.push({ pageNumber: index + 1, text: pg.trim() });
      });
    } else {
      pages.push({ pageNumber: 1, text: pdfData.text.trim() });
    }
    return { fullText: pdfData.text, pages };
  } else if (
    extension === '.docx' ||
    fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const dataBuffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer: dataBuffer });
    return {
      fullText: result.value,
      pages: [{ pageNumber: 1, text: result.value.trim() }],
    };
  } else {
    // Plain text or markdown
    const fullText = fs.readFileSync(filePath, 'utf-8');
    return {
      fullText,
      pages: [{ pageNumber: 1, text: fullText.trim() }],
    };
  }
}

/**
 * Intelligent Section & Paragraph-Aware Chunking Pipeline
 */
export function chunkText(fullText, pages = [], chunkSize = 500, overlap = 100) {
  const chunks = [];
  
  // Detect section headers (e.g. "Section 1.", "1. Overview", "## Heading", "Fee Structure:")
  const sections = fullText.split(/(?=\n#{1,4}\s|\n[A-Z0-9\.\-\s]{3,40}:\n|\n\d+\.\s+[A-Z])/);
  
  let chunkIndex = 0;

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sectionText = sections[sIdx].trim();
    if (!sectionText) continue;

    // Detect section title from first line
    const firstLine = sectionText.split('\n')[0].replace(/^#+\s*/, '').trim();
    const sectionTitle = firstLine.length < 60 ? firstLine : `Section ${sIdx + 1}`;

    // Split section into paragraphs
    const paragraphs = sectionText.split(/\n\s*\n/);
    let currentChunk = '';
    let currentStartChar = 0;

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx].trim();
      if (!para) continue;

      if ((currentChunk + '\n\n' + para).length <= chunkSize || currentChunk.length === 0) {
        currentChunk = currentChunk ? `${currentChunk}\n\n${para}` : para;
      } else {
        // Find approximate page number
        let pageNum = 1;
        for (const pg of pages) {
          if (pg.text && pg.text.includes(currentChunk.slice(0, 50))) {
            pageNum = pg.pageNumber;
            break;
          }
        }

        chunks.push({
          chunkIndex,
          content: currentChunk.trim(),
          pageNumber: pageNum,
          sectionTitle,
          charCount: currentChunk.trim().length,
        });
        chunkIndex++;

        // Add overlap from tail of previous chunk
        const overlapText = currentChunk.slice(Math.max(0, currentChunk.length - overlap));
        currentChunk = `${overlapText}\n\n${para}`;
      }
    }

    if (currentChunk.trim().length > 0) {
      let pageNum = 1;
      for (const pg of pages) {
        if (pg.text && pg.text.includes(currentChunk.slice(0, 50))) {
          pageNum = pg.pageNumber;
          break;
        }
      }
      chunks.push({
        chunkIndex,
        content: currentChunk.trim(),
        pageNumber: pageNum,
        sectionTitle,
        charCount: currentChunk.trim().length,
      });
      chunkIndex++;
    }
  }

  return chunks;
}

/**
 * Complete Pipeline: Process Document (Extract -> Chunk -> Embed -> Store)
 */
export async function processDocumentPipeline(documentId) {
  const doc = db.prepare(`SELECT * FROM documents WHERE id = ?`).get(documentId);
  if (!doc) throw new Error('Document not found');

  try {
    // 1. Mark as processing
    db.prepare(`UPDATE documents SET status = 'processing', updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(documentId);

    // 2. Extract Text
    const { fullText, pages } = await extractDocumentText(doc.file_path, doc.file_type);

    if (!fullText || fullText.trim().length === 0) {
      throw new Error('Extracted document text is empty');
    }

    // 3. Delete existing chunks if reprocessing
    db.prepare(`DELETE FROM document_chunks WHERE document_id = ?`).run(documentId);

    // 4. Intelligent Chunking
    const chunks = chunkText(fullText, pages, 600, 100);

    // 5. Embedding Generation & Vector DB Storage
    const insertStmt = db.prepare(`
      INSERT INTO document_chunks (
        id, document_id, chunk_index, content, embedding_json, page_number, section_title, char_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // First generate embeddings asynchronously
    const preparedChunks = [];
    for (const chunk of chunks) {
      const embedding = await generateEmbedding(chunk.content);
      preparedChunks.push({
        id: uuidv4(),
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embeddingJson: JSON.stringify(embedding),
        pageNumber: chunk.pageNumber,
        sectionTitle: chunk.sectionTitle,
        charCount: chunk.charCount,
      });
    }

    // Now insert in a synchronous SQLite transaction
    const insertMany = db.transaction((list) => {
      for (const chunk of list) {
        insertStmt.run(
          chunk.id,
          documentId,
          chunk.chunkIndex,
          chunk.content,
          chunk.embeddingJson,
          chunk.pageNumber,
          chunk.sectionTitle,
          chunk.charCount
        );
      }
    });

    insertMany(preparedChunks);

    // 6. Mark completed
    db.prepare(`
      UPDATE documents 
      SET status = 'completed', error_message = NULL, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(documentId);

    return { success: true, totalChunks: chunks.length };
  } catch (err) {
    console.error(`Document processing failed for document ${documentId}:`, err);
    db.prepare(`
      UPDATE documents 
      SET status = 'failed', error_message = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(err.message, documentId);
    throw err;
  }
}
