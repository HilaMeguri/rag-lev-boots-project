# Implementation Notes

This documents how the RAG system was actually built, as distinct from the
exercise instructions in `README.md`.

## File layout

```
server/services/
├── ragService.ts              # loadAllData() + ask() entry points
├── gemini/geminiClient.ts     # embedText / embedTexts / generateAnswer
├── ingestion/
│   ├── types.ts               # shared RawDocument type
│   ├── pdfLoader.ts           # reads the 3 PDFs via pdf-parse
│   ├── articleLoader.ts       # fetches the 5 Gist articles
│   └── slackLoader.ts         # paginates the 3 Slack channels
├── rateLimiter.ts             # sleep() + withBackoffRetry() (shared)
├── chunking.ts                # chunkText(): flat 400-word chunks
├── db/
│   ├── knowledgeBaseWriter.ts # raw-SQL insert + existing chunk_index check
│   └── similaritySearch.ts    # raw-SQL cosine similarity search (<=>)
└── prompt.ts                  # buildAnswerPrompt()
```

## Key decisions

- **Embedding column: `embeddings_768`.** Model is `gemini-embedding-001` with
  `config: { outputDimensionality: 768 }` — `text-embedding-004` (the model
  originally expected to return 768 dims natively) has been retired by the
  Gemini API. `embeddings_1536` is left `NULL` throughout.
- **Generation model: `gemini-2.5-flash`**, called with
  `thinkingConfig: { thinkingBudget: 0 }`. `gemini-2.0-flash` has no thinking
  step to begin with, so it wouldn't actually exercise that setting.
- **Chunking**: flat, fixed-size — text is split on whitespace and sliced into
  groups of exactly 400 words, with no paragraph/sentence-boundary awareness.
- **Sequelize can't touch the vector columns.** `KnowledgeBase.ts` models
  `embeddings_768`/`embeddings_1536` as `ARRAY(REAL)` since Sequelize has no
  native `vector` type or `<=>` operator support. All reads/writes to those
  columns go through raw SQL (`knowledgeBaseWriter.ts`, `similaritySearch.ts`)
  with explicit `::vector` casts.
- **Idempotency**: `loadAllData()` always re-fetches and re-chunks a source
  (cheap), but checks existing `chunk_index` values per `source`/`source_id`
  before embedding, and only embeds chunks that aren't already stored. A
  partially-failed run resumes correctly, and a full re-run costs no extra
  Gemini calls.
- **Rate limiting**: `withBackoffRetry()` (exponential backoff, 5xx/429-aware)
  wraps both the Gemini calls and the Slack pagination requests. The Slack API
  signals its own rate limit with an **HTTP 200** response body of
  `{"error": "Rate limit exceeded, try later"}` rather than a real 429 status,
  so `slackLoader.ts` detects that shape explicitly and maps it to a synthetic
  429 for the shared retry helper.
- **No inline citations.** The prompt originally asked the model to cite
  source numbers (e.g. `[1]`), but with no reference list rendered anywhere in
  the UI, those numbers had no meaning to the user, so the instruction was
  dropped in favor of plain prose answers.

## Known limitation

Because chunking is flat/fixed-size, a very specific fact (e.g. a single
number mentioned once in a long Slack thread) can end up in a chunk that
doesn't make the top-K similarity results for a given question, causing the
answer to reflect a different (but still real, non-hallucinated) chunk
instead. This is a retrieval-precision tradeoff of the simple chunking
strategy, not a bug.
