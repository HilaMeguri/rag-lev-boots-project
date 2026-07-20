import { QueryTypes } from 'sequelize';
import { sequelize } from '../../models/index';

export interface SimilarChunk {
  source: string;
  source_id: string;
  chunk_content: string;
  distance: number;
}

const toVectorLiteral = (embedding: number[]): string => `[${embedding.join(',')}]`;

export const findSimilarChunks = async (
  questionEmbedding: number[],
  topK = 5
): Promise<SimilarChunk[]> => {
  return sequelize.query<SimilarChunk>(
    `SELECT source, source_id, chunk_content, embeddings_768 <=> $1::vector AS distance
     FROM knowledge_base
     WHERE embeddings_768 IS NOT NULL
     ORDER BY embeddings_768 <=> $1::vector
     LIMIT $2`,
    { bind: [toVectorLiteral(questionEmbedding), topK], type: QueryTypes.SELECT }
  );
};
