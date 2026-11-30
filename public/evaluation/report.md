# Retroscope evidence benchmark

Mode: offline deterministic fixture evaluation. 20 cases × 3 trials × 2 versions.

| Version | Recall@3 | Citation/quote validity | Correct outcome | Task success |
|---|---:|---:|---:|---:|
| v1 | 68.8% | 100.0% | 90.0% | 75.0% |
| v2 | 96.9% | 100.0% | 100.0% | 95.0% |

## What these results establish

- Offline answers are extractive templates, not live LLM generations.
- Local concept vectors approximate related meanings; these are not learned OpenAI embeddings.
- Citation/quote validity measures references and exact quotations, not semantic truth.
- Model quality and human ratings have not been measured.
- This is a small curated fixture set; no held-out or real-user evaluation has been run.
- Privacy, date filtering and source ownership are covered by application tests, not retrieval recall.

## Regression cases

- v1, trial 1, 03-outdoor-synonym: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 1, 07-plan-not-attendance: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 1, 16-summary-not-firsthand: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 1, 17-ambiguous-theme: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 1, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 2, 03-outdoor-synonym: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 2, 07-plan-not-attendance: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 2, 16-summary-not-firsthand: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 2, 17-ambiguous-theme: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 2, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 3, 03-outdoor-synonym: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 3, 07-plan-not-attendance: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 3, 16-summary-not-firsthand: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 3, 17-ambiguous-theme: HALTED_NO_EVIDENCE, Recall@3 0
- v1, trial 3, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0
- v2, trial 1, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0.5
- v2, trial 2, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0.5
- v2, trial 3, 20-no-comparison: HALTED_NO_EVIDENCE, Recall@3 0.5
