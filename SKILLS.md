# ZenQua — Agent Skills Registry & Execution Policy

**Project:** ZenQua — Smart Water Conservation  
**Course:** Green Computing and Sustainable AI  
**Document type:** Project-level skill registry and execution policy  
**Baseline:** Phase 0 Revision 5 / v1.0  
**Applies to:** Antigravity coding agent, delegated agents, and human reviewers  
**Status:** Phase 0 Approved (Revision 5); Addy Osmani Agent Skills (`v0.6.19`) and Impeccable (`v4.13.2`) verified installed on workstation (`DEC-007` resolved)

---

## 1. Purpose and Important Distinction

This file defines **which agent skills ZenQua expects, when each skill must be used, and what evidence the agent must report**. It is a project policy and registry. It is not itself an executable Antigravity skill and it does not install any skills.

Do not confuse these three things:

1. **`SKILLS.md` (this file):** project-level policy that tells the agent which installed skills to discover and invoke for each kind of work.
2. **`SKILL.md` files:** the actual workflow instructions distributed by a skill package. Antigravity must discover and load the real `SKILL.md` from an installed plugin or skill directory.
3. **`AGENTS.md`:** project-wide agent instructions. It must explicitly tell Antigravity to read this `SKILLS.md` at the start of every phase and follow its governance rules.

A skill must never be reported as “used” merely because its name appears in this file or because an installation command was attempted. A skill counts as **installed** only after its files are present and Antigravity can discover it. It counts as **used** only when the agent has loaded its actual instructions and followed the relevant workflow in the current phase.

## 2. Mandatory Startup Reading Order

At the start of every phase, new Antigravity session, or substantial task, the agent MUST:

1. Read `AGENTS.md`.
2. Read this `SKILLS.md` in full.
3. Read the relevant sections of `docs/PRD.md`.
4. Read `docs/DECISIONS.md` and `docs/PHASE_STATUS.md`.
5. Read the previous phase report and relevant ADRs.
6. Run the skill discovery/activation workflow described below.
7. Confirm the current phase, active gate, approved scope, and unresolved blockers before changing files.

If one of these files is missing, stale, contradictory, or inaccessible, report the exact issue. Do not silently invent the missing project rule.

## 3. Skill Execution Principles

- Use the **smallest relevant set** of skills for the task. Do not invoke every installed skill mechanically.
- Use `using-agent-skills` as the discovery/router workflow at the beginning of a phase or when uncertain which skill applies. Then load the specific skill(s) required by the work.
- Use the exact skill names exposed by the installed Antigravity plugin. If the current Antigravity build uses namespaced invocation, use the discovered namespace (for example, `/agent-skills:spec-driven-development`). Do not assume legacy shortcut commands such as `/build`, `/test`, or `/review` exist.
- Read the actual installed `SKILL.md` before claiming a workflow was followed. Respect the skill's full steps, checkpoints, and verification requirements; do not cherry-pick only its title or summary.
- Consult official, current framework/vendor documentation when implementing version-sensitive APIs, SDKs, authentication, database, deployment, or AI-provider integrations. Use `source-driven-development` for such work when available.
- Never fabricate skill installation, execution, test results, audit results, performance numbers, accessibility scores, or deployment success.
- If a required skill is unavailable, mark it `NOT INSTALLED` or `NOT EXECUTED`, explain the impact, and follow the blocking/fallback policy in Section 8.
- Skill instructions do not override the ZenQua PRD, locked ADRs, security requirements, user approval gates, or applicable safety constraints.
- A specialist subagent/persona (for example, security auditor or code reviewer) is not the same thing as a skill. Report them separately.

## 4. Skill Registry

### 4.1 Addy Osmani — Agent Skills

**Repository:** <https://github.com/addyosmani/agent-skills>  
**Antigravity setup guide:** <https://github.com/addyosmani/agent-skills/blob/main/docs/antigravity-setup.md>  
**Requirement:** Core engineering workflow pack. Install and verify before Phase 1 unless the user explicitly approves a formal waiver ADR.

