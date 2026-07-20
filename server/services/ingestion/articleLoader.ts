import type { RawDocument } from './types';

const GIST_BASE =
  'https://gist.githubusercontent.com/JonaCodes/394d01021d1be03c9fe98cd9696f5cf3/raw';

const ARTICLES = [
  { x: 1, articleId: 'military-deployment-report' },
  { x: 2, articleId: 'urban-commuting' },
  { x: 3, articleId: 'hover-polo' },
  { x: 4, articleId: 'warehousing' },
  { x: 5, articleId: 'consumer-safety' },
];

export const loadArticleSources = async (): Promise<RawDocument[]> => {
  const documents: RawDocument[] = [];

  for (const { x, articleId } of ARTICLES) {
    try {
      const url = `${GIST_BASE}/article-${x}_${articleId}.md`;
      const response = await fetch(url);
      if (!response.ok) {
        throw Object.assign(new Error(`HTTP ${response.status} fetching ${url}`), {
          status: response.status,
        });
      }
      const text = await response.text();

      documents.push({ source: 'article', sourceId: articleId, text });
    } catch (error) {
      console.error(`Failed to load article "${articleId}":`, error);
    }
  }

  return documents;
};
