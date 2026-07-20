import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFParse } from 'pdf-parse';
import type { RawDocument } from './types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PDF_DIR = path.join(__dirname, '../../knowledge_pdfs');

const PDF_FILENAMES = [
  'OpEd - A Revolution at Our Feet.pdf',
  'Research Paper - Gravitational Reversal Physics.pdf',
  'White Paper - The Development of Localized Gravity Reversal Technology.pdf',
];

export const loadPdfSources = async (): Promise<RawDocument[]> => {
  const documents: RawDocument[] = [];

  for (const filename of PDF_FILENAMES) {
    try {
      const buffer = await readFile(path.join(PDF_DIR, filename));
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      await parser.destroy();

      documents.push({
        source: 'pdf',
        sourceId: filename.replace(/\.pdf$/i, ''),
        text: result.text,
      });
    } catch (error) {
      console.error(`Failed to load PDF "${filename}":`, error);
    }
  }

  return documents;
};
