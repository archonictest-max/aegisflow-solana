# AegisFlow — Autonomous Solana Micro-Treasury & Routing Sentinel

**AegisFlow** is a 4-agent autonomous Solana micro-treasury system, deterministic policy/anti-wash engine, live read-only mainnet evidence verifier, companion Next.js 15 dashboard, and complete deployment kit built for **OOBE Protocol's Steve Capital Agent Challenge** on Superteam Earn.

- **Live Public Dashboard (Netlify):** [https://aegisflow-solana.netlify.app](https://aegisflow-solana.netlify.app) *(public, read-only safe, configured via [`netlify.toml`](./netlify.toml))*
- **Challenge Listing:** [Build an Autonomous Capital Agent on Solana & Compete for $500 in Rewards](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)
- **Active Live Tracks:** **Main Bounty (250 USDC)** + **MultiHopper Routing Track (125 USDC)** *(Ace Data Cloud MCP module is included as an optional extensible dry-run/live pipeline)*
- **Sponsor & Platform:** [OOBE Protocol](https://www.oobeprotocol.ai/) · [Steve Capital OS](https://steve.oobeprotocol.ai/)
- **Submission Deadline:** **December 24, 2026 at 10:59 PM UTC** (`2026-12-24T22:59:00Z`)
- **Winner Announcement:** By **January 10, 2027**
- **Target Working Capital:** Lean **20–50 USDC** (default **30.00 USDC** Balanced example, designed to preserve `>= 20.00 USDC` core equity at all times)

---

## System Architecture

![AegisFlow — Autonomous Solana Micro-Treasury and Routing Sentinel Architecture](./public/diagrams/aegisflow-architecture.svg)

*Mermaid source: [`bounty-kit/diagrams/architecture.mmd`](./bounty-kit/diagrams/architecture.mmd) · X-ready raster export (`1600×900` PNG): [`public/diagrams/aegisflow-architecture.png`](./public/diagrams/aegisflow-architecture.png)*

### 4-Agent Hierarchy & Least-Privilege Boundaries

| Agent | Role | Allowed Protocols / MCP | Authority Limits | Config |
| --- | --- | --- | --- | --- |
| **`AegisFlow Commander`** | Master orchestrator, guardrails, regime matrix & kill-switch | OOBE SAP MCP + delegates | `6.00 USDC` max tx · `10.00 USDC` daily · `50 bps` max slip · `5.0%` 7d drawdown circuit breaker | [`commander-agent.json`](./bounty-kit/steve-capital/commander-agent.json) · [`commander-prompt.md`](./bounty-kit/steve-capital/commander-prompt.md) |
| **`AegisYield`** | Core USDC lending & guarded micro-DCA | Kamino, Jupiter, Orca, Meteora, Raydium (SAP MCP) | Supply-only, **zero borrow/leverage**, **zero external transfers**, `12h` reverse-swap cooldown | [`subagent-yield.json`](./bounty-kit/steve-capital/subagent-yield.json) |
| **`AegisRouter`** | Non-circular one-way capital distribution | MultiHopper MCP (Token-2022 wrapper + TRM Labs) + MagicBlock private SPL | **Strict DAG** (3-color DFS + Kahn's sort), dust `>= 0.50 USDC`, unique principal counted **1×**, keeps core `>= 20 USDC` | [`subagent-router.json`](./bounty-kit/steve-capital/subagent-router.json) |
| **`AegisIntel`** | Market intelligence & multimedia briefings | Ace Data Cloud hosted HTTP MCPs (`serp`, `flux`/`seedream`, `suno`/voice, `seedance`, platform) | **Read-only (`0` signing authority)**, **purchased paid credits only** (`6` distinct calls `>= 5` min) | [`subagent-intel.json`](./bounty-kit/steve-capital/subagent-intel.json) |

### Regime Allocation Matrix (Exact Basis-Point Math)

All capital allocations use exact integer micro-USDC math (`1 USDC = 1,000,000 micro-USDC`) and basis points summing strictly to `10,000 bps` (any 1-micro-USDC rounding remainder goes deterministically to the Kamino USDC Yield Core).

| Market Regime | AegisIntel Sentiment Score | Kamino USDC Yield | Spot SOL Micro-DCA | SOL Gas Reserve | Reserve & Routing |
| --- | --- | ---: | ---: | ---: | ---: |
| **Defensive** | `-100` to `-20` *(or high volatility / >5% drawdown)* | **70%** (`7,000 bps`) | **10%** (`1,000 bps`) | **10%** (`1,000 bps`) | **10%** (`1,000 bps`) |
| **Balanced** *(default)* | `-19` to `+39` *(normal volatility)* | **60%** (`6,000 bps`) | **20%** (`2,000 bps`) | **10%** (`1,000 bps`) | **10%** (`1,000 bps`) |
| **Opportunistic** | `+40` to `+100` *(normal volatility, no alerts)* | **45%** (`4,500 bps`) | **35%** (`3,500 bps`) | **10%** (`1,000 bps`) | **10%** (`1,000 bps`) |

> **30.00 USDC Balanced Conservation Example:** `18.00 USDC` Kamino (3 × `6.00` tranches) + `6.00 USDC` Spot DCA (5 × `1.20` buys) + `1.50 USDC` retained in SOL Gas sleeve = **`25.50 USDC` retained core** (`>= 20.00 USDC` floor) + **`4.50 USDC` one-way outbound DAG splits** (`3.75 USDC` across 5 MultiHopper routes + `0.75 USDC` MagicBlock private payout) = **`30.00 USDC` exact**.

---

## Bounty Track Coverage ($500 Total Pool)

| Track | Pool Breakdown | Key Qualification Requirements | Required X `@tags` | AegisFlow Proof Surface |
| --- | --- | --- | --- | --- |
| **Main Bounty** | **250 USDC** (1st `125` · 2nd `75` · 3rd `50` USDC) | `>= 20 USDC` (or SOL eq.) funded Steve Capital agent wallet on Solana mainnet, verified Steve Arena activity, public X post | `@OOBEonSol` `@SteveCapitalOS` | `/`, `/mandates`, `/simulator`, `/verify`, `commander-agent.json` |
| **MultiHopper Track** | **125 USDC** (Highest Volume `60` · Most Successful Transfers `40` · Best Agent Integration `25` USDC) | Non-custodial Token-2022 wrapper vault routes + TRM Labs screening on mainnet; principal counted **ONCE** per route; circular/self-transfers excluded | `@Multihopper` `@OOBEonSol` `@SteveCapitalOS` | `/router` (live DFS cycle detector), `/verify`, `subagent-router.json` |
| **Ace Data Cloud Track** | **$125 total value** (1st `75 USDC` · 2nd `$50` in Ace AI credits\*) | **`>= 5` successful paid service requests using purchased Ace credits** (free trial credits excluded; repetitive/artificial activity excluded) | `@acedatacloud` `@OOBEonSol` `@SteveCapitalOS` | `/intel` (6-step paid pipeline), `/verify`, `subagent-intel.json` |

*\*Transparent listing note: The Superteam Earn sidebar displays 8 USDC slots summing to 500 USDC, while the listing body specifies Ace Data Cloud 2nd place is **$50 in Ace AI credits** (and repeats MultiHopper's verification line at the end of the Ace section). Our submission kit accounts for both.*

---

## Companion Dashboard (7 Interactive Views)

Built with **Next.js 15 (App Router, React 19, TypeScript strict)**, **Tailwind CSS v4**, **Zod**, **Lucide**, and **Recharts** in a dark institutional quantitative aesthetic (`#070B12` canvas / `#0E1525` cards) with an explicit **Demo vs. Live Mainnet Read-Only** mode banner.

| Route | Page | What It Does |
| --- | --- | --- |
| `/` | **Command Center** | Live countdown to Dec 24, 2026 22:59 UTC, 3-track readiness scorecard, interactive 4-agent SVG hierarchy, and 20 / 30 / 50 USDC allocation bar. |
| `/mandates` | **Policy & Guardrail Lab** | Interactive mandate editor + **Test Action Gate** simulator triggering all 10 violation codes + one-click Steve Capital JSON export. |
| `/router` | **MultiHopper DAG Studio** | Visual node-and-edge SVG DAG, unique-principal-counted-once calculator, TRM Labs flag, and interactive **Inject Circular Loop** demo to prove real-time cycle rejection. |
| `/intel` | **Ace Data Cloud Intel Studio** | 6-step multimedia paid briefing deck (`SERP Search`, `SERP News`, `APY Benchmark`, `Infographic Image`, `Audio/Voice Recap`, `Short Video Clip`), paid-credit counter (`0/5 → 6/5`), prompt-uniqueness checker, dry-run preview, and receipt logger. |
| `/simulator` | **18-Day Treasury & Fee Simulator** | Deterministic projection engine (zero `Math.random()`) modeling Dec 6 → Dec 24, 2026 across 4 market scenarios (`Sideways`, `SOL Rally`, `SOL Pullback`, `Volatile`) × 3 regimes. |
| `/verify` | **Live Mainnet Evidence Verifier** | Read-only Solana mainnet JSON-RPC balance (`>= 20 USDC` eq.) & batch tx signature verifier (`<= 25`/call), Ace paid receipt checker, X `@handle` regex validator, exact **4-field Superteam Earn quick-paste kit**, and downloadable `SUBMISSION.md` + `evidence-bundle.json`. |
| `/playbook` | **Deploy Kit, Playbook & X Threads** | Interactive Day 1–18 checklist (`localStorage` persisted), copy-paste Steve Capital configs & MCP JSON snippets, and X thread cards with `<= 280` character badges. |

### API Routes (`src/app/api/**`)
- `POST /api/simulate` — Zod-validated deterministic 18-day simulation run
- `POST /api/verify/wallet` — Read-only Solana mainnet native `SOL` + canonical `USDC` (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) balance check
- `POST /api/verify/tx` — Batch (`<= 25`) read-only mainnet transaction verification + DAG/anti-wash audit
- `POST /api/ace/briefing` — Dry-run preview (default) or explicit server-side paid Ace MCP call when `ACEDATACLOUD_API_TOKEN` is set and `confirmPaidSpend: true`
- `POST /api/evidence/export` — Generates track scorecards, `SUBMISSION.md`, and `evidence-bundle.json`

---

## Live Deploy Kit (`bounty-kit/`)

| File | Description |
| --- | --- |
| [`bounty-kit/steve-capital/commander-agent.json`](./bounty-kit/steve-capital/commander-agent.json) | Complete JSON configuration for `AegisFlow Commander` (mandates, regimes, circuit breakers, delegations, kill-switch) |
| [`bounty-kit/steve-capital/commander-prompt.md`](./bounty-kit/steve-capital/commander-prompt.md) | Copy-paste master system prompt for the Steve Capital UI |
| [`bounty-kit/steve-capital/subagent-yield.json`](./bounty-kit/steve-capital/subagent-yield.json) | `AegisYield` config (Kamino USDC + Jupiter/Orca/Meteora/Raydium micro-DCA) |
| [`bounty-kit/steve-capital/subagent-router.json`](./bounty-kit/steve-capital/subagent-router.json) | `AegisRouter` config (MultiHopper non-circular DAG + MagicBlock + TRM Labs) |
| [`bounty-kit/steve-capital/subagent-intel.json`](./bounty-kit/steve-capital/subagent-intel.json) | `AegisIntel` config (Ace Data Cloud 6-step paid briefing pipeline) |
| [`bounty-kit/mcp/mcp-workspace-config.json`](./bounty-kit/mcp/mcp-workspace-config.json) | Placeholder-only MCP connection template (OOBE SAP, MultiHopper, Ace Data Cloud hosted endpoints) |
| [`bounty-kit/playbook/18-day-arena-schedule.md`](./bounty-kit/playbook/18-day-arena-schedule.md) | Day-by-day execution calendar from Dec 6 to Dec 24, 2026 (22:59 UTC) with fee budget |
| [`bounty-kit/browser-onboarding-guide.md`](./bounty-kit/browser-onboarding-guide.md) | Step-by-step Phase 2 browser setup manual for Steve Capital, MultiHopper & Ace Data Cloud |
| [`bounty-kit/social/x-threads.md`](./bounty-kit/social/x-threads.md) | Publication-ready X threads & update templates — every tweet verified `<= 280` chars |
| [`bounty-kit/SUBMISSION-TEMPLATE.md`](./bounty-kit/SUBMISSION-TEMPLATE.md) | Top-of-file **4-field Superteam Earn modal quick-paste kit** + complete fill-in-the-blanks checklist mapped 1-to-1 to all 3 tracks |
| [`bounty-kit/diagrams/architecture.mmd`](./bounty-kit/diagrams/architecture.mmd) | Mermaid flowchart source |
| [`public/diagrams/aegisflow-architecture.png`](./public/diagrams/aegisflow-architecture.png) | X upload-ready `1600×900` dark-mode PNG export of [`aegisflow-architecture.svg`](./public/diagrams/aegisflow-architecture.svg) |

---

## Quickstart & Local Development

### Prerequisites
- Node.js `>= 20` (tested on Node `24.x`)
- `pnpm` `>= 9` (tested on pnpm `10.x`)

### Install & Run
```bash
pnpm install
cp .env.example .env.local   # optional; app works out-of-the-box in Demo Mode
pnpm dev                     # starts http://localhost:3000
```

### Environment Variables (`.env.example`)
```bash
# Optional custom read-only Solana mainnet HTTPS RPC (defaults to public mainnet-beta)
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com

# Optional public agent wallet address to pre-fill /verify (NEVER put private keys here)
NEXT_PUBLIC_AEGIS_AGENT_WALLET=

# Optional server-side Ace Data Cloud token for live MCP calls (keep secret, gitignored)
ACEDATACLOUD_API_TOKEN=
```

---

## Companion CLI Commands

Run deterministic simulations, live read-only Solana wallet/tx checks, and evidence exports directly from the terminal:

```bash
# 1. Deterministic 18-day simulation (Dec 6 -> Dec 24, 2026)
pnpm aegis:simulate -- --capital 30 --regime balanced --scenario sideways

# 2. Read-only Solana mainnet wallet & signature verification
pnpm aegis:verify -- --wallet <YOUR_AGENT_WALLET_PUBKEY>

# 3. Export ready-to-submit SUBMISSION.md & scorecard (supports --demo)
pnpm aegis:export -- --demo --out /tmp/aegis-submission.md
```

---

## Automated Tests & Verification Suite

```bash
pnpm typecheck    # Strict TypeScript check (tsc --noEmit)
pnpm lint         # Next.js / ESLint static analysis
pnpm test         # Vitest unit, property & mocked RPC/API test suite
pnpm build        # Production Next.js build (Vercel compatibility check)
```

Key deterministic invariants tested:
- **Micro-USDC conservation:** Allocated sleeves always sum *exactly* to `totalCapitalMicroUsdc`.
- **Mandate gating:** All 10 violation codes (`KILL_SWITCH_ACTIVE`, `EXCEEDS_SINGLE_TX_CAP`, `EXCEEDS_DAILY_SPEND_CAP`, `EXCEEDS_MAX_SLIPPAGE`, `BREACHES_SOL_GAS_FLOOR`, `DRAWDOWN_CIRCUIT_BREAKER`, `PROTOCOL_NOT_ALLOWLISTED`, `TRM_SCREENING_REQUIRED`, `BELOW_DUST_THRESHOLD`, `BELOW_MINIMUM_BOUNTY_CAPITAL`) trigger deterministically.
- **DAG cycle & anti-wash detection:** Rejects self-transfers (`A→A`), 2-node & 3-node cycles (`A→B→A`, `A→B→C→A`), and historical edge reversals; counts multi-hop principal **strictly once** per route.
- **Ace qualification auditing:** Strictly excludes `free_trial`, `failed`, `dry_run`, and duplicate prompts; passes only at `>= 5` distinct paid `success` calls.
- **Read-only Solana RPC verification:** Validates base58 addresses/signatures, enforces allowlisted `https:` RPC URLs, verifies canonical USDC mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, and handles finality and timeouts cleanly.

---

## Deploying to Vercel

1. Push this repository to GitHub (verify `.env.local` is gitignored and zero real tokens are committed).
2. Import the repository in [Vercel](https://vercel.com/new) — `vercel.json` and Next.js 15 App Router are detected automatically.
3. Configure optional **Environment Variables** in Vercel Project Settings:
   - `SOLANA_RPC_URL` *(recommended: a dedicated read-only Solana mainnet HTTPS RPC endpoint to avoid public rate limits)*
   - `NEXT_PUBLIC_AEGIS_AGENT_WALLET` *(public base58 address only)*
   - `ACEDATACLOUD_API_TOKEN` *(server-side secret only — **never** prefix with `NEXT_PUBLIC_`)*
4. Deploy with `pnpm build` (Vercel runs automatically).

---

## Security & Compliance Model

- **Zero Custody / Zero Private Keys:** This repository contains **no** private keys, seed phrases, wallet signers, or transaction-broadcasting endpoints. All live wallet funding and signing happen strictly inside [Steve Capital](https://steve.oobeprotocol.ai/) under owner control.
- **Placeholder Credentials Only:** Every committed config uses safe placeholders (`YOUR_ACEDATACLOUD_API_TOKEN`, `<YOUR_AGENT_WALLET_PUBKEY>`).
- **SSRF-Hardened Read-Only RPC:** `SOLANA_RPC_URL` is read exclusively from server environment config (never arbitrary client-supplied URLs), restricted to `https:`, with an 8-second `AbortController` timeout and a `<= 25` signature batch limit.
- **Strict Anti-Abuse:** Zero wash trading, zero circular transfers, zero dust spam, and zero free-trial / repetitive Ace Data Cloud prompt inflation.
- **Live Mainnet Qualification Reminder:** Local simulation prepares and audits your configuration, while actual bounty eligibility requires executing live Solana mainnet activity in Steve Capital (`>= 20 USDC` wallet equity, qualifying non-circular MultiHopper route(s), and `>= 5` paid Ace Data Cloud requests using purchased credits) before **December 24, 2026 at 22:59 UTC**.

---

## Ecosystem & Sponsor Links

- **OOBE Protocol:** [oobeprotocol.ai](https://www.oobeprotocol.ai/) · X [`@OOBEonSol`](https://x.com/OOBEonSol) · [Discord](https://discord.gg/eM6SaDKBf) · [Telegram](https://t.me/+ndz4wdTyPOE4Y2U0)
- **Steve Capital OS:** [steve.oobeprotocol.ai](https://steve.oobeprotocol.ai/) · X [`@SteveCapitalOS`](https://x.com/SteveCapitalOS)
- **MultiHopper:** [multihopper.com](https://multihopper.com/) · [Agentic Integration Docs](https://dev-docs.multihopper.com/guides/agentic-integration) · X [`@Multihopper`](https://x.com/Multihopper)
- **Ace Data Cloud:** [platform.acedata.cloud](https://platform.acedata.cloud/) · X [`@acedatacloud`](https://x.com/acedatacloud)
- **Superteam Earn Listing:** [Steve Capital Agent Challenge](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)
