export interface RawDocument {
  source: 'pdf' | 'article' | 'slack';
  sourceId: string;
  text: string;
}
