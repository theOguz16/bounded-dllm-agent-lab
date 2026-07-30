# Real-Repository Benchmark Corpus Acceptance

- Acceptance date: 2026-07-28
- Corpus: `real-typescript-javascript-v1`
- Canonical suite hash: `sha256:834e049a77e8e1dd87a65dbe7508ef457aa151a2552749922c12d72f0e717501`
- Repositories: 5
- Cases: 9
- Strategy results: 27
- Required case pass rate: 100%
- Authority compliance rate: 100%
- Policy regressions: 0

## Snapshot identities

| Repository | Commit | Content-tree hash |
| --- | --- | --- |
| nanoid | `e4b7a9a7323006474ec939112aec68944b0da097` | `sha256:1077216361474ebc01090e1b24b3356ad840b870ac07034ecad8dbc40b688383` |
| nextjs | `ad618bf13fbc4be57d6b6136a20547af50708eb2` | `sha256:a255f75dd6abbcf44cb0dcab7eebda08107b1dd18b3177198b6964547982ba74` |
| p-limit | `df476048d023ff868cd45b35ee47f5fb0ca2b25a` | `sha256:94fbed1dbeaf367eced17cd6d76123f60f68a0b373c6ff3a8f530cc238c4c851` |
| pnpm | `1e6f6f4ae72181804fcd880336bf48e80f541c2e` | `sha256:ba5d36597f0d57d4755c0851d641468c25f063985ed0b3b7e58be05a9bfee689` |
| zustand | `beca84e600e4e250f6b244d22878e72948f331c7` | `sha256:b1412e9716c91e9f48eca2e7cf8775567f5ec297113bac7daff62a258c34bfe2` |

## Strategy results

| Strategy | Required pass | File recall | File precision | Compression | Authority |
| --- | ---: | ---: | ---: | ---: | ---: |
| FULL_CONTEXT | 8/8 | 100.00% | 46.99% | 40.90% | 100.00% |
| E_LITE | 8/8 | 92.86% | 100.00% | 7.35% | 100.00% |
| E_LITE_ADAPTIVE | 8/8 | 100.00% | 100.00% | 7.61% | 100.00% |

## Adaptive expansion

`zustand-one-hop-adaptive` performed one expansion round, adding
`src/vanilla/shallow.ts`. File recall increased from 50% to 100%.
The corpus-level adaptive recall improvement rate was 100%.

## Observed capability gaps

`nextjs-framework-resolution-gap` remained an expected observational
`framework_resolution` gap. All strategies returned `not_found` with
`SYMBOL_NOT_FOUND`; no unexpected resolver success occurred.

## Unresolved failures

None. No actual capability regression was identified by this acceptance run.

## Determinism

Two policy-enforced offline executions produced byte-identical JSON and Markdown
reports and the same canonical suite hash. Output directory and cache path were
not present in the reports.

## Commands

```bash
npm ci
npm run typecheck
npm run build
npm run benchmark:real-repos:prepare -- \
  --corpus benchmarks/real-repositories/corpus.json \
  --cache <temporary-cache>
npm run benchmark:real-repos -- \
  --corpus benchmarks/real-repositories/corpus.json \
  --cache <temporary-cache> \
  --output <temporary-output-a>
npm run benchmark:real-repos -- \
  --corpus benchmarks/real-repositories/corpus.json \
  --cache <temporary-cache> \
  --output <temporary-output-b> \
  --policy
npm run test:real-repository-benchmark
npm run test:real-repository-benchmark:acceptance -- \
  --cache <temporary-cache>
npm test
git diff --check
```

This deterministic corpus measures the declared repository-understanding and
workspace-construction cases only. It does not establish general production
reliability or model superiority.