The official upstream repository currently contains **26 skills total**: **25 lifecycle skills** plus **1 `using-agent-skills` meta-skill**. Within ZenQua's internal `SKILLS.md` taxonomy below, those 26 skills are organized as **1 meta-skill (`using-agent-skills`)**, **18 core workflow skills**, and **7 contextual skills** (`1 + 18 + 7 = 26`). Earlier Phase 0 snapshots that cited 19 skills or misgrouped the meta-skill into the core count are superseded; always re-verify the live catalog during installation rather than hard-coding counts as permanent requirements.

#### Meta-skill (discovery & routing — 1 skill)

| Skill name | ZenQua usage | When required |
|---|---|---|
| `using-agent-skills` | Discover and route tasks to the correct workflow skills | Start of every phase/session and whenever skill selection is unclear |

#### Core workflow skills (18 skills)

| Skill name | ZenQua usage | When required |
|---|---|---|
| `spec-driven-development` | Convert product/technical requirements into reviewed specs and acceptance criteria before implementation | Phase 0 changes, Phase 1, and every material feature/scope change |
| `planning-and-task-breakdown` | Decompose an approved phase into sequenced, verifiable tasks | Start of every phase |
| `incremental-implementation` | Implement thin, testable vertical slices rather than large unverified batches | Phases 2–9 whenever code/config is implemented |
| `test-driven-development` | Define/execute tests around domain logic, API behavior, UI flows, regressions, and bug fixes | Phases 2–9 for code changes; mandatory for critical calculations and security rules |
| `source-driven-development` | Verify framework, SDK, provider, and platform behavior against current authoritative documentation | Any version-sensitive integration or implementation; especially Phases 2–6 and 8 |
| `api-and-interface-design` | Design stable REST endpoints, request/response schemas, error contracts, and OpenAPI boundaries | Phases 2–3 and whenever API contracts change |
| `frontend-ui-engineering` | Build maintainable, responsive, accessible frontend experiences | Phases 1, 4, 5, and UI changes in Phases 7–9 |
| `documentation-and-adrs` | Record architectural decisions, API behavior, operational instructions, and reasons for changes | Every phase when baseline decisions/docs change; mandatory for material architecture changes |
| `code-review-and-quality` | Review changes for correctness, maintainability, consistency, and regression risk | Before every phase report and before any release candidate |
| `security-and-hardening` | Review authentication, authorization, validation, secrets, rate limits, privacy, and abuse paths | Phases 2–3, 6–9; mandatory for all private API and AI-context work |
| `performance-optimization` | Measure and improve database/API/UI performance without speculative optimization | Phases 4–5 and 7–9; whenever performance regressions appear |
| `accessibility-engineering` | Audit and remediate accessibility against the project's WCAG 2.2 AA target | Phases 1, 4, 5, and 7; recheck after material UI changes |
| `browser-testing-with-devtools` | Verify browser-visible behavior and diagnose runtime/performance issues | Phases 4, 7, and browser-facing work in Phases 8–9 |
| `debugging-and-error-recovery` | Reproduce, isolate, fix, and add regression protection for defects | Whenever a defect, failed build, failed test, or runtime error occurs |
| `git-workflow-and-versioning` | Maintain safe branches, atomic commits, and traceable changes | Phases 2–9 whenever Git workflow is available/configured |
| `ci-cd-and-automation` | Build automated quality checks, workflows, and deployment automation | Phases 2, 7, 8, and 9 |
| `observability-and-instrumentation` | Add structured logs, health checks, metrics, traces, and actionable alerts | Phases 3, 6, 8, and 9 |
| `shipping-and-launch` | Prepare release, deployment, rollout, rollback, and launch checklists | Phases 8–9 |

#### Contextual skills (7 skills — invoke when the trigger applies)

| Skill name | Trigger in ZenQua |
|---|---|
| `constraint-driven-development` | Quality thresholds, project constraints, or Definition of Done are unclear or being revised |
| `context-engineering` | A complex task spans many files/modules or the agent's context must be curated to avoid omissions |
| `doubt-driven-development` | A high-impact assumption, unfamiliar integration, or potentially unsafe design needs adversarial verification |
| `code-simplification` | A completed change is overly complex, duplicated, or difficult to maintain; preserve behavior while simplifying |
| `deprecation-and-migration` | Removing/changing an API, schema, dependency, or user-facing behavior that may affect existing data/users |
| `interview-me` | User requirements are genuinely underspecified and one-at-a-time clarification is needed; do not use it to re-ask information already settled in the PRD |
| `idea-refine` | The user asks to explore alternative product/feature concepts before scope is locked |

