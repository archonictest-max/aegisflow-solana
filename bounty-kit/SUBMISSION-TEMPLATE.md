# AegisFlow — Superteam Earn Submission Template

> **Listing:** [Build an Autonomous Capital Agent on Solana & Compete for $500 in Rewards](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)  
> **Sponsor:** OOBE Protocol ([oobeprotocol.ai](https://www.oobeprotocol.ai/) · [steve.oobeprotocol.ai](https://steve.oobeprotocol.ai/))  
> **Hard Deadline:** **December 24, 2026 at 10:59 PM UTC** (`2026-12-24T22:59:00Z`)  
> **Winner Announcement:** By **January 10, 2027**  
> **How to use:** Replace every `<...>` placeholder with verified live data (or auto-generate and copy each modal field directly from AegisFlow's `/verify` page or `pnpm aegis:export`). **Never include private keys, seed phrases, or raw API bearer tokens.**

---

## Quick Paste: Exact 4 Superteam Earn Modal Fields

> **Submission Notice:** You can edit this submission until the bounty deadline (**December 24, 2026 at 10:59 PM UTC**). Submitting consumes **1 Superteam Earn credit**. Replace every `<...>` placeholder with your real public URL, funded Steve Capital agent wallet (`>= 20 USDC` eq.), finalized mainnet transaction signatures, and live X URLs before clicking **Submit**.

### Field 1 — `Link to Your Submission *` *(required)*
> *"Make sure this link is accessible by everyone!"* — Use your **public** Vercel dashboard URL (preferred) or public GitHub repository URL. **Never** submit `localhost` or `127.0.0.1`.

```text
https://<YOUR_PUBLIC_VERCEL_URL_OR_GITHUB_REPO_URL>
```

### Field 2 — `Tweet Link` *(optional — recommended for all 3 tracks)*
> Paste your primary **public** X launch thread URL (Thread 1) tagging `@OOBEonSol`, `@SteveCapitalOS`, `@Multihopper`, and `@acedatacloud`.

```text
https://x.com/<YOUR_X_HANDLE>/status/<LAUNCH_THREAD_TWEET_ID>
```

### Field 3 — `Share your agent wallet address + any transaction link on Solana explorer / solscan if relevant. *` *(required)*
> Includes your Steve Capital agent wallet public address plus both **Solana Explorer** and **Solscan** links for Main Bounty activity and qualifying non-circular **MultiHopper** routes.

```text
Agent Wallet (Solana Mainnet): <YOUR_AGENT_WALLET_PUBKEY>
- Solana Explorer: https://explorer.solana.com/address/<YOUR_AGENT_WALLET_PUBKEY>
- Solscan: https://solscan.io/account/<YOUR_AGENT_WALLET_PUBKEY>

Initial Funding (>= 20 USDC eq.):
- Explorer: https://explorer.solana.com/tx/<FUNDING_TX_SIG>
- Solscan: https://solscan.io/tx/<FUNDING_TX_SIG>

Main Track DeFi Transactions (Kamino Yield + DEX Micro-DCA):
- Kamino Supply #1: https://explorer.solana.com/tx/<KAMINO_TX1_SIG> | https://solscan.io/tx/<KAMINO_TX1_SIG>
- DEX Micro-DCA #1: https://explorer.solana.com/tx/<DCA_TX1_SIG> | https://solscan.io/tx/<DCA_TX1_SIG>

MultiHopper Non-Circular DAG Routes (Token-2022 + TRM Labs, principal counted 1x):
- Route #1 (commander -> gas_reserve, <2> hops, <0.75> USDC): https://explorer.solana.com/tx/<MH_TX1_SIG> | https://solscan.io/tx/<MH_TX1_SIG>
- Route #2 (commander -> cold_savings, <3> hops, <0.75> USDC): https://explorer.solana.com/tx/<MH_TX2_SIG> | https://solscan.io/tx/<MH_TX2_SIG>
- MagicBlock Private Reserve (optional): https://explorer.solana.com/tx/<MB_TX_SIG> | https://solscan.io/tx/<MB_TX_SIG>
```

### Field 4 — `Anything Else?` *(optional — high-signal proof summary for judges)*
> Concise copy-paste block linking your GitHub repo, dedicated MultiHopper & Ace Data Cloud X threads, Ace Data Cloud MCP + `>= 5` paid request proof, Steve Arena snapshot, architecture diagram, and 4-agent summary.

```text
Project: AegisFlow — Autonomous Solana Micro-Treasury & Routing Sentinel (competing in all 3 tracks: Main Bounty, MultiHopper, Ace Data Cloud).

4-Agent Hierarchy (Steve Capital OS):
- AegisFlow Commander: 10 deterministic guardrails (6 USDC max tx, 10 USDC/day, <= 50 bps slip, >= 0.025 SOL gas, 5% 7d drawdown stop, 12h reverse-swap cooldown, kill-switch) & dynamic regimes (Defensive 70/10/10/10, Balanced 60/20/10/10, Opportunistic 45/35/10/10).
- AegisYield: Supply-only Kamino USDC lending + guarded Jupiter/Orca/Meteora/Raydium micro-DCA (zero borrow, zero external transfers).
- AegisRouter: Strict one-way MultiHopper Token-2022 DAG splits (3-color DFS + Kahn's cycle check, TRM Labs screened, principal counted 1x) + MagicBlock private SPL payout.
- AegisIntel: Read-only (0 signing keys) 6-step paid Ace Data Cloud MCP pipeline (SERP Search/News, Flux/Seedream infographic, Audio/Voice brief, Seedance motion loop, platform audit).

Key Links & Proofs:
- Public GitHub Repo: <GITHUB_REPO_URL>
- Live Companion Dashboard (7 views + read-only RPC verifier): <VERCEL_APP_URL>
- Architecture Diagram: <VERCEL_APP_URL>/diagrams/aegisflow-architecture.svg
- Steve Arena Profile / Rank Snapshot: <ARENA_PROFILE_URL_OR_SCREENSHOT_LINK>

Dedicated Partner X Threads (all public):
- MultiHopper Thread (@Multihopper @OOBEonSol @SteveCapitalOS): <X_THREAD_2_URL>
- Ace Data Cloud Thread (@acedatacloud @OOBEonSol @SteveCapitalOS): <X_THREAD_3_URL>
- Final Recap Post: <X_RECAP_URL>

Ace Data Cloud Paid Credits Proof (>= 5 distinct paid requests, free trial excluded):
- Purchased Credit & MCP Connection Proof (tokens masked): <ACE_PROOF_SCREENSHOT_URL>
- Completed Paid Requests (<6>/5): <REQ_ID_1>, <REQ_ID_2>, <REQ_ID_3>, <REQ_ID_4>, <REQ_ID_5>, <REQ_ID_6>
- Multimedia Briefing Outputs (infographic / audio / video): <ACE_MEDIA_LINKS>

Compliance: Zero wash trading, zero circular or self-transfers, unique MultiHopper principal counted once, retained agent equity >= 20 USDC eq.
```

---

## 1. Executive Summary

- **Project Name:** **AegisFlow** — *Autonomous Solana Micro-Treasury & Routing Sentinel*
- **Submitted Tracks:**
  - [ ] **Main Bounty** (250 USDC pool: 1st 125 / 2nd 75 / 3rd 50 USDC)
  - [ ] **MultiHopper Track** (125 USDC pool: 60 Highest Volume / 40 Most Successful Transfers / 25 Best Agent Integration)
  - [ ] **Ace Data Cloud Track** ($125 total value: 1st 75 USDC / 2nd $50 in Ace AI credits*)
- **Builder / Team Handle:** `<YOUR_SUPERTEAM_HANDLE>` · X: `<@YOUR_X_HANDLE>`
- **Steve Capital Agent Name:** `AegisFlow Commander` (+ sub-agents `AegisYield`, `AegisRouter`, `AegisIntel`)
- **Solana Mainnet Agent Wallet (Public):** `<YOUR_AGENT_WALLET_PUBKEY>`  
  Explorer: `https://explorer.solana.com/address/<YOUR_AGENT_WALLET_PUBKEY>`
- **Steve Arena Profile / Rank Snapshot:** `<ARENA_PROFILE_URL_OR_SCREENSHOT_LINK>` (Rank `#<RANK>` as of `<DATE_UTC>`)
- **Public GitHub Repository:** `<GITHUB_REPO_URL>`
- **Live Companion Dashboard (Vercel):** `<VERCEL_APP_URL>`
- **Demo Video / Walkthrough (Optional):** `<LOOM_OR_X_VIDEO_URL>`

> *\*Transparent Listing Note:* The Superteam Earn sidebar lists 8 USDC slots summing to 500 USDC, whereas the listing description states Ace Data Cloud 2nd place is **$50 in Ace AI credits** (and repeats MultiHopper's verification note at the end of the Ace Data Cloud section). All required evidence for both wordings is provided below.

---

## 2. Project Overview & Architecture

**AegisFlow** solves micro-treasury capital drift, fee erosion, and unsafe autonomous execution on lean Solana mainnet bankrolls (`20–50 USDC`). Built natively for OOBE Protocol's **Steve Capital OS**, it separates authority across **4 specialized agents**:

1. **`AegisFlow Commander`** — Enforces 10 deterministic policy guardrails (`6 USDC` max single tx, `10 USDC` daily cap, `50 bps` max slippage, `0.025 SOL` gas floor, `5%` weekly drawdown circuit breaker, `12h` reverse-swap cooldown, manual + automatic kill-switch) and adjusts capital weights across **3 market regimes** (`Defensive 70/10/10/10`, `Balanced 60/20/10/10`, `Opportunistic 45/35/10/10`).
2. **`AegisYield`** — Executes supply-only **Kamino** USDC lending deposits and guarded `USDC → SOL` micro-DCA fills across **Jupiter**, **Orca**, **Meteora**, and **Raydium** via OOBE SAP MCP. Zero leverage, zero external transfer rights.
3. **`AegisRouter`** — Executes strictly non-circular, one-way **Directed Acyclic Graph (DAG)** splits via **MultiHopper** non-custodial Token-2022 wrapper vaults (**TRM Labs** screened) and **MagicBlock** private SPL payouts. Enforces unique-principal-counted-once accounting.
4. **`AegisIntel`** — Read-only intelligence sub-agent (zero signing authority) executing **6 genuine, distinct paid-credit requests** on **Ace Data Cloud** hosted MCP servers (`SERP Search`, `SERP News`, `Flux`/`Seedream`, audio/voice MCP, `Seedance`) plus an optional platform usage audit.

- **Architecture Diagram:** `public/diagrams/aegisflow-architecture.svg` (and Mermaid source `bounty-kit/diagrams/architecture.mmd`)
- **Companion Web App (7 Routes):** `/`, `/mandates`, `/router`, `/intel`, `/simulator`, `/verify`, `/playbook`
- **Deterministic Engine & Tests:** Micro-USDC integer math (zero floating-point drift), 3-color DFS + Kahn's topological sort cycle detector, anti-wash auditor, read-only SSRF-hardened Solana RPC verifier, and Vitest test suite (`pnpm test`).

---

## 3. Track 1 — Main Bounty Evidence Checklist (250 USDC Pool)

| Requirement / Judging Criterion | Status | Verified Proof / Link |
| --- | :---: | --- |
| Live agent created in [Steve Capital](https://steve.oobeprotocol.ai/) | [ ] | `AegisFlow Commander` + 3 sub-agents (`<SCREENSHOT_LINK>`) |
| Agent wallet funded with **≥ 20 USDC** (or SOL eq.) on Solana mainnet | [ ] | Current equity: `<XX.XX> USDC eq.` (`<USDC_BAL> USDC` + `<SOL_BAL> SOL` + `<KAMINO_BAL> Kamino USDC`) |
| Verified initial funding tx on Solana Explorer | [ ] | `https://explorer.solana.com/tx/<FUNDING_TX_SIG>` |
| Verified Steve Arena activity across challenge window | [ ] | `<ARENA_SCREENSHOT_LINK>` · Active days: `<N>/18` |
| Clear guardrails, risk controls & kill-switch documented | [ ] | `bounty-kit/steve-capital/commander-agent.json` & `/mandates` |
| Multi-protocol Solana DeFi execution (no wash trading) | [ ] | Kamino + Jupiter + Orca + Meteora/Raydium + MultiHopper + MagicBlock (see table below) |
| Public X post tagging `@OOBEonSol` and `@SteveCapitalOS` | [ ] | `<X_THREAD_1_URL>` |
| Zero private keys / secrets exposed | [ ] | Confirmed across repo, `.env.example`, and screenshots |

### Mainnet DeFi Execution Log (Kamino / DEX Micro-DCA)

| # | Date (UTC) | Sub-Agent | Protocol | Action | Amount (USDC) | Slippage (bps) | Status | Solana Explorer Link |
| ---: | --- | --- | --- | --- | ---: | ---: | --- | --- |
| 1 | `<YYYY-MM-DD>` | `AegisYield` | Kamino | Supply USDC (1/3) | `<6.00>` | N/A | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 2 | `<YYYY-MM-DD>` | `AegisYield` | Kamino | Supply USDC (2/3) | `<6.00>` | N/A | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 3 | `<YYYY-MM-DD>` | `AegisYield` | Kamino | Supply USDC (3/3) | `<6.00>` | N/A | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 4 | `<YYYY-MM-DD>` | `AegisYield` | Jupiter | Swap USDC→SOL (1/5) | `<1.20>` | `<XX>` | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 5 | `<YYYY-MM-DD>` | `AegisYield` | Orca | Swap USDC→SOL (2/5) | `<1.20>` | `<XX>` | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 6 | `<YYYY-MM-DD>` | `AegisYield` | Meteora | Swap USDC→SOL (3/5) | `<1.20>` | `<XX>` | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 7 | `<YYYY-MM-DD>` | `AegisYield` | Raydium | Swap USDC→SOL (4/5) | `<1.20>` | `<XX>` | Finalized | `https://explorer.solana.com/tx/<SIG>` |
| 8 | `<YYYY-MM-DD>` | `AegisYield` | Jupiter | Swap USDC→SOL (5/5) | `<1.20>` | `<XX>` | Finalized | `https://explorer.solana.com/tx/<SIG>` |

---

## 4. Track 2 — MultiHopper Track Evidence Checklist (125 USDC Pool)

> **Sub-categories:** Highest Routing Volume (`60 USDC`) · Most Successful Transfers (`40 USDC`) · Best Agent Integration (`25 USDC`)  
> **Accounting Rule:** Principal is counted **ONCE per completed route** regardless of intermediate Token-2022 wrapper hops. Circular and self-transfers are strictly excluded.

| Requirement / Judging Criterion | Status | Verified Proof / Link |
| --- | :---: | --- |
| MultiHopper MCP connected inside Steve Capital MCP Workspace | [ ] | `<MULTIHOPPER_MCP_SCREENSHOT_LINK>` |
| Non-custodial Token-2022 wrapper vault routing used on Solana mainnet | [ ] | Verified via tx logs below |
| TRM Labs pre-transfer screening enabled & passed | [ ] | Confirmed for all `<N>` routes |
| Zero self-transfers (`A → A`), zero cycles (`A → B → A`), zero historical reversals | [ ] | Audited by `src/lib/engine/dag-router.ts` & `/verify` |
| Unique principal counted strictly ONCE per route | [ ] | Total MultiHopper unique principal: **`<X.XX> USDC`** across **`<N>`** routes |
| Best Agent Integration highlights | [ ] | Dedicated `AegisRouter` sub-agent + 3-color DFS / Kahn's DAG canvas (`/router`) with live circular-loop blocker |
| Public X post tagging `@Multihopper`, `@OOBEonSol`, and `@SteveCapitalOS` | [ ] | `<X_THREAD_2_URL>` |

### One-Way Destination Sinks (Public Addresses)
- **Source (`commander_vault`):** `<YOUR_AGENT_WALLET_PUBKEY>`
- **Sink 1 (`gas_reserve_vault`):** `<YOUR_SOL_GAS_RESERVE_PUBKEY>`
- **Sink 2 (`cold_savings_vault`):** `<YOUR_COLD_SAVINGS_PUBKEY>`
- **Sink 3 (`magicblock_private_vault`):** `<YOUR_MAGICBLOCK_PRIVATE_PUBKEY>`

### Verified MultiHopper & MagicBlock Routing Table

| Route # | Date (UTC) | Channel | From → To | Intermediate Hops | Unique Principal (USDC) | TRM Screened | Finalized Tx Explorer Link |
| ---: | --- | --- | --- | ---: | ---: | :---: | --- |
| 1 | `<YYYY-MM-DD>` | MultiHopper | `commander → gas_reserve` | `<2>` | `<0.75>` | Pass | `https://explorer.solana.com/tx/<SIG>` |
| 2 | `<YYYY-MM-DD>` | MultiHopper | `commander → cold_savings` | `<3>` | `<0.75>` | Pass | `https://explorer.solana.com/tx/<SIG>` |
| 3 | `<YYYY-MM-DD>` | MultiHopper | `commander → gas_reserve` | `<2>` | `<0.75>` | Pass | `https://explorer.solana.com/tx/<SIG>` |
| 4 | `<YYYY-MM-DD>` | MagicBlock Private | `commander → magicblock_private` | `1` | `<0.75>` | N/A | `https://explorer.solana.com/tx/<SIG>` |
| 5 | `<YYYY-MM-DD>` | MultiHopper | `commander → cold_savings` | `<3>` | `<0.75>` | Pass | `https://explorer.solana.com/tx/<SIG>` |
| 6 | `<YYYY-MM-DD>` | MultiHopper | `commander → cold_savings` | `<2>` | `<0.75>` | Pass | `https://explorer.solana.com/tx/<SIG>` |

- **MultiHopper-Only Summary:** `<5>` completed routes · **`<3.75> USDC`** unique principal counted once (`<12>` total intermediate hops, NOT double-counted).
- **Retained Agent Wallet Equity After Outbound Routes:** **`<XX.XX> USDC eq.`** (`>= 20.00 USDC` maintained).

---

## 5. Track 3 — Ace Data Cloud Track Evidence Checklist ($125 Total Value)

> **Prizes:** 1st `75 USDC` · 2nd `$50 in Ace AI credits` *(per listing description)*  
> **Qualification Rule:** **≥ 5 successful paid service requests using purchased Ace credits** (free trial credits excluded; repetitive/artificial activity excluded; spending more alone does not improve ranking).

| Requirement / Judging Criterion | Status | Verified Proof / Link |
| --- | :---: | --- |
| Account created on [platform.acedata.cloud](https://platform.acedata.cloud/) | [ ] | Confirmed |
| **Paid credits purchased** (free trial excluded) | [ ] | `<REDACTED_CREDIT_PURCHASE_SCREENSHOT_LINK>` |
| Hosted Ace Data Cloud MCP server(s) connected inside Steve Capital | [ ] | `<ACE_MCP_WORKSPACE_SCREENSHOT_LINK>` (token masked) |
| **≥ 5 successful paid requests** with distinct, genuine prompts | [ ] | `<6>/5` distinct paid requests verified below |
| Usage history / balance deduction screenshot (token masked) | [ ] | `<ACE_USAGE_AUDIT_SCREENSHOT_LINK>` |
| Real multimedia demo outputs integrated into agent workflow | [ ] | Sentiment score + 16:9 infographic + audio recap + motion video clip |
| Public X post tagging `@acedatacloud`, `@OOBEonSol`, and `@SteveCapitalOS` | [ ] | `<X_THREAD_3_URL>` |

### Verified Ace Data Cloud Paid Request Receipts

| Step | Date (UTC) | MCP Server URL | Tool / Service | Funding Source | Credits Charged | Request ID | Status | Distinct Purpose / Output Link |
| ---: | --- | --- | --- | --- | ---: | --- | :---: | --- |
| 1 | `<YYYY-MM-DD>` | `https://serp.mcp.acedata.cloud/mcp` | `serp_google_search` | `paid_credits` | `<X>` | `<REQ_ID_1>` | `success` | Macro liquidity & Solana catalysts → regime signal |
| 2 | `<YYYY-MM-DD>` | `https://serp.mcp.acedata.cloud/mcp` | `serp_google_news` | `paid_credits` | `<X>` | `<REQ_ID_2>` | `success` | Kamino/Jupiter/Orca security & TVL scan |
| 3 | `<YYYY-MM-DD>` | `https://serp.mcp.acedata.cloud/mcp` | `serp_google_search` | `paid_credits` | `<X>` | `<REQ_ID_3>` | `success` | Solana USDC lending & SOL staking APY benchmark |
| 4 | `<YYYY-MM-DD>` | `https://flux.mcp.acedata.cloud/mcp` | `image_gen` | `paid_credits` | `<X>` | `<REQ_ID_4>` | `success` | 16:9 infographic card (`<MEDIA_URL>`) |
| 5 | `<YYYY-MM-DD>` | `https://suno.mcp.acedata.cloud/mcp` *(or UI voice MCP)* | `voice_audio` | `paid_credits` | `<X>` | `<REQ_ID_5>` | `success` | 45s narrated treasury recap (`<MEDIA_URL>`) |
| 6 | `<YYYY-MM-DD>` | `https://seedance.mcp.acedata.cloud/mcp` | `video_gen` | `paid_credits` | `<X>` | `<REQ_ID_6>` | `success` | 5–8s animated promo loop (`<MEDIA_URL>`) |
| 7 *(opt)* | `<YYYY-MM-DD>` | `https://mcp.acedata.cloud/mcp` | `platform_audit` | `paid_credits` | `<X>` | `<REQ_ID_7>` | `success` | Paid balance & usage verification log |

---

## 6. Public X Posts & Social Proof

| Post / Thread | Publish Date | Required `@handles` Verified | Public URL |
| --- | --- | --- | --- |
| Thread 1 — Master Launch & Architecture | `<YYYY-MM-DD>` | `@OOBEonSol` `@SteveCapitalOS` `@Multihopper` `@acedatacloud` | `<X_URL_1>` |
| Thread 2 — MultiHopper DAG Deep-Dive | `<YYYY-MM-DD>` | `@Multihopper` `@OOBEonSol` `@SteveCapitalOS` | `<X_URL_2>` |
| Mid-Challenge Arena Update | `<YYYY-MM-DD>` | `@OOBEonSol` `@SteveCapitalOS` | `<X_URL_3>` |
| Thread 3 — Ace Data Cloud Multimedia Briefings | `<YYYY-MM-DD>` | `@acedatacloud` `@OOBEonSol` `@SteveCapitalOS` | `<X_URL_4>` |
| Final Submission Recap | `<YYYY-MM-DD>` | `@OOBEonSol` `@SteveCapitalOS` `@Multihopper` `@acedatacloud` | `<X_URL_5>` |

---

## 7. Security, Compliance & Anti-Abuse Attestation

- [ ] **No wash trading or artificial volume:** All swaps respect the `720`-minute (`12h`) reverse-swap cooldown; zero ping-pong round trips executed.
- [ ] **No circular or self-transfers:** Every MultiHopper and MagicBlock route forms a verified one-way DAG from `commander_vault` to dedicated sink addresses.
- [ ] **No free-trial counting or prompt spam:** All counted Ace Data Cloud requests were billed to purchased paid credits with distinct, purposeful prompts.
- [ ] **No leaked credentials:** Zero private keys, seed phrases, or live API tokens appear in Git history, `.env.example`, exported JSON/Markdown, or screenshots.
- [ ] **Read-only local verifier:** `src/lib/solana/rpc.ts` connects strictly over allowlisted HTTPS JSON-RPC (`SOLANA_RPC_URL` server env only) with zero signing capability.
- [ ] **Submitted before deadline:** Confirmed submitted prior to **December 24, 2026 at 22:59 UTC**; retaining agent wallet equity `>= 20 USDC eq.` until winner announcement (**by January 10, 2027**).

---

## 8. Reproducibility & Verification Commands (For Judges)

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm aegis:simulate -- --capital 30 --regime balanced --scenario sideways
pnpm aegis:verify -- --wallet <YOUR_AGENT_WALLET_PUBKEY>
pnpm aegis:export -- --demo --out /tmp/aegis-submission.md
```
