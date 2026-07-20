export const chunkText = (text: string, wordsPerChunk = 400): string[] => {
  const words = text.split(/\s+/).filter((word) => word.length > 0);
  const chunks: string[] = [];

  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '));
  }

  return chunks;
};