The project does **not** require every contextual skill in every phase. The agent must explain why a contextual skill was or was not relevant when it materially affects the phase.

### 4.2 Impeccable — Design and UI Quality

**Repository:** <https://github.com/pbakaus/impeccable>  
**Documentation:** <https://impeccable.style/docs>  
**Requirement:** Mandatory from Phase 1 onward for design-system, web UI, mobile UI, responsive, accessibility, and visual-polish work. Installation must be verified before Phase 1 begins unless the user approves a formal waiver.

Use the installed Impeccable commands that match the task. Do not run every command indiscriminately.

| Impeccable command/workflow | ZenQua usage | Phase |
|---|---|---|
| `/impeccable init` | Establish product/design context and produce or update `PRODUCT.md`; inspect the existing repository before writing over existing context | Phase 1, then only when product context materially changes |
| `/impeccable shape` | Explore and define UX structure before committing to interface implementation | Phase 1 |
| `/impeccable document` | Capture the approved design system and conventions in `DESIGN.md` | Phase 1 and after an approved design-system change |
| `/impeccable critique <target>` | Review a focused page, flow, component, or screen for usability and visual quality | Phases 1, 4, 5, and 7 |
| `/impeccable audit <target>` | Audit applicable accessibility, responsiveness, theming, and technical UI quality | Phases 4, 5, and 7 |
| `/impeccable adapt <target>` | Check/adapt a screen across device sizes or supported platform conventions | Phases 4–5 and 7 |
| `/impeccable polish <target>` | Final UI refinement after functional and accessibility requirements are met | Phases 4–5 and 7 |
| `/impeccable harden <target>` | Check empty/error/overflow/edge cases and robust interaction behavior | Phases 4–5 and 7 |
| `/impeccable optimize <target>` | Improve loading/rendering when actual evidence identifies a UI performance issue | Phases 4, 5, and 7 |
| `/impeccable onboard <target>` | Design first-run, onboarding, and empty-state experiences | Phase 4–5; detailed flow is planned in Phase 1 |
| `npx impeccable detect ...` | Run deterministic design-pattern checks on relevant source/rendered UI; record command and result | Phases 4, 5, 7, and CI if practical |

**Important platform handling:** ZenQua has a web client and a Flutter client. Do not blindly apply web-specific conventions to Flutter. For web, use the web design system. For Flutter, use native/adaptive platform conventions and confirm Impeccable's current Flutter support and `PRODUCT.md` platform configuration before using its native audit/adapt workflow. If support is incomplete, use Impeccable for applicable design critique plus Flutter DevTools, platform guidelines, and manual device verification; clearly record the limitation.

### 4.3 Apple Design / Human Interface Guidelines

**Official HIG:** <https://developer.apple.com/design/human-interface-guidelines/>  
**Apple Design Resources:** <https://developer.apple.com/design/resources/>  
**Status from Phase 0 audit:** No dedicated Apple Design skill was found installed. Treat Apple HIG as the approved reference fallback, not as an installed skill.

Use Apple HIG for iOS-specific navigation, controls, interaction conventions, accessibility, safe areas, platform behavior, and app-store expectations. Do not force iOS-specific patterns onto Android or the web client.

For Android-specific patterns, use current official Android/Material guidance. For the web client, use the ZenQua design system, responsive web conventions, and WCAG requirements.

If a dedicated third-party Apple Design skill is discovered later:

1. Inspect its origin, `SKILL.md`, permissions, dependencies, and update status.
2. Confirm that it is actually discoverable by Antigravity.
3. Compare its recommendations with official Apple HIG.
4. Record it in the skills inventory before treating it as active.
5. Do not install or trust an unknown skill automatically.

### 4.4 Chrome DevTools Plugin

**Phase 0 reported status:** Installed as `chrome-devtools-plugin` v1.10.1, with the following skill set inventoried: `chrome-devtools`, `a11y-debugging`, `cookie-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`, and `troubleshooting`.

**Use:** Phases 4 and 7 for browser runtime inspection, network/console errors, cookie/session issues, accessibility debugging, LCP/performance diagnosis, and memory troubleshooting. Re-verify that the plugin is still enabled and its skills remain discoverable before use.

