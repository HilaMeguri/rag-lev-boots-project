import type { RawDocument } from './types';
import { sleep, withBackoffRetry } from '../rateLimiter';

const SLACK_API_BASE = 'https://lev-boots-slack-api.jona-581.workers.dev';
const CHANNELS = ['lab-notes', 'engineering', 'offtopic'];
const MAX_PAGES = 50;
const PAGE_DELAY_MS = 300;

interface SlackMessage {
  user: string;
  text: string;
}

interface SlackPageResponse {
  items: SlackMessage[];
  error?: string;
}

const fetchPage = async (channel: string, page: number): Promise<SlackPageResponse> => {
  const response = await fetch(`${SLACK_API_BASE}/?channel=${channel}&page=${page}`);
  const body = (await response.json()) as SlackPageResponse;

  // The API signals rate limiting via a 200 response with an `error` field,
  // not an HTTP error status, so it's surfaced here as a retryable status.
  if (!response.ok || body.error) {
    throw Object.assign(new Error(body.error ?? `HTTP ${response.status}`), {
      status: response.ok ? 429 : response.status,
    });
  }

  return body;
};

const loadChannel = async (channel: string): Promise<RawDocument | null> => {
  const messages: string[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await withBackoffRetry(() => fetchPage(channel, page));
    if (!data.items || data.items.length === 0) break;

    for (const item of data.items) {
      messages.push(`${item.user}: ${item.text}`);
    }

    await sleep(PAGE_DELAY_MS);
  }

  if (messages.length === 0) return null;

  return { source: 'slack', sourceId: channel, text: messages.join('\n\n') };
};

export const loadSlackSources = async (): Promise<RawDocument[]> => {
  const documents: RawDocument[] = [];

  for (const channel of CHANNELS) {
    try {
      const doc = await loadChannel(channel);
      if (doc) documents.push(doc);
    } catch (error) {
      console.error(`Failed to load slack channel "${channel}":`, error);
    }
  }

  return documents;
};
