# AegisFlow — Phase 2 Live Browser Onboarding Guide

This manual walks you step-by-step through taking **AegisFlow** from your local verified repository to **live Solana mainnet execution** inside [Steve Capital](https://steve.oobeprotocol.ai/) to qualify across **all 3 tracks ($500 total pool)** before **December 24, 2026 at 10:59 PM UTC**.

> **CRITICAL SECURITY RULE:**
> Perform **every** wallet connection, transaction approval, private key backup, and credit card/crypto payment yourself directly in the browser. **Never** paste private keys, seed phrases, wallet recovery JSONs, or real API tokens (`ACEDATACLOUD_API_TOKEN`) into AI chat, public GitHub repos, or X screenshots.

---

## Prerequisites Checklist

Before opening the browser, prepare:

- [ ] A dedicated **Solana mainnet wallet** (Phantom, Solflare, or Backpack) for funding your Steve Capital agent — keep personal long-term holdings separate.
- [ ] **Recommended working capital:** **30.00 USDC** (SPL mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) + **`0.04–0.05 SOL`** for Solana network gas & Token-2022 rent-exempt account setup. *(Absolute Main Bounty minimum is `>= 20.00 USDC` or SOL equiv.; 30 USDC gives safe headroom for outbound MultiHopper DAG routes.)*
- [ ] **3 separate destination public addresses** (your own one-way sink wallets — never send funds *back* to the agent wallet during Dec 6–24):
  1. `SOL Gas Reserve Sink` (`<YOUR_SOL_GAS_RESERVE_PUBKEY>`)
  2. `Cold USDC Savings Sink` (`<YOUR_COLD_SAVINGS_PUBKEY>`)
  3. `MagicBlock Private Reserve Sink` (`<YOUR_MAGICBLOCK_PRIVATE_PUBKEY>`)
- [ ] A small payment method for **purchased Ace Data Cloud credits** at [platform.acedata.cloud](https://platform.acedata.cloud/) *(free trial credits do **not** qualify)*.
- [ ] A **public X (Twitter) account** to publish launch, MultiHopper, Ace Data Cloud, and final recap posts.
- [ ] A **Superteam Earn account** signed in for the [challenge listing](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards).
- [ ] Local AegisFlow dashboard running (`pnpm dev` or your deployed Vercel URL) so you can copy configs and verify proofs in `/verify`.

---

## Step 1 — Sign In to Steve Capital & Connect Wallet

1. Navigate to **[https://steve.oobeprotocol.ai/](https://steve.oobeprotocol.ai/)**.
2. Click **Sign In / Connect Wallet** and authenticate with your dedicated Solana wallet.
3. Join the official OOBE Protocol support channels in case you need platform updates during the challenge:
   - Discord: [https://discord.gg/eM6SaDKBf](https://discord.gg/eM6SaDKBf)
   - Telegram: [https://t.me/+ndz4wdTyPOE4Y2U0](https://t.me/+ndz4wdTyPOE4Y2U0)
   - Website: [https://www.oobeprotocol.ai/](https://www.oobeprotocol.ai/)
4. Locate your **Steve Capital Agent Wallet public address** (base58 Solana pubkey).
   - Copy it and save it in your local notes (replacing `<YOUR_AGENT_WALLET_PUBKEY>`).
   - Optionally add `NEXT_PUBLIC_AEGIS_AGENT_WALLET=<your_pubkey>` to your local gitignored `.env.local` so `/verify` pre-fills automatically.

---

## Step 2 — Fund the Agent Wallet (`>= 20 USDC` Floor)

1. Confirm you are sending on **Solana Mainnet-Beta** (never devnet or a different chain).
2. Confirm the USDC token mint matches canonical Solana USDC:
   ```text
   EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
   ```
3. Send a **tiny test deposit first** if desired, then fund:
   - **Recommended:** `30.00 USDC` + `0.04 SOL`
   - **Lean minimum (Main only / minimal routing):** `>= 20.50 USDC` eq. + `0.03 SOL` (small cushion against SOL price moves & fees)
4. Save the **funding transaction signature** and open `https://explorer.solana.com/tx/<sig>` to verify `Finalized`.
5. Run a quick read-only balance sanity check in AegisFlow's **`/verify`** page or via CLI:
   ```bash
   pnpm aegis:verify -- --wallet <YOUR_AGENT_WALLET_PUBKEY>
   ```
   Confirm it reports **`>= 20.00 USDC`** qualification status **`PASS`**.

---

## Step 3 — Create All 4 Agents in Steve Capital

Create the master commander first, then attach the three specialist sub-agents.

### 3A. `AegisFlow Commander` (Master Agent)
1. Click **Create Agent** inside Steve Capital.
2. Name: `AegisFlow Commander`
3. Description / Tagline: `Autonomous Solana Micro-Treasury & Routing Sentinel`
4. Open [`bounty-kit/steve-capital/commander-prompt.md`](./steve-capital/commander-prompt.md), copy the prompt inside the `text` fence, replace the 4 `<YOUR_..._PUBKEY>` placeholders with your real **public** Solana addresses, and paste into **System Instructions**.
5. Configure UI guardrails matching [`bounty-kit/steve-capital/commander-agent.json`](./steve-capital/commander-agent.json):
   - Max single transaction: **`6.00 USDC`**
   - Max daily spend: **`10.00 USDC`**
   - Max slippage: **`0.50%` (`50 bps`)**
   - Minimum SOL gas reserve: **`0.025 SOL`**
   - Weekly drawdown pause: **`5.0%` (`500 bps`)**
   - Allowed protocols: `Kamino`, `Jupiter`, `Orca`, `Raydium`, `Meteora`, `MultiHopper`, `MagicBlock`, `Ace Data Cloud`
6. Take a clean screenshot of the saved mandate card (hide any private email/session cookies).

### 3B. `AegisYield` (DeFi Yield & Micro-DCA Sub-Agent)
1. Create sub-agent **`AegisYield`** linked under `AegisFlow Commander` using [`bounty-kit/steve-capital/subagent-yield.json`](./steve-capital/subagent-yield.json).
2. Paste its `systemPrompt`, set max tx `6.00 USDC`, max daily `8.00 USDC`, max slippage `50 bps`, and **disable external transfers**.
3. Attach **OOBE SAP MCP** (Kamino, Jupiter, Orca, Raydium, Meteora).

### 3C. `AegisRouter` (Non-Circular DAG Sub-Agent)
1. Create sub-agent **`AegisRouter`** linked under `AegisFlow Commander` using [`bounty-kit/steve-capital/subagent-router.json`](./steve-capital/subagent-router.json).
2. Paste its `systemPrompt`, set max tx `2.50 USDC`, max daily `3.00 USDC`, dust floor `0.50 USDC`, and require **TRM Labs screening**.
3. Register ONLY your 3 one-way sink addresses as valid external destinations. Attach **MultiHopper MCP** + **OOBE SAP MCP** (for MagicBlock private SPL transfer).

### 3D. `AegisIntel` (AI Research & Multimedia Sub-Agent)
1. Create sub-agent **`AegisIntel`** linked under `AegisFlow Commander` using [`bounty-kit/steve-capital/subagent-intel.json`](./steve-capital/subagent-intel.json).
2. Paste its `systemPrompt` and verify **on-chain transaction signing is DISABLED** (`0 USDC` spending authority).
3. Attach your **Ace Data Cloud MCP** servers (configured in Step 5 below).

---

## Step 4 — Wire MultiHopper MCP (Non-Circular Routing Track)

Reference docs: **[https://dev-docs.multihopper.com/guides/agentic-integration](https://dev-docs.multihopper.com/guides/agentic-integration)** · Product: **[https://multihopper.com/](https://multihopper.com/)**

1. Inside Steve Capital, open **MCP Workspace / Integrations**.
2. Locate **MultiHopper** in the partner catalog and toggle it **ON** (or paste the exact HTTP MCP endpoint from the MultiHopper agentic integration guide if registering manually).
3. Bind `multihopper-mcp` to **`AegisRouter`**.
4. Confirm settings:
   - Non-custodial **Token-2022 wrapper vault** routing enabled
   - **TRM Labs** compliance screening required
   - Intermediate hops set to `2–3` (balanced cost vs. routing demonstration)
5. Screenshot the **connected MultiHopper MCP status badge** for your submission proof.
6. Execute a first small genuine non-circular test route on **Day 2** (`0.75 USDC`, `commander_vault → gas_reserve_vault`), record the signature, and verify on Solana Explorer.

> **Anti-Disqualification Reminder:** Never route funds back from any sink wallet to your agent wallet, and never transfer to yourself (`from === to`). MultiHopper counts unique principal **once per route** regardless of hop count.

---

## Step 5 — Purchase Minimal Ace Data Cloud Credits & Connect MCPs

Console: **[https://platform.acedata.cloud/](https://platform.acedata.cloud/)**

1. Open [platform.acedata.cloud](https://platform.acedata.cloud/) and create/sign into your account.
2. Go to **Billing / Credits** and **purchase a minimal paid credit package** directly in the browser.
   - **Why paid?** Free trial credits are **strictly excluded** from the Ace Data Cloud track requirement (`>= 5` successful paid service requests).
   - **Save proof:** Take a screenshot of your **purchased credit transaction / receipt** (redact credit card digits / personal billing address).
   - *Note:* Per the listing, spending more alone does **not** improve ranking — quality, diversity, and genuine agent integration matter.
3. Generate an **API Bearer Token** inside the Ace Data Cloud console.
   - Store it securely in your password manager.
   - Paste it **only** inside Steve Capital's secret MCP header field (and optionally in your local gitignored `.env.local` as `ACEDATACLOUD_API_TOKEN=...` if testing via the local `/intel` live runner).
4. Using [`bounty-kit/mcp/mcp-workspace-config.json`](./mcp/mcp-workspace-config.json) as your blueprint, connect these hosted HTTP MCP servers inside Steve Capital's **MCP Workspace** and attach them to **`AegisIntel`**:
   - Platform Audit: `https://mcp.acedata.cloud/mcp`
   - SERP Search & News: `https://serp.mcp.acedata.cloud/mcp`
   - Image (primary): `https://flux.mcp.acedata.cloud/mcp` *(or alternate `https://seedream.mcp.acedata.cloud/mcp`)*
   - Audio / Voice: `https://suno.mcp.acedata.cloud/mcp` — **check the exact Audio/Voice toggle name in Steve Capital's UI** (e.g., whether a dedicated voice/TTS MCP like Fish TTS is listed alongside Suno) before running Step 5.
   - Video: `https://seedance.mcp.acedata.cloud/mcp`
5. Screenshot the **connected Ace Data Cloud MCP status badges** (making sure any API token is masked/hidden!).

---

## Step 6 — Execute the 18-Day Schedule & Log Live Proofs

Follow [`bounty-kit/playbook/18-day-arena-schedule.md`](./playbook/18-day-arena-schedule.md) day by day:

- After **every on-chain transaction**, save:
  - UTC timestamp, sub-agent (`AegisYield` / `AegisRouter`), protocol, amount (`USDC`), slippage or hop count, tx signature, and `https://explorer.solana.com/tx/<sig>`.
- After **every Ace Data Cloud paid request** (6 total, exceeding the 5-call minimum), save:
  - `requestId`, MCP server URL, tool name, exact prompt used, `fundingSource: "paid_credits"`, credits deducted, timestamp, and output summary/media link.
  - Double-check in `platform.acedata.cloud` **Usage History** that credits were deducted from your **purchased paid balance**, NOT a free trial bucket.
- Register/confirm your agent appears on the **Steve Arena Leaderboard** and take periodic screenshots (Day 2, Day 10, Day 17, Day 18 / Dec 24).

---

## Step 7 — Publish Public X Showcase Threads

Open [`bounty-kit/social/x-threads.md`](./social/x-threads.md) (every drafted tweet is pre-verified **≤ 280 characters**):

1. Attach `public/diagrams/aegisflow-architecture.svg` (exported to PNG if X rejects SVG — see tip below!) to **Thread 1**.
2. Verify your account is **public** (not protected/private) so judges can open every tweet URL.
3. Verify exact required `@mentions` are present before posting:
   - **Main Bounty:** `@OOBEonSol` and `@SteveCapitalOS`
   - **MultiHopper Track:** `@Multihopper`, `@OOBEonSol`, and `@SteveCapitalOS`
   - **Ace Data Cloud Track:** `@acedatacloud`, `@OOBEonSol`, and `@SteveCapitalOS`
4. Copy the live URL of each published post/thread into your evidence log.

> **X Image Upload Tip:** X does not accept raw `.svg` uploads directly. Convert `public/diagrams/aegisflow-architecture.svg` to a crisp 3200×1800 PNG (e.g., open the SVG in Chrome/Safari at full width and screenshot, or run a local SVG-to-PNG renderer) before attaching to your thread.

---

## Step 8 — Verify Everything in AegisFlow `/verify` & Export Evidence

1. Open your AegisFlow dashboard → **`/verify`** (or run the CLI equivalents).
2. Enter:
   - Live **Agent Wallet public key** + current SOL/USD reference price → click **Verify Wallet** (`>= 20 USDC eq.`).
   - All **Solana mainnet transaction signatures** (batched up to 25 per call) → click **Verify Transactions** (confirms `finalized`, inside challenge window before `2026-12-24T22:59:00Z`, fee-payer match, zero circular edges).
   - All **6 Ace Data Cloud paid receipts** (or import JSON logged from `/intel`) → confirms `>= 5` distinct paid `success` calls.
   - All **public X post URLs & text** → regex-checks exact required `@handles`.
3. Click **Export `SUBMISSION.md` & `evidence-bundle.json`**.
4. Review the exported file line-by-line against [`bounty-kit/SUBMISSION-TEMPLATE.md`](./SUBMISSION-TEMPLATE.md).
5. Run a final secret check: search the exported submission text for any accidental token, private key, email, or billing detail.

---

## Step 9 — Submit on Superteam Earn (Before Dec 24, 2026 22:59 UTC)

1. Open the official listing:  
   **[https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)**
2. Aim to submit on **December 23, 2026** (or no later than **December 24 at 20:00 UTC**, leaving a 3-hour buffer before the `22:59 UTC` hard close).
3. Include:
   - Your completed submission document (based on `SUBMISSION.md` / `SUBMISSION-TEMPLATE.md`)
   - Public GitHub repository link + live Vercel dashboard URL (if deployed)
   - Steve Capital Agent Wallet public address + Steve Arena profile/leaderboard screenshot
   - Verified Solana Explorer tx links for Main Bounty, **MultiHopper**, and MagicBlock
   - Ace Data Cloud MCP connection proof + paid-credit purchase/usage audit proof + `>= 5` request IDs + generated multimedia showcase links
   - Public X post/thread URLs covering all 3 tracks
4. Note transparently in your checklist the two minor listing details (in case judges reference them):
   - Sidebar shows 8 USDC slots summing to 500 USDC, while description specifies Ace Data Cloud 2nd place is **$50 in Ace AI credits** (and repeats MultiHopper's verification sentence at the end of the Ace section).
5. Save a screenshot/confirmation of your submitted Superteam Earn entry. Keep your agent wallet cleanly above `20 USDC` eq. through winner announcement (**by January 10, 2027**).