For Flutter mobile profiling, use Flutter DevTools and platform-native tooling as appropriate; Chrome DevTools is not a substitute for Flutter runtime profiling.

### 4.5 Skill Discovery Utility and Antigravity Built-ins

- `find-skills` is a discovery utility. Use it when searching for an additional skill that solves a real ZenQua need. Do not install unrelated skills just to increase the inventory.
- Antigravity built-ins (for example, `agy-customizations`, `plugin`, `antigravity-guide`, and `run-workflow`) may be used when their documented purpose applies. They are platform capabilities, not substitutes for the core engineering workflows above.
- Only include a skill in a phase report if the agent actually opened/loaded the installed instructions and performed the workflow.

## 5. Phase-to-Skill Execution Matrix

The table below sets the minimum expected skill workflows. The agent still must apply additional relevant skills when a task trigger occurs.

| Phase | Minimum Addy Osmani workflows | Impeccable / platform references | Other verification tools |
|---|---|---|---|
| **0 — Product Definition & Repository Reconnaissance** | `using-agent-skills`, `spec-driven-development` (review requirements only), `planning-and-task-breakdown`, `documentation-and-adrs`, `source-driven-development` where tool/version claims are verified | Not yet required for visual implementation; confirm install/readiness and record status | Inventory actual installed skills, versions, paths, plugin discovery and blockers |
| **1 — UX Research, IA & Design System** | `using-agent-skills`, `spec-driven-development`, `planning-and-task-breakdown`, `frontend-ui-engineering`, `accessibility-engineering`, `documentation-and-adrs`, `code-review-and-quality` | Impeccable `init`, `shape`, `document`, `critique`; Apple HIG for iOS; official Android guidance for Android; review user-provided Awwwards references and catalogue them in `docs/design/REFERENCES.md` with a note explaining what each reference is useful for; do not copy a reference site verbatim | Wireframe/design review, responsive-state matrix, WCAG planning, parity matrix |
| **2 — Engineering Foundation & Monorepo** | `planning-and-task-breakdown`, `source-driven-development`, `incremental-implementation`, `test-driven-development`, `git-workflow-and-versioning`, `ci-cd-and-automation`, `documentation-and-adrs`, `code-review-and-quality` | Only use Impeccable if an actual UI surface is being built | Toolchain/build checks, clean-clone setup, CI logs, Docker health |
| **3 — Backend, Database, Authentication & API Contract** | `api-and-interface-design`, `source-driven-development`, `incremental-implementation`, `test-driven-development`, `security-and-hardening`, `observability-and-instrumentation`, `documentation-and-adrs`, `code-review-and-quality` | Not normally required | OpenAPI validation, Prisma migration checks, JWT/JWKS verification, RBAC/BOLA tests |
| **4 — Web Application (Next.js)** | `frontend-ui-engineering`, `incremental-implementation`, `test-driven-development`, `browser-testing-with-devtools`, `accessibility-engineering`, `performance-optimization`, `debugging-and-error-recovery`, `code-review-and-quality` | Impeccable `critique`, `audit`, `adapt`, `harden`, `polish`, `optimize` as relevant | Chrome DevTools, browser E2E, responsive checks, `impeccable detect` |
| **5 — Mobile Application (Flutter)** | `frontend-ui-engineering`, `incremental-implementation`, `test-driven-development`, `source-driven-development`, `accessibility-engineering`, `debugging-and-error-recovery`, `code-review-and-quality` | Impeccable mobile/adaptive workflow where supported; Apple HIG for iOS; Android platform guidance for Android | Flutter analyze/test, Flutter DevTools, emulator/device matrix, platform build checks |
| **6 — Water Intelligence, Groq AI & Sustainable AI** | `source-driven-development`, `incremental-implementation`, `test-driven-development`, `security-and-hardening`, `performance-optimization`, `observability-and-instrumentation`, `documentation-and-adrs`, `code-review-and-quality` | UI critique/audit only if AI screens or recommendation interfaces change | Deterministic calculation tests, quota/fallback tests, token/call budgets, latency/payload measurement |
| **7 — Full QA, Security, Performance & Cross-Platform Parity** | `test-driven-development`, `code-review-and-quality`, `security-and-hardening`, `performance-optimization`, `accessibility-engineering`, `browser-testing-with-devtools`, `debugging-and-error-recovery`, `code-simplification` when useful | Impeccable `critique`, `audit`, `adapt`, `harden`, `polish` as relevant | Regression/E2E, BOLA isolation, OWASP review, WCAG 2.2 AA, load test, parity test, `impeccable detect` |
| **8 — Staging Deployment & Release Candidate** | `ci-cd-and-automation`, `shipping-and-launch`, `observability-and-instrumentation`, `security-and-hardening`, `source-driven-development`, `documentation-and-adrs`, `code-review-and-quality` | Only if release UI changes | Staging smoke tests, migration rehearsal, backup/restore and rollback verification, logs/metrics |
| **9 — Production Launch, Monitoring & UAS Evaluation** | `shipping-and-launch`, `observability-and-instrumentation`, `documentation-and-adrs`, `performance-optimization`, `security-and-hardening`, `code-review-and-quality` | Final targeted UI critique/audit if any final UI changes | Production smoke test, monitoring evidence, runbook, user guide, demo script, Green Computing evidence |

