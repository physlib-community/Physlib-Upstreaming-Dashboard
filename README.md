# Physlib Upstreaming Dashboard

[Open the Register](https://physlib-community.github.io/Physlib-Upstreaming-Dashboard/) · [Explore Roadmaps](https://physlib-community.github.io/Physlib-Upstreaming-Dashboard/roadmaps.html)

Use the dashboard to plan how to move files from PhyslibAlpha into Physlib Core. It reads [Physlib](https://github.com/leanprover-community/physlib) and leaves the source repository unchanged.

1. **Register** — Search by Lean file or declaration. Select a file to inspect its authors, time in staging, dependencies and dependants. Select a declaration for its direct references and API map.
2. **Roadmaps** — Start with all waves visible. Select a wave to highlight it, or search for a target to see its prerequisites. The physics atlas shows connections between fields.
3. **Planner** — Choose **Plan this for Upstreaming** from a file or roadmap to open the board. Use the return link to resume your previous view. Assignments, status and notes stay in the current browser on this site. They do not transfer from the old domain. GitHub export is disabled.

## Scope and semantics

- **Alpha modules**: every `PhyslibAlpha/**/*.lean` source file from a pinned Physlib checkout.
- **Candidate to assess**: no detected `sorry`/`admit`, no Alpha imports and no same-path Core file. This is a **heuristic**, not a proof of readiness.
- **Alpha imports**: source-level imports under `PhyslibAlpha.*`, possibly requiring work to migrate.
- **Proof placeholder**: textual `sorry`/`admit` token outside comments/strings (heuristic, not a compiled proof check).
- **Core path overlap**: `Physlib/<relative path>.lean` already exists. Does not imply equivalent mathematics.
- **PR matches**: open Physlib pull requests that modify the Alpha file path or its mapped Core path. Other open Physlib PRs are shown separately.
- **City imports**: optional when its graph revision exactly matches the Physlib checkout; mismatches are reported and not combined.

The dashboard is advisory only and is not an official promotion, provenance, or review-certification system. Frontier is deliberately out of scope for v0.1; the architecture permits another source later without imposing dependencies.

## Run locally

Use Node.js 20+, Python 3, Git and a full [Physlib](https://github.com/leanprover-community/physlib) clone with its Lean toolchain available through Elan. Run these commands from the dashboard repository with an absolute path to Physlib.

```bash
export PHYSLIB_DIR=/path/to/physlib
npm test
(cd "$PHYSLIB_DIR" && lake build -KCI Physlib PhyslibAlpha)
npm run build
node scripts/build-register.mjs
npm run serve
```

Open http://localhost:4173/ after generation. The snapshot alone is insufficient for the Register. The second build step generates the file index, declaration details, roadmaps and planner data.

The scanner builds an offline snapshot without a token, but reports PR information as **unavailable** (rather than saying no PRs). To include actual PR data, run `GITHUB_TOKEN=... node scripts/fetch-prs.mjs prs.json` and then `PRS_JSON=prs.json PHYSLIB_DIR=/path/to/physlib npm run build`. To use an existing Physlib City snapshot, pass `CITY_GRAPH_JSON=/path/to/graph.json` too. The City snapshot must match the exact Git SHA. The scheduled workflow does not fetch City data.

## Automated build and deployment

`.github/workflows/pages.yml` checks out the latest Physlib, fetches all open Physlib PRs and changed filenames with pagination, builds and validates the snapshot, and publishes the site using GitHub Pages Actions. Scheduled refresh runs every six hours; a manual `workflow_dispatch` is also available. Refreshes fail closed on missing PR data or malformed snapshots.

**First-time Pages setup:** Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**. Then run the *Build upstreaming dashboard* workflow. GitHub Pages publishing depends on repository settings; committing this workflow does not by itself verify that deployment is live.

See [workflow runs](https://github.com/physlib-community/Physlib-Upstreaming-Dashboard/actions) for refresh and deployment status.

## Data contract

The `site/data/snapshot.json` generated file has `schemaVersion: 1`, the source repository and 40-character revision SHA, generated timestamp, availability for PR data, counts, module records, and open PRs. A missing graph or an outdated City graph never falsely claims to represent the same revision.

The source scanner is not Lean's parser or elaborator and cannot establish correct proofs, declaration-level dependencies, semantic duplication, style compliance, or maintainer approval. It is a discovery aid, not a CI replacement.

## Attribution

The scope and candidate classification follow patterns from [leanprover-community/upstreaming-dashboard-action](https://github.com/leanprover-community/upstreaming-dashboard-action), with local adaptation for Physlib. Source identity and revision-aware import semantics follow ideas documented in the [Physlib City graph contract](https://github.com/physlib-community/Physlib-City/blob/master/docs/graph-data-contract.md). No third-party source files are vendored.

## Alpha staging register

The default page is a file register with on-demand declaration details. Creation and latest edits use first-parent Git history at each path. Inactivity requires complete evidence, no substantive edits, no new downstream declaration users and no net decrease in transitive Alpha imports between window endpoints. The default is 30 days, with 60, 90, 180 and 365+ day options. A review flag never deletes a file. Each successful refresh contains a separately
generated `site/data/register.json`, built from the **same** Physlib checkout as
the module snapshot. The extractor imports the compiled Lean environment and
records direct type/value constant references, with module ownership determined
by Lean. It does not infer dependency edges from identifiers or imports. The
register displays named, non-internal declarations whose recorded source ranges
match their explicit declaration header; hidden/generated Alpha constants can
still contribute to the dependency inspector and coupling count.

File coupling counts distinct directly linked Alpha files, including peers that must move together. At declaration level, the unique union of direct Alpha outgoing and incoming references (excluding the
declaration itself) is the coupling score. Each level uses its own threshold. Green is zero; yellow is positive
and at or below the median of positive scores; red is above that median.
These are structural signals, not a determination that Core CI or review will pass.
Proof placeholders and path overlap are separate module-level warning signals.

Git dates use the earliest observed matching added header in the current staging
file's full history. Author date and commit author are shown as creation
provenance; the first-parent commit date on the checked-out branch measures staging duration. A path move or duplicate
header may limit accuracy, and absent evidence remains unknown.
API map inference requires an explicit exact declaration name and matching file
in a Physlib API map. Manual labels take precedence and are stored in
[`config/api-maps.json`](config/api-maps.json) as an object mapping exact declaration IDs to labels.
From the inspector, propose a prefilled issue or edit the registry through
GitHub. Maintainers merge registry changes via PR; the Pages workflow runs on
registry modifications and every six hours. No upstream changes are required.

## Upstream Roadmaps

Field and API map filters select goals. The planner retains prerequisites across field boundaries. Within each wave you can rank tasks by impact, direct dependants, declaration count or age. This ranking is a suggestion. Follow dependency arrows and check overlapping PRs before merging. Proposed Core destinations require review.

The six-hour register build emits data/roadmaps.json from the same Physlib revision. File imports and exported type and body references determine the edges. Iterative Kosaraju groups cycles, then Kahn scheduling assigns the earliest dependency wave. Weak components define separate workstreams. These graph passes take O(V + E) time and space. The browser sorts selected units by wave and computes downstream reach only on demand. Unlocks count global files with a single last prerequisite after earlier waves.

Whole-file planning can overestimate the work for an isolated theorem. Missing Alpha modules block the affected routes. Check PR links, shared imports, destination files and Core CI before moving code. Wave independence covers known dependencies and distinct default paths only.

Run npm test for correctness. For a synthetic two-predecessor DAG, run the following separately from the Lean build.

```sh
for n in 100000 500000 1000000; do
  node --max-old-space-size=4500 scripts/benchmark-roadmaps.mjs "$n"
done
```

### Dependency and activity evidence

The snapshot preserves source imports. The file inspector compares the original and proposed transitive prerequisite counts. The scheduler, file coupling and inspector use the same proposed graph. Native type and proof references add deduplicated edges even across multiple imports. All direct mathematical imports stay. Only import-only modules without owned constants qualify as umbrellas. Syntax, tactics and notation commands disqualify a module. For an Alpha leaf, replace umbrella imports with used providers and check the whole proposal together using `lake env lean --stdin`. Keep the original on failure, timeout, ambiguous syntax, missing modules or possible downstream re-export. This checks elaboration, not semantic equivalence. No Physlib sources are edited.

At Physlib 84738ad5 the source scan found 1,087 Alpha modules and no imported structural umbrellas. LocalFieldAlgebra/Invariants retained 191 transitive imports and LocalCovFieldAlgebra/MassWeight/Filtration retained 190. No removal needed compilation. The two-layer fixture in test/refine.test.mjs uses a simulated compiler and reduces four prerequisites to two on success only. Real Lean validation requires the Pages toolchain.

The progress metric always compares transitive source imports at the two endpoints. An intervening decrease that reverses before the end does not count. Adoption compares adjacent first-parent Alpha revisions using declaration references grouped by provider and consumer file. Changing declaration names within a relationship adds no user. Git-detected moves carry relationships forward. Undetected moves can appear new. Core-only revisions are outside this sampling scheme. Every window needs a baseline and all intervening snapshots. Missing coverage blocks deletion review. New relationships are linked to the establishing commit, even if subsequently removed.

Pages caches compact per-revision usage graphs under .source/usage. To fill gaps, dispatch the build with a positive backfill count, newest missing first, or run `node scripts/backfill.mjs 2` against a trusted full checkout with Lean installed. This builds historical code in a disposable worktree. Use small batches within runner limits. Cache eviction or incompatible historical toolchains leave explicit gaps. A normal refresh captures the current graph only.

For reproducible extraction comparisons run `node scripts/benchmark-history.mjs old.jsonl new.jsonl` with native exports. It checks equality and times graph construction including module comparison, excluding Lean builds and file parsing. A synthetic two-snapshot test (20,000 constants each, 1,000 modules, 10 changed, Node 24) measured 112 ms full and 56 ms incremental in one run. This does not estimate Lean build time.

Edit classification uses file-level first-parent blobs. Import, whitespace, copyright and linter-only changes are maintenance. Recognised API migrations require toolchain or manifest changes. Commit titles are retained for review. Neither title nor bulk size suppresses edits. Unknown changes count as development, including unfamiliar compatibility repairs. Formatting within strings and import-only changes that alter elaboration can be missed. Git moves may reset path age independently of substantive history.

| Physlib PR | Maintenance including compatibility | Development or uncertain |
| --- | ---: | ---: |
| [2405](https://github.com/leanprover-community/physlib/pull/2405) | 74 | 53 |
| [2120](https://github.com/leanprover-community/physlib/pull/2120) | 65 | 36 |
| [2552](https://github.com/leanprover-community/physlib/pull/2552) | 0 | 5 |

These are observed file classifications, not accuracy estimates. The last row includes four creations. All recommendations are advisory.

Run `PHYSLIB_DIR=/path/to/physlib node scripts/check-history.mjs --source-only` to reproduce the table and verify the two trace-lemma uses in #2552. PR CI additionally builds the parent and merge revisions, checks the native adoption event and compiles a temporary umbrella around the real FieldEquation imports. It also checks that dropping all providers fails. These two snapshots alone cannot establish a complete 30-day window.

### Which lemmas can move independently?

Open **Lemmas** to search by declaration, source file or a referenced Physlib name.
The default list includes explicit Alpha lemmas and theorems whose elaborated
statements reference Physlib and whose statements and proofs contain no direct
Alpha references. Same-file helpers and generated constants count. Dependants
do not block a move. The most reused candidates appear first.

The additional filters separate Alpha dependencies in the statement from those
confined to the proof. Unavailable proofs and direct uses of Lean's sorryAx
cannot qualify. A statement with no direct Physlib reference and no Alpha
dependencies is listed separately. Expand a row's references or select the
lemma to inspect its declaration in the register.

The build writes data/lemmas.json from the revision-pinned native extraction.
This is a shortlist for review. A direct Physlib constant can be an instance
or a theorem. Notation, tactics and other elaboration requirements can still
require changes. Compile the lemma in the intended target module before moving it.

### Lemma roadmaps and planner

Open **Lemma roadmaps** or select **Roadmap** beside a lemma. The new pages use
`data/lemma-roadmaps.json` independently of the file graph. Filter lemma goals by
field and dependency classification, or search for an individual target. The
planner includes prerequisites outside the filters. Links preserve the selected
target, filters and ordering. Large selections start in the physics atlas.
Select a wave to browse 12 tasks per page with up to 36 nodes including
prerequisites. The planner and CSV retain the full selection. The atlas samples
large fields proportionally and displays exact task totals.

The build follows native Lean type and value references through Alpha constants,
including same-file definitions, private helpers and generated constants.
Cycles become joint tasks. A task's wave is one greater than its last prerequisite's
wave, or one for an independent task. Inspect a task to distinguish statement
dependencies from proof or definition dependencies. Missing or unregistered
constants, direct placeholders and unavailable lemma proofs trigger review
flags that propagate to dependants. Generated constants may move automatically
with their parent declarations. Inspect them before assigning work.

These plans preserve the current proof. They do not certify destination
compilation, detect every elaboration dependency or optimise proof rewrites.
Assignments, notes and status are local to this browser under a separate
`physlib-lemma:` key. Export the complete selection as CSV to share it.

### Lemma workstreams

The roadmap and planner compute weakly connected components before applying
filters. Two goals sharing a helper belong to the same stream even across fields.
Stream metrics cover the entire component. The summary below the filters
counts only selected goals and their prerequisites. Ready tasks have no pending
dependencies or review flags. Immediate impact counts unblocked tasks whose
sole prerequisite is ready now. Sort by size, immediate impact or ready tasks.

Open a target and choose **Show full stream** to explore related work.
Stream numbers are snapshot-specific. Links and CSV exports use a representative
lemma name as an anchor. If it disappears, reset the filter to select a new stream.
