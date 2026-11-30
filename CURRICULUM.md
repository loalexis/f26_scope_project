# Retroscope × SCOPE curriculum

Retroscope asks a personal question, retrieves the relevant saved records, drafts an answer with quotations, checks support, and either returns a sourced result or stops honestly. Monthly recaps apply the same evidence model to photo-story highlights.

| Lesson | Concrete project connection | Reviewable evidence |
|---|---|---|
| 1 · LLM limits | Separate calendar plans, own notes, photo observations, unverified captions and AI summaries. A source reference is not a truth guarantee. | Source cards; attendance and unsupported-growth tests. |
| 2 · API and structured output | Browser → authenticated server → model → checked JSON → UI. The project uses OpenAI rather than the curriculum's Gemini example. | Ask modal and server model wrapper; API credentials stay on the server. |
| 3 · Prompting and evaluation | Versioned retrieval comparison, deterministic graders, model-assisted support checks and a human-review rubric. | `npm run eval`, fixture labels and unfilled human worksheet. Prompt-version ablations and human ratings are not claimed. |
| 4 · Tools | The recap loop reads scoped sources, describes selected images, submits structured chapters and receives validation feedback. | Every tool-call ID receives a result; tool sequencing, ownership and source/quote validation tests. |
| 5 · RAG | Structured per-record chunks, BM25, embeddings + cosine similarity, reciprocal rank fusion and candidate-ID reranking. | Personal mode implementation; the offline demo explicitly substitutes local concept vectors. |
| 6 · Bounded execution | Code owns source access, schema, attempt limits and terminal status. Unsupported drafts are revised at most twice or withheld. | `COMPLETED`, `HALTED_NO_EVIDENCE`, `HALTED_MAX_ATTEMPTS`; a misleading real-quote claim is rejected in a mocked checker test. |
| 7 · Whole-system evaluation | Function, bounded-component and authenticated API tests; curated fixtures, repeated trials and separate hard/quality metrics. | Application tests and `/evaluation`; failures are retained. Live model quality remains unmeasured without credentials. |

## A short demonstration

1. Journal → Ask my journal → “Where did creativity show up?” Open a source chip and read the original entry. Show its evidence kind.
2. Ask “How many workouts did I complete?” with plans/photos but no firsthand notes. Show the honest no-evidence outcome.
3. Open a monthly recap → a chapter → Why Moona noticed this. New recaps include source quotations and checking status; old ones are labeled until rebuilt.
4. Open `/evaluation`. Explain v1 BM25 versus v2 hybrid retrieval, then show the retained failure cases and the limits of an offline fixture run.
5. Show the human-review worksheet and the tests for a valid quote attached to an unsupported claim. Explain why a valid citation alone is insufficient.

## Current evidence and limits

The included offline benchmark has 20 curated cases, 3 deterministic trials per version and 120 runs. It evaluates retrieval and extractive output checks, not live model intelligence. Do not present citation validity as a semantic-truth score. The report records no held-out study, real-user study or completed human ratings. Live embeddings, image recognition and model judgments need configured API credentials and separate evaluation. Model-assisted checking can still be wrong.

The social feed is separate from private retrieval. Public accounts, tags and blends do not grant Moona access to another person's journal. A question creates no social post or calendar action.