**Every phase:** invoke `using-agent-skills` at startup (or verify the host's native discovery behavior), plan with `planning-and-task-breakdown`, and perform a final `code-review-and-quality` pass before submitting the phase report. This does not mean every other listed skill must be loaded regardless of relevance.

## 6. Installation and Verification Procedure

Installation commands below are based on the upstream project documentation and must be checked against the current Antigravity version before execution. Do not run unverified copied commands with elevated permissions.

### 6.1 Addy Osmani Agent Skills — Antigravity

The upstream Antigravity guide documents native plugin installation:

```powershell
& "$env:USERPROFILE\.gemini\bin\agy.exe" plugin install https://github.com/addyosmani/agent-skills.git
```

If `agy.exe` is on `PATH`, the shorter command is:

```powershell
agy plugin install https://github.com/addyosmani/agent-skills.git
```

Then:

1. Restart/reload Antigravity so the plugin is discovered.
2. Verify the plugin list:

   ```powershell
   & "$env:USERPROFILE\.gemini\bin\agy.exe" plugin list
   ```

3. If a local clone is used, validate the cloned plugin with the upstream-supported validation command:

   ```powershell
   & "$env:USERPROFILE\.gemini\bin\agy.exe" plugin validate "D:\path\to\agent-skills"
   ```

4. In a fresh Antigravity session, inspect the namespaced skill catalog (the upstream guide documents direct namespaced invocation for affected CLI versions), then invoke the exact discovered skill names. Examples:

   ```text
   /agent-skills:using-agent-skills
   /agent-skills:spec-driven-development
   /agent-skills:planning-and-task-breakdown
   ```

5. Confirm the plugin and skill files are present in the actual active Antigravity plugin directory. The current upstream guide documents `~/.gemini/config/plugins/agent-skills/` as the install location for the native plugin; do not assume an older legacy directory is active.

### 6.2 Impeccable — Antigravity

From the ZenQua project root, use the upstream installer:

```powershell
npx impeccable install
```

Select the Antigravity integration and the intended project/global scope when prompted, accept the relevant setup hook where supported, and reload Antigravity. Then run:

```text
/impeccable init
```

Verify the installed skill files and the generated/updated project context before claiming success. Do not overwrite an existing `PRODUCT.md` without first reading and reconciling its content with `docs/PRD.md` and the approved product decisions.

### 6.3 Record the Inventory

After installation, update the table in `docs/PHASE_STATUS.md` with:

- Package/repository name and URL.
- Installed version, tag, commit, or lock/hash when available.
- Exact active installation path.
- Exact skill names detected.
- Verification method and result.
- Whether the relevant skill instructions were read.
- Any Antigravity discovery limitations or restart required.

Do not record API keys, tokens, secret values, or private credential contents in these files.

## 7. Skill Evidence Required in Every Phase Report

Add a dedicated section named **“Skills Used and Verification Evidence”** to every `docs/reports/PHASE_<N>_REPORT.md`.

Use this table:

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` | USED / NOT AVAILABLE / NOT RELEVANT | Exact discovered source | How task was routed | Relevant output or checkpoint | Any issue |
| `<specific skill>` | USED / NOT AVAILABLE / NOT RELEVANT | Exact `SKILL.md` path and version | Steps actually executed | Tests/review/docs evidence | Any issue |
| Impeccable | USED / NOT INSTALLED / NOT RELEVANT | Exact skill path and command | Commands actually run | Audit/critique/detect result | Any issue |
| Apple HIG / platform reference | CONSULTED / NOT CONSULTED / NOT RELEVANT | Official URL and section | Platform decision informed | Design notes/screenshots | Any issue |

Also include:

- Skills discovered but **not used**, with a short reason when relevant.
- Skills expected but unavailable, and whether this blocks the phase.
- The command(s) used to verify installation/discovery.
- A statement that no skill use, test, audit, or result was fabricated.

Screenshots or command outputs should be attached when they materially prove UI or tool execution. Redact secrets and personal data.

## 8. Blocker and Waiver Policy

The following conditions block a phase gate unless the user approves a formal written waiver:

1. Addy Osmani Agent Skills core pack is not installed/discoverable before Phase 1.
2. Impeccable is not installed/discoverable before Phase 1 design work.
3. A skill marked mandatory for the active phase is unavailable and no approved equivalent/fallback exists.
4. The agent cannot prove it loaded and followed the installed workflow but reports the skill as used.

A fallback is not self-approved by the coding agent. It must be proposed in `docs/DECISIONS.md` and documented as an ADR with:

- The unavailable skill and reason.
- Affected phases and expected quality impact.
- The proposed substitute (official documentation, native tooling, or another verified skill).
- Residual risk and verification evidence.
- Explicit user approval.

The Apple Design skill is **not a blocker** if unavailable because official Apple HIG and Design Resources are the authorized fallback. This fallback must still be cited in the design report.

## 9. Governance Alignment with `AGENTS.md`

The root [`AGENTS.md`](AGENTS.md) (Section 4 — *Mandatory Skill Governance*) enforces this registry by requiring Antigravity to:

- Read [`SKILLS.md`](SKILLS.md) in full together with [`docs/PRD.md`](docs/PRD.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md), the previous phase report, and relevant ADRs at the start of every phase, session, or substantial task.
- Follow the Phase-to-Skill Execution Matrix (Section 5 of this file) using the smallest relevant set of installed skills.
- Load and read the actual installed `SKILL.md` for every workflow claimed as used, using exact discovered/namespaced invocations without fabricating installation or execution.
- Include the mandatory **Skills Used and Verification Evidence** section (Section 7 of this file) in every phase report, stop at the phase gate, and wait for explicit user approval.

`SKILLS.md` does not alter the locked 10-phase roadmap (`Phase 0`–`Phase 9`) or technology baseline.

## 10. Remaining Phase 0 Skill-Gate Actions

All Phase 0 documentation reconciliation tasks (registering `SKILLS.md`, updating [`AGENTS.md`](AGENTS.md), correcting cross-references and upstream setup URLs, reconciling [`docs/PRD.md`](docs/PRD.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md), [`docs/design/REFERENCES.md`](docs/design/REFERENCES.md), and [`docs/reports/PHASE_0_REPORT.md`](docs/reports/PHASE_0_REPORT.md)) were completed on 2026-12-08.

Only the following workstation / user-gate actions remain open before Phase 1 may begin:

- [ ] Install Addy Osmani Agent Skills and Impeccable, reload Antigravity, and verify their actual presence and discoverability in the active plugin/skill catalog — OR obtain an explicit user-approved written waiver ADR per Section 8 (`DEC-007`).
- [ ] Keep Phase 1 blocked until `DEC-007` is resolved and explicit `APPROVE PHASE 0` is granted by the user.

## 11. Upstream References

- Addy Osmani Agent Skills repository: <https://github.com/addyosmani/agent-skills>
- Addy Osmani Antigravity setup: <https://github.com/addyosmani/agent-skills/blob/main/docs/antigravity-setup.md>
- Addy Osmani skill catalog: <https://github.com/addyosmani/agent-skills/blob/main/README.md>
- Impeccable repository: <https://github.com/pbakaus/impeccable>
- Impeccable documentation: <https://impeccable.style/docs>
- Apple Human Interface Guidelines: <https://developer.apple.com/design/human-interface-guidelines/>
- Apple Design Resources: <https://developer.apple.com/design/resources/>

---

**End of ZenQua Skills Registry.**
