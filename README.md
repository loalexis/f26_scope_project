# Retroscope

Look back. Make room for what’s next.

A Next.js, TypeScript and Tailwind personal reflection app. Uses the supplied logo and a calm blue-hour palette. The complete fictional monthly loop works without credentials. Personal mode uses a server-side OpenAI tool-calling agent and Google Calendar OAuth.

## Start

Requires Node.js **24.13 or newer** (uses built-in SQLite) and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Demo mode is the default. For a production build, run `npm run build` then `npm start`. Keep the server running while using the app. On hosts with file-watcher restrictions, use the production build or `WATCHPACK_POLLING=true npm run dev`.

Demo walkthrough: select November 2026 → Open my monthly recap → confirm the sample photos → explore the scrapbook pages → save a closing reflection. For the calendar proposal flow, choose Reflect with Moona → answer the question → review the exact proposed details → approve in the demo calendar. There is an October sample reflection and a previous action available for follow-up. Other demo months have an honest empty state. Yearly sample output explains the limited history. Demo conversations are scripted and visibly labeled; they do not call AI.

## Accounts and device sync

Use the account button in the header to **Create account** or **Sign in**. Email/password accounts work without Google or OpenAI credentials. Registration supports names, case-insensitive email addresses and 12–128-character passwords. Account creation does not verify email ownership or send mail.

Save the one-time recovery code shown after registration. The recovery form can reset a forgotten password using that code; a reset rotates the code and revokes all previous sessions. Email password-reset delivery is not configured. There is no social sign-in, email verification, account deletion or password-change screen yet. Google Calendar connection remains a separate permission flow.

Account journals share reflections, intentions, selected photos, approved steps, conversation history and review settings across devices connected to the **same server**. The browser refreshes on focus and every 15 seconds while visible and not editing. Unsaved drafts remain on the current device. Account writes send a journal revision; stale writes are rejected with an option to load the latest state while retaining the draft.

Guest personal data can move into an empty account at sign-up or through the account panel. Import moves the personal journal, including any Calendar connection, and removes the old guest copy. Demo data is never imported. Import into an account with existing entries is blocked to avoid overwriting data; that guest journal stays available when signed out.

Passwords use salted scrypt hashes (N=32768, r=8, p=1); raw passwords are never persisted. Recovery codes and random session tokens are stored only as hashes. Account sessions use HttpOnly, SameSite=Lax cookies, expire server-side after 30 days and can be revoked by sign-out. HTTPS is required for accounts outside loopback development. Authentication endpoints check the request Origin and throttle repeated attempts. Authenticated journal responses are marked no-store.

### Reach the journal from another physical device

The current localhost preview is **not a hosted sync service**. Deploy one long-running Node 24.13+ instance behind HTTPS, set `APP_URL` to that exact public origin, and mount a persistent private `RETROSCOPE_DATA_DIR`. Build with `npm run build` and run `npm run start:hosted` behind your HTTPS reverse proxy. Sign in at that same address on each device. Do not run independent copies with different databases and expect them to sync. Do not use ephemeral serverless storage or multiple independent instances for this SQLite version. Configure Google redirect URIs for the hosted origin if Calendar is enabled.

## Live credentials

Set these in `.env.local`, restart, then switch the mode badge to Personal mode:

- `OPENAI_API_KEY`: API key with access to a vision and function-calling model.
- `OPENAI_MODEL`: defaults to `gpt-4.1-mini`; override with a compatible model.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google Cloud OAuth **Web application** credentials. Enable the Google Calendar API, configure the OAuth consent screen, and add your Google account as a test user while the app is in testing.
- `APP_URL`: exact app origin, default `http://localhost:3000`. Add `${APP_URL}/api/oauth/callback` as an authorized Google redirect URI. Use the same host in the browser; `localhost` and `127.0.0.1` differ for origin checks.
- `RETROSCOPE_DATA_DIR`: optional persistent directory, default `./data`.

