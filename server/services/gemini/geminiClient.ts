import { GoogleGenAI } from '@google/genai';
import { sleep, withBackoffRetry } from '../rateLimiter';

const EMBEDDING_MODEL = 'gemini-embedding-001';
const EMBEDDING_DIMENSIONS = 768;
const GENERATION_MODEL = 'gemini-2.5-flash';
const EMBED_CALL_DELAY_MS = 250;

let ai: GoogleGenAI | undefined;

const getClient = (): GoogleGenAI => {
  if (!ai) {
    ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return ai;
};

export const embedText = async (text: string): Promise<number[]> => {
  const response = await withBackoffRetry(() =>
    getClient().models.embedContent({
      model: EMBEDDING_MODEL,
      contents: text,
      config: { outputDimensionality: EMBEDDING_DIMENSIONS },
    })
  );

  const values = response.embeddings?.[0]?.values;
  if (!values) {
    throw new Error('Gemini embedContent response did not include embedding values');
  }

  return values;
};

export const embedTexts = async (texts: string[]): Promise<number[][]> => {
  const embeddings: number[][] = [];

  for (const text of texts) {
    embeddings.push(await embedText(text));
    await sleep(EMBED_CALL_DELAY_MS);
  }

  return embeddings;
};

export const generateAnswer = async (prompt: string): Promise<string> => {
  const response = await withBackoffRetry(() =>
    getClient().models.generateContent({
      model: GENERATION_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    })
  );

  const text = response.text;
  if (text === undefined) {
    throw new Error('Gemini generateContent response did not include text');
  }

  return text;
};
