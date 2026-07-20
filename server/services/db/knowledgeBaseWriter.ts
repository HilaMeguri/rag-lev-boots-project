import { QueryTypes } from 'sequelize';
import { sequelize } from '../../models/index';

const toVectorLiteral = (embedding: number[]): string => `[${embedding.join(',')}]`;

export const getExistingChunkIndexes = async (
  source: string,
  sourceId: string
): Promise<Set<number>> => {
  const rows = await sequelize.query<{ chunk_index: number }>(
    'SELECT chunk_index FROM knowledge_base WHERE source = $1 AND source_id = $2',
    { bind: [source, sourceId], type: QueryTypes.SELECT }
  );

  return new Set(rows.map((row) => row.chunk_index));
};

export const insertChunk = async (
  source: string,
  sourceId: string,
  chunkIndex: number,
  content: string,
  embedding: number[]
): Promise<void> => {
  await sequelize.query(
    `INSERT INTO knowledge_base (source, source_id, chunk_index, chunk_content, embeddings_768)
     VALUES ($1, $2, $3, $4, $5::vector)`,
    { bind: [source, sourceId, chunkIndex, content, toVectorLiteral(embedding)] }
  );
};