Click Connect Google Calendar, choose photos in Memories, and save an intention. Only selected JPEG, PNG or WebP images are uploaded; the browser resizes and re-encodes them without retaining original EXIF metadata. Up to 12 images are stored per mode. Personal mode sends selected images, calendar event details and relevant saved context to OpenAI when reflecting. API keys and OAuth credentials stay on the server. The only Google scope requested is `calendar.events.owned`, which supports reading and creating events on the user's owned primary calendar without full Calendar account permissions. This prototype reads only the primary calendar.

## What is implemented

- Responsive home, photo library, intention editor, reflection chat, daily/monthly/yearly selector, history and follow-up UI.
- Server-side model-driven tool loop: calendar reading, slot finding, vision review, reading memory, saving intentions/reflections/action feedback, preparing proposals and executing approved actions. Tool names are visible in the reflection trace.
- SQLite persistence across restarts. Personal journals belong to signed-in accounts; unsigned journals remain in browser-linked guest spaces. Separate demo/live records. The data directory is created with restricted permissions and the database with mode 0600.
- Approval enforcement in application code. A model can prepare an action but cannot approve it. The approval endpoint matches all displayed details against the saved proposal, persists approval first, then calls Google. Stable Google event IDs prevent duplicate writes on retries, including after uncertain network results. The UI confirms success only after an actual API result. Demo events remain local.
- Expired-token refresh, OAuth-state validation, same-origin POST protection, input and image limits, timezone validation, conflict checks at proposal time, and actionable missing-configuration/error states.
- Follow-up answers persist with approved actions and inform future reviews.

## Review timing

Choose a monthly review day (1–28) in Settings. Nothing runs in the background by default. To mark a review due, set `CRON_SECRET`, then configure your own trusted scheduler to call `GET /api/cron` daily with `Authorization: Bearer <CRON_SECRET>`. This compares the UTC day of month, marks matching sessions due and shows a banner on the next visit. It does **not** send notifications or generate a review unattended. Keep the app running for this endpoint to work.

## Validation

With the app running on `http://localhost:3000`:

```sh
npm run check
npm test
npm run build
```

Tests cover account sign-up/sign-in, two-session shared journals, private account isolation, stale-write rejection, selected-photo sync, guest import, sign-out revocation, recovery-code rotation, password/session invalidation, authentication throttling, daily persistence and timezone boundaries, unapproved tool execution, idempotent demo writes, invalid dates/timezones, the complete monthly API loop, exact-detail approval binding, persistence, mode isolation, image validation, cross-origin request rejection and cron authentication. To test another local origin, set `TEST_URL` and configure `APP_URL` to the same origin.

## Journal design

The interface uses separate scrapbook pieces instead of one continuous paper page: a plain-paper monthly spread, graph-paper intentions and weekly history, solid-color daily introductions, taped photo prints, and pastel notes. Shared washi-tape and doodle components keep the pages consistent. Decorations stay outside writing controls and are hidden from assistive technology. Responsive layouts preserve the separate sections on mobile.

## Daily reflection

Choose **Daily** in the journal’s period selector. Write a sentence or two, then Save note (no AI or calendar connection required), or Reflect with Moona for a short response and one question. A seven-day row shows saved days without a streak score. Notes are editable, one entry per local date, and daily conversations stay separate from monthly conversations. Follow-up replies keep the original note; reflecting again from an edited note replaces it intentionally. Live monthly reviews can read daily notes as user-reported context. Daily records do not count as monthly history for yearly summaries. Demo responses remain scripted samples.

Calendar dates are interpreted in the browser’s timezone, including daylight-saving transitions. Photos without a capture date are not attributed to a particular day. Daily live replies target 40–90 words. No daily background reminders or notifications are configured.

## Moona companion

Moona is the selected 2D white astronaut cow in a dusty-blue suit, with small circular eye highlights and two suit stars separated from the lavender crescent. The name combines moo and moon, connecting the mascot with reflection. Moona appears beside the reflection entry point and conversation, with a gentle loading animation that respects reduced-motion preferences. The optional Read reflection aloud control uses the browser’s speech synthesis and device voices; audio never starts automatically, can be stopped, and stops when a new reflection starts or you leave the conversation. Voice availability depends on the browser. Demo replies remain labeled as samples. Artwork is bundled at `public/characters/moona.png`.

