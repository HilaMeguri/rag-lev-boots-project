// Make sure you've reviewd the README.md file to understand the task and the RAG flow

import { loadPdfSources } from './ingestion/pdfLoader';
import { loadArticleSources } from './ingestion/articleLoader';
import { loadSlackSources } from './ingestion/slackLoader';
import type { RawDocument } from './ingestion/types';
import { chunkText } from './chunking';
import { embedText, generateAnswer } from './gemini/geminiClient';
import { getExistingChunkIndexes, insertChunk } from './db/knowledgeBaseWriter';
import { findSimilarChunks } from './db/similaritySearch';
import { buildAnswerPrompt } from './prompt';

const TOP_K = 5;

const loadDocument = async (doc: RawDocument): Promise<void> => {
  const chunks = chunkText(doc.text);
  const existingIndexes = await getExistingChunkIndexes(doc.source, doc.sourceId);

  let insertedCount = 0;
  for (let i = 0; i < chunks.length; i++) {
    if (existingIndexes.has(i)) continue;

    const embedding = await embedText(chunks[i]);
    await insertChunk(doc.source, doc.sourceId, i, chunks[i], embedding);
    insertedCount++;
  }

  console.log(
    `[${doc.source}/${doc.sourceId}] ${insertedCount}/${chunks.length} chunks embedded (${
      chunks.length - insertedCount
    } already existed)`
  );
};

export const loadAllData = async () => {
  const [pdfDocuments, articleDocuments] = await Promise.all([
    loadPdfSources(),
    loadArticleSources(),
  ]);

  for (const doc of [...pdfDocuments, ...articleDocuments]) {
    await loadDocument(doc);
  }

  // Slack has its own rate limit, so it's loaded sequentially and separately
  // from the PDF/article batch above rather than in the same Promise.all.
  const slackDocuments = await loadSlackSources();
  for (const doc of slackDocuments) {
    await loadDocument(doc);
  }
};

export const ask = async (userQuestion: string): Promise<string> => {
  const questionEmbedding = await embedText(userQuestion);
  const chunks = await findSimilarChunks(questionEmbedding, TOP_K);
  const prompt = buildAnswerPrompt(userQuestion, chunks);

  return generateAnswer(prompt);
};