## Current limits

This remains a single-instance curriculum prototype with working email/password accounts. Multi-session account sharing is tested locally; cross-device access over a hosted domain has not been deployed or verified. There is no email verification, email reset service, account deletion, multi-factor authentication, or production abuse-monitoring service. SQLite journal content, uploaded photos and OAuth refresh tokens are not application-level encrypted. Protect server storage and backups, add managed-key token encryption and operational backup/deletion controls for production, and use a shared transactional store and locking design before running multiple instances. Do not deploy to ephemeral or read-only storage. Losing a guest cookie still loses access to the guest space; signed-in accounts can be reopened with a password or recovery code.

Live OpenAI/Google paths are implemented but could not be exercised without credentials. Model output varies; calendar records are plans, photos are clues, and reflections are not assessments of mental health. Live yearly summaries require sufficient actual monthly history. The availability tool checks the primary calendar only and offers daytime slots; it does not account for other calendars or unrecorded commitments. Approval uses the saved slot; a new conflict arising after proposal time is possible. OAuth disconnection/revocation is available through your Google account's third-party access settings; an in-app disconnect/delete-account flow is not implemented.

## Sources and assets

Logo: supplied by the user. Fictional sample photos: [forest](https://images.unsplash.com/photo-1473448912268-2022ce9509d8), [pen and paper](https://images.unsplash.com/photo-1455390582262-044cdead277a), [coast](https://images.unsplash.com/photo-1475924156734-496f6cac6ec1), bundled locally for a reliable demo; no claim is made that they depict the fictional person's real experiences.

Implementation references: [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling), [Google Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [Google event insertion](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).

Account implementation references: [Node.js scrypt](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback), [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

### Monthly scrapbook recaps

The monthly hero now opens a separate Wrapped-inspired story. Choose the photos for the month, confirm the selection, then build the recap. Pages include a cover collage, exact source counts, one to three sourced themes, and a closing reflection with Moona. Navigate with buttons, progress segments, left/right keys, or a horizontal touch swipe. Saved recaps reopen from the monthly hero and follow the same account storage and revision checks as the rest of the journal.

Demo mode composes a clearly labeled fictional sample without external AI. Personal mode uses the configured OpenAI model in a bounded tool loop: read the scoped monthly sources, inspect only selected photos through vision, and submit a structured recap with validated source references. No calendar writes occur. Missing credentials or insufficient material produce an actionable error. Live model output has not been exercised without credentials.

Photo dates are not inferred: the user chooses which pictures belong in the month. Calendar entries remain plans, source counts remain source counts, and pictures do not establish attendance, frequency, feelings, identity, fitness outcomes, or growth. Saved notes are distinguished from AI summaries in the source packet. Each themed page exposes its source references. Recaps store photo identifiers rather than duplicate image data, so removing a library image also removes it from story collages. A closing response is saved as the user's own monthly reflection; talking with Moona opens a draft for the user to send.

## Uploading to GitHub

Extract the source ZIP and upload the **contents** of the `retroscope` folder to the repository root, including `.gitignore`, `.env.example`, and `.nvmrc`. Do not upload the ZIP itself as the application source. In Finder, Command–Shift–Period shows hidden setup files.

Actual credentials belong in your local `.env.local` or your hosting provider’s secret settings. The `data` folder contains private journals, uploaded photos, account information and Calendar tokens; keep it outside GitHub. A GitHub repository stores source code. Hosting the full application requires a persistent Node server; static-only hosting cannot run accounts, AI calls or SQLite.

## Optional recap music

Choose **Add a little music** at the top of a saved or newly generated recap for Moonlit notes, a quiet original music-box loop made locally with Web Audio. Sound starts off each time. Pause with the same button and adjust the volume slider while playing. Music continues across story pages and stops when the recap closes, source selection opens, or the tab becomes hidden. It never resumes automatically when you return. No streaming service, extra account, external audio download or API key is required.

## Friends, shared moments, and Moona stickers

Open **Friends** to explore a fictional circle in demo mode, or sign in in personal mode. Create a display name, unique username (3–24 letters, numbers or underscores), and short bio. Searchability is an explicit opt-in. Search exposes only these profile fields, never account email, calendar entries or journal data. Friends must accept a request before either can read friends-only posts. Posts explicitly marked Public on a public account can be read by other signed-in users. You can decline or cancel requests and remove friendships; removing a friend revokes subsequent access to friends-only posts, private-account posts and blends. Public posts remain accessible while the author’s account is public.

Share **My month in 3 moments** by selecting three library photos and writing new captions, or write **A small update** about your own intentions or progress. No private notes, automatic streaks, attendance claims, or calendar details are included. Preview and confirm before publishing to accepted friends. Choose among three Moona sticker messages and react to friends’ posts with a sticker. Reactions can be changed or removed. Profile, request, post, and reaction changes are saved in the same private SQLite database, with server-side access checks on every request. The Friends refresh button loads recent changes.

Shared photos are explicit separate copies: deleting a private library photo does not remove a previously shared copy. Use **Remove shared post** on your own post to withdraw it. Anything recipients have already downloaded cannot be recalled. A **Download card** option produces a local PNG (1080×1920 for three moments, square for text updates) for sharing outside the app; downloading does not publish a post. This release has friendship removal but no blocking or reporting workflow, notifications, or public profile links. The service is still a local preview until deployed; real friends must have accounts on the same hosted Retroscope instance to find one another.

Friend tests cover accepted-only post access, hidden profiles, username uniqueness, source-photo ownership, explicit sharing confirmation, private-field exclusion, unauthorized reactions and deletion, request direction, access revocation, live account sessions, origin checks and demo isolation.

## Social feeds, tags, blends, and account privacy

Friends now has a social feed layout with Friends, Discover, Blends and Activity, plus profile pages and a quick profile rail. The circles open shared profiles or the post composer; they are not temporary/disappearing stories.

In **Edit profile & privacy**, choose Private (the default for new and migrated profiles) or Public. Public means visible to other **signed-in users on this Retroscope server**, not a logged-out website. Private accounts show shared posts only to accepted friends. Public accounts can choose **Friends only** or **Public** separately on each new post. Existing posts remain friends-only when an account becomes public. Changing to private revokes non-friend access to previously public posts on subsequent requests. Returning to public requires explicit confirmation that any earlier public-audience posts become visible again. Search discoverability remains a separate opt-in. Personal journals, calendar entries, account emails and unshared photos never become social content through either privacy setting.

Tag up to five accepted friends in the post composer. Tags are invitations: they appear in the tagged user's Activity and stay off the post until accepted. Review shows the post's photos, captions and audience. Accepting exposes that user's display name and username to the post's audience; it grants no additional access to the tagged person's journal or posts. The tagged person can decline or remove their own tag. Tags never let someone bypass a private post's audience.

A **Blend** is an invitation-based two-person monthly board. Choose an accepted friend; they accept in Activity or Blends. Each participant explicitly contributes their own note, optional selected photos with new captions, and themes from a small list. Common ground is the intersection of those chosen themes, not an AI analysis of private journals. Only the two participants can view a blend, including when either account is public. Participants edit only their own contribution. Removing the friendship revokes blend access; leaving a blend removes the shared board for both participants. There is no public blend publishing or downloaded blend export in this version.

The demo includes a fictional public Discover profile, an optional tag to review, and a blend with Robin. All remain isolated from personal accounts. Automated checks cover account/per-post privacy, visibility transitions, old-post migration behavior, discover isolation, tag consent and access, and two-person blend invitations, contribution ownership, explicit sharing and common-theme derivation.

## Curriculum features: Ask my journal and evidence-grounded recaps

Open **Journal → Ask my journal**. Questions search only the current account's (or current guest/demo space's) saved journal. Friends' profiles, shared posts and private blends are never part of this corpus. Choose dates, whether undated context is included, and optionally whether to describe and include the photos selected in Memories. Questions and up to twenty answers persist privately in the journal, with source snapshots and a small run receipt. Nothing is posted or added to Calendar by asking a question.

The retrieval pipeline makes one structured record per note, plan, intention or selected photo description. IDs remain stable for journal entries, Google events and photos; intention search IDs are content-addressed. Own notes, AI summaries, calendar plans, photo descriptions, unverified captions and intentions carry different evidence kinds. Date/source filters run before retrieval. Search covers the 150 most recent in-scope records, each with a bounded excerpt; narrow the range for older entries. Photo capture dates are not inferred. A blank date range searches saved history, while Calendar fetching stays limited to the last year.

Personal mode uses BM25 plus OpenAI embeddings (`OPENAI_EMBEDDING_MODEL`, default `text-embedding-3-small`), cosine similarity, reciprocal rank fusion and a candidate-ID-only model reranker. Embeddings are cached privately by owner, source ID, model and content hash; edits invalidate them and excluded/deleted records are pruned. A keyword fallback is visibly labeled if embeddings are unavailable. The demo uses a small, explicitly labeled local concept-vector approximation and extractive templates; it does not call OpenAI or claim to run learned semantic embeddings.

Live answers use structured JSON, exact source quotations, source/type/number validation and a separate model-assisted check against the full retrieved sources. The bounded workflow allows at most two drafting/support-check attempts. Unsupported drafts are not exposed as completed answers. Outcomes are `COMPLETED`, `HALTED_NO_EVIDENCE`, or `HALTED_MAX_ATTEMPTS`; the interface uses plain-language labels. Experience/feelings/attendance questions require relevant firsthand notes. A valid source ID and a real quote alone do not establish factual support, so the separate support checker can reject a misleading interpretation and request revision. Model-assisted checking is fallible; it is not a factual guarantee.

Recap highlights now expose **Why Moona noticed this**, with evidence types, original text and exact supporting quotes. New live recaps check the cover, every chapter, and closing text before accepting the structured result. Failed checks return feedback within the tool loop, with at most two submissions and eight model rounds. Each proposed tool call receives a matching result. New samples use source and quote checks on scripted templates. Older saved recaps remain readable and clearly labeled as not having passed the new support check; use **Check this recap again** to rebuild. Answers and recaps keep source snapshots from when they were generated, so later source edits do not silently rewrite old evidence. Original image pixels are not duplicated in these evidence records.

Implementation references: [OpenAI embeddings](https://developers.openai.com/api/docs/guides/embeddings), [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

## Reproducible evaluation

Open `/evaluation` for the fixture-only report, or run:

```sh
npm run eval
npm run eval:live -- --trials=1
```

The default run makes **zero model/API calls**, comparing v1 BM25 with v2 hybrid local concept retrieval on 20 curated cases, three repeated deterministic trials each. Extractive answers isolate retrieval and hard validation from prose variation. The report retains all failed cases. Recall@3, citation/exact-quote validity, expected terminal outcome and task success are reported separately; semantic quality and human ratings remain unmeasured. Citation validity is not described as a semantic-grounding score. These small curated fixtures are not held-out or real-user evidence.

`eval:live` is optional, requires your local API credentials, sends only fictional fixtures to OpenAI, incurs API usage, and exercises embeddings, structured drafting, model-assisted support checks and bounded revision. Google fetching, image recognition and production candidate reranking are outside this fixture benchmark. One-attempt BM25 and two-attempt hybrid versions run the same cases. Use 1–5 trials to measure live variability. The human-review worksheet at `evals/human-review.md` separates factual support, question coverage, usefulness and tone, and asks reviewers to document disagreements with model checks. Human scores are never filled automatically.

Generated raw and readable reports live in `evals/reports/`, with public fixture-only downloads in `public/evaluation/`. Rebuild after rerunning the benchmark to update the statically rendered report page. No production journal content is used in these reports. Function tests cover retrieval, provenance, quote checking and vector isolation; component tests cover bounded retries and misleading real-quote claims; API tests cover persistence, date validation and owner/demo isolation. Live OpenAI calls have not been exercised without credentials; mocked transport tests verify request/result handling and fail-closed behavior.
