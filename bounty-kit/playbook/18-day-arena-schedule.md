# AegisFlow — 18-Day Steve Arena Execution Playbook

**Challenge Window:** December 6, 2026 → **December 24, 2026 at 10:59 PM UTC** (`2026-12-24T22:59:00Z`)  
**Winner Announcement:** By **January 10, 2027**  
**Sponsor & Platform:** OOBE Protocol · [Steve Capital](https://steve.oobeprotocol.ai/) · [Superteam Earn Listing](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)  
**Default Working Capital Example:** **30.00 USDC** Balanced Regime (+ recommended separate `0.03–0.05 SOL` native gas buffer so `>= 0.025 SOL` floor is preserved regardless of SOL/USD spot price)

> **Date-Span Note:** There are 18 elapsed 24-hour days between the evening of **Dec 6, 2026** and **Dec 24, 2026 at 22:59 UTC** (spanning 19 calendar dates). Day 18 covers the **Dec 23 buffer freeze** and the **Dec 24 final submission & audit window** so no calendar date is skipped and zero rushed last-minute swaps occur.

---

## 1. Exact 30.00 USDC Balanced Capital Conservation Plan

Every sleeve below matches [`commander-agent.json`](../steve-capital/commander-agent.json) and sums to **exactly `30.00 USDC` (`30,000,000` micro-USDC)**:

| Sleeve | Balanced Target | Budget (USDC) | Execution Path | Retained in Commander Core? |
| --- | ---: | ---: | --- | --- |
| **Kamino USDC Yield** | 60% (`6,000 bps`) | **18.00 USDC** | 3 × `6.00 USDC` staged supply tranches (Days 1, 2, 3) | Yes (`18.00 USDC`) |
| **Spot SOL Micro-DCA** | 20% (`2,000 bps`) | **6.00 USDC** | 5 × `1.20 USDC` buys across Jupiter, Orca, Meteora & Raydium | Yes (`6.00 USDC` eq.) |
| **SOL Gas Reserve** | 10% (`1,000 bps`) | **3.00 USDC** | `1.50 USDC` retained in Commander + 2 × `0.75 USDC` MultiHopper routes to `gas_reserve_vault` | Partial (`1.50 USDC` in / `1.50 USDC` sink) |
| **Reserve & Routing** | 10% (`1,000 bps`) | **3.00 USDC** | 3 × `0.75 USDC` MultiHopper routes to `cold_savings_vault` + 1 × `0.75 USDC` MagicBlock private payout | Sink (`3.00 USDC` one-way) |
| **Total** | **100%** | **30.00 USDC** | **Strict One-Way DAG · Zero Return Loops** | **25.50 USDC retained (≥ 20.00 USDC floor)** |

> **Scaling for 20 USDC (Lean Minimum) vs. 50 USDC (Enhanced Split):**
> - **20.00 USDC strict minimum:** Do **not** route outbound to external wallets unless you top up extra buffer above 20.00 USDC eq., otherwise your agent wallet dips below the Main Bounty `>= 20 USDC` eligibility rule. We strongly recommend funding **25–30 USDC** (+ gas SOL) if competing simultaneously in the MultiHopper track.
> - **50.00 USDC enhanced tier:** Scale Kamino tranches to `5 × 6.00 USDC = 30.00 USDC` (60%), Spot DCA to `10.00 USDC` (20%), SOL Gas to `5.00 USDC` (10%), Reserve & Routing to `5.00 USDC` (10%, enabling larger single non-circular MultiHopper payouts while preserving `>= 40 USDC` core).

---

## 2. Estimated 18-Day Fee & Credit Budget (30 USDC Profile)

These are **conservative planning estimates** (actual Solana fees depend on network priority fee levels and Token-2022 rent-exempt account initialization):

| Cost Category | Count | Est. Unit Cost | Est. Total Cost | Notes |
| --- | ---: | ---: | ---: | --- |
| Solana base + modest priority fees | ~16 txs | `0.00001–0.0001 SOL` | `~0.0005–0.0016 SOL` (~$0.08–$0.30) | Never use excessive priority tips on micro-treasury sizes |
| Kamino obligation / ATA setup (one-time, reclaimable rent) | 1–2 accts | `~0.002 SOL` rent | `~0.002–0.004 SOL` (~$0.30–$0.75) | Standard SPL / Token-2022 rent deposit |
| DEX micro-DCA swap fees + spread (`6.00 USDC` total volume) | 5 swaps | `~0.05%–0.25%` | **`~$0.01–$0.02`** | Hard cap `<= 50 bps` (`0.50%`) slippage |
| MultiHopper Token-2022 wrapper routing fees (`3.75 USDC` unique) | 5 routes | tiny protocol/wrap fee | **`~$0.05–$0.35`** | Confirm exact quoted fee in Steve Capital UI prior to signing |
| MagicBlock private SPL transfer | 1 tx | network + tiny fee | **`~$0.01–$0.05`** | Confirm exact quote in UI |
| **Ace Data Cloud purchased credits** (`>= 5` paid reqs; plan = 6 + 1 audit) | 6–7 calls | varies by model | **Minimal paid top-up (check console)** | **Must be purchased credits** at `platform.acedata.cloud` (free trial excluded; spending more alone does not improve ranking) |

---

## 3. Compliance Golden Rules (Check Before Every Action)

1. **Zero circular transfers (`A → B → A` or `A → B → C → A`)** and zero self-transfers (`A → A`).
2. **Zero historical reversals:** Never move funds back from any sink wallet (`gas_reserve_vault`, `cold_savings_vault`, `magicblock_private_vault`) to `commander_vault` during Dec 6–24.
3. **Unique Principal Accounting:** A 3-hop MultiHopper transfer of `0.75 USDC` is **always** logged as `0.75 USDC` unique principal and `1` completed route — never `2.25 USDC`.
4. **No wash trading:** Never execute `USDC → SOL` followed by `SOL → USDC` within 12 hours (`720 min`).
5. **Distinct Ace Paid Calls:** Every single Ace Data Cloud query must use a unique, genuine analytical or creative prompt tied to treasury operations.
6. **Agent Wallet Floor:** Verify Commander retained equity remains **≥ 20.00 USDC eq.** (target `≥ 21.50 USDC` cushion) *before* signing any outbound transfer.

---

## 4. Day-by-Day Execution Calendar (Dec 6 → Dec 24, 2026)

| Day | Date (2026) | Sub-Agent(s) | Protocol / MCP | Exact Action | Amount / Unique Principal | Track(s) Advanced | X Post / Deliverable |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Day 1** | Sun, Dec 6 | Commander + `AegisYield` | Steve Capital · SAP MCP · **Kamino** | Fund wallet (`30 USDC` + gas SOL). Deploy 4 agents. Connect MultiHopper & Ace MCPs. Execute **Kamino Tranche 1/3** (`supply_usdc`). | `6.00 USDC` (Kamino) | Main | Screenshot workspace + wallet balance |
| **Day 2** | Mon, Dec 7 | `AegisYield` + `AegisRouter` | **Kamino** · **MultiHopper MCP** | **Kamino Tranche 2/3** (`6.00 USDC`). **MultiHopper Route #1** (2 hops, TRM screened): `commander → gas_reserve_vault`. | `6.00 USDC` (Kamino) + `0.75 USDC` (MH #1) | Main · MultiHopper | Publish **Thread 1** (Master Launch) tagging `@OOBEonSol` `@SteveCapitalOS` `@Multihopper` `@acedatacloud` |
| **Day 3** | Tue, Dec 8 | `AegisYield` + `AegisIntel` | **Kamino** · **Ace SERP MCP** | **Kamino Tranche 3/3** (`6.00 USDC` → `18.00 USDC` core complete!). **Ace Paid Step #1** (`serp_google_search`): Macro liquidity & Solana Dec 2026 catalysts. | `6.00 USDC` (Kamino) + 1 paid Ace call | Main · Ace | Log Ace receipt #1 & Week 1 regime score |
| **Day 4** | Wed, Dec 9 | `AegisYield` | **Jupiter** (SAP MCP) | **Micro-DCA #1/5** (`USDC → SOL`), verify slippage `<= 50 bps`. | `1.20 USDC` | Main | Record tx sig & Explorer link |
| **Day 5** | Thu, Dec 10 | `AegisRouter` | **MultiHopper MCP** | **MultiHopper Route #2** (3 hops, TRM screened): `commander → cold_savings_vault` (Week 1 savings sweep). | `0.75 USDC` (MH #2; cum. `1.50 USDC`) | Main · MultiHopper | Confirm non-circular DAG audit in `/router` |
| **Day 6** | Fri, Dec 11 | `AegisIntel` | **Ace SERP MCP** | **Ace Paid Step #2** (`serp_google_news`): Kamino / Jupiter / Orca / Raydium / Meteora security & TVL risk scan. | 1 paid Ace call (`2/5`) | Main · Ace | Verify zero protocol incident advisories |
| **Day 7** | Sat, Dec 12 | `AegisYield` | **Orca** (SAP MCP) | **Micro-DCA #2/5** (`USDC → SOL`) via Orca after comparing quote vs. Jupiter (`<= 50 bps`). | `1.20 USDC` | Main | Publish **Thread 2** (MultiHopper DAG Deep-Dive) tagging `@Multihopper` `@OOBEonSol` `@SteveCapitalOS` |
| **Day 8** | Sun, Dec 13 | `AegisRouter` | **MultiHopper MCP** | **MultiHopper Route #3** (2 hops, TRM screened): `commander → gas_reserve_vault` (mid-window gas buffer top-up). | `0.75 USDC` (MH #3; cum. `2.25 USDC`) | Main · MultiHopper | Weekly drawdown & gas floor audit (`<= 5%` dd, `>= 0.025 SOL`) |
| **Day 9** | Mon, Dec 14 | `AegisIntel` | **Ace SERP MCP** | **Ace Paid Step #3** (`serp_google_search`): Solana USDC lending APY & SOL staking benchmark across venues. | 1 paid Ace call (`3/5`) | Main · Ace | Mid-challenge regime check (`defensive` / `balanced` / `opportunistic`) |
| **Day 10** | Tue, Dec 15 | `AegisYield` | **Meteora** (or Jupiter) | **Micro-DCA #3/5** (`USDC → SOL`) via Meteora DLMM if quote within `50 bps` (fallback: Jupiter best route). | `1.20 USDC` | Main | Post **Mid-Challenge Update** on X (`@OOBEonSol` `@SteveCapitalOS`) |
| **Day 11** | Wed, Dec 16 | `AegisRouter` + `AegisIntel` | **MagicBlock** · **Ace Flux MCP** | **MagicBlock Private SPL Payout**: `commander → magicblock_private_vault`. **Ace Paid Step #4** (`flux` / `seedream`): Generate 16:9 dark institutional infographic card. | `0.75 USDC` (private sink) + 1 paid Ace call (`4/5`) | Main · Ace | Save generated infographic image & receipt #4 |
| **Day 12** | Thu, Dec 17 | Commander | Read-Only Monitor | **Rest / Hold Discipline Day:** Zero trades; verify Kamino accrued yield, run `/verify` wallet + tx check to demonstrate anti-churn restraint. | `0.00 USDC` (`HOLD`) | Main | Archive Steve Arena leaderboard screenshot |
| **Day 13** | Fri, Dec 18 | `AegisYield` + `AegisIntel` | **Raydium** (or Jupiter) · **Ace Audio MCP** | **Micro-DCA #4/5** (`USDC → SOL`) via Raydium (fallback: Jupiter, `<= 50 bps`). **Ace Paid Step #5** (`suno` or active voice/TTS toggle in Steve Capital UI): 45s narrated treasury recap audio. | `1.20 USDC` + 1 paid Ace call (**`5/5` MINIMUM MET!**) | Main · Ace | Save audio artifact & receipt #5 |
| **Day 14** | Sat, Dec 19 | `AegisRouter` | **MultiHopper MCP** | **MultiHopper Route #4** (3 hops, TRM screened): `commander → cold_savings_vault` (Week 2 savings sweep). | `0.75 USDC` (MH #4; cum. `3.00 USDC`) | Main · MultiHopper | Confirm unique principal `3.00 USDC` across 4 MH routes |
| **Day 15** | Sun, Dec 20 | `AegisIntel` | **Ace Seedance MCP** | **Ace Paid Step #6** (`seedance`): Render 5–8s animated promo motion loop for X showcase. | 1 paid Ace call (**`6/5` buffer!**) | Main · Ace | Publish **Thread 3** (Ace Data Cloud Multimedia Showcase) tagging `@acedatacloud` `@OOBEonSol` `@SteveCapitalOS` with infographic, audio & video clip |
| **Day 16** | Mon, Dec 21 | `AegisYield` + `AegisRouter` | **Jupiter** · **MultiHopper MCP** | **Micro-DCA #5/5** (`USDC → SOL` → `6.00 USDC` DCA sleeve complete!). **MultiHopper Route #5** (2 hops, TRM screened): `commander → cold_savings_vault`. | `1.20 USDC` (DCA) + `0.75 USDC` (MH #5; cum. `3.75 USDC`) | Main · MultiHopper | Verify all 6 outbound routes sum to `4.50 USDC` and retained core `>= 25.50 USDC` (pre-price-move) |
| **Day 17** | Tue, Dec 22 | `AegisIntel` + Verifier | **Ace Platform MCP** · `/verify` | **Optional Audit Step #7** (`mcp.acedata.cloud/mcp`): Pull Ace paid credit balance & usage history screenshot. Paste **all** tx signatures, receipts, and X URLs into AegisFlow `/verify`. | Read-only audit | Main · MultiHopper · Ace | Export draft `SUBMISSION.md` & `evidence-bundle.json`; run `pnpm aegis:verify` |
| **Day 18a** | Wed, Dec 23 | Commander | **Execution Freeze** | **Buffer & Safety Freeze Day:** Zero unnecessary trades. Double-check every Solana Explorer link is `finalized`, every Ace call used purchased credits, every X post is public with exact `@handles`. | `0.00 USDC` (`HOLD`) | All 3 | **Recommended early submit** on Superteam Earn (24h before deadline!) |
| **Day 18b** | Thu, Dec 24 (close **22:59 UTC**) | Commander | Final Check | Publish **Final Submission Recap** X post (by 18:00 UTC). Capture final Steve Arena rank screenshot. Submit/update final Superteam Earn entry **no later than 20:00 UTC** (3-hour safety margin before `22:59 UTC`). | `0.00 USDC` (`HOLD`) | All 3 | Final verified Superteam Earn submission receipt saved! |

---

## 5. Summary Totals at Closeout (30 USDC Balanced Example)

- **Main Bounty Readiness:**
  - Retained Commander equity: `~25.50 USDC` eq. (`18.00` Kamino + `6.00` SOL DCA ± SOL move + `1.50` SOL gas sleeve) + separate native SOL gas buffer → safely `>= 20.00 USDC`.
  - Protocol breadth: **8 protocols / MCP layers** (`Kamino`, `Jupiter`, `Orca`, `Meteora`, `Raydium`, `MultiHopper`, `MagicBlock`, `Ace Data Cloud`).
  - Active days with genuine actions: **14 distinct execution days** across the 18-day window + disciplined `HOLD` days.
  - Zero reverse swaps, zero dust spam, zero failed compliance checks.
- **MultiHopper Track Readiness:**
  - **5 completed non-circular mainnet routes** (`2–3` intermediate Token-2022 wrapper hops each, TRM Labs screened).
  - **Unique principal routed:** **`3.75 USDC`** (counted strictly once per route, even though total intermediate hops sum to `12`!).
  - Plus **1 MagicBlock private SPL route** (`0.75 USDC`) demonstrating complementary privacy routing.
- **Ace Data Cloud Track Readiness:**
  - **6 distinct genuine paid-credit requests** (`serp_google_search` × 2, `serp_google_news` × 1, `flux`/`seedream` image × 1, `suno`/voice audio × 1, `seedance` video × 1) + **1 platform usage audit** → exceeds `>= 5` threshold with zero free-trial reliance and zero duplicate prompts.
- **Public X Showcase Cadence:**
  - **Day 2:** Thread 1 (Master Launch & Architecture)
  - **Day 7:** Thread 2 (MultiHopper Non-Circular DAG Deep-Dive)
  - **Day 10:** Mid-Challenge Arena Update
  - **Day 15:** Thread 3 (Ace Data Cloud Multimedia Showcase)
  - **Day 18b (Dec 24):** Final Submission Recap

---

## 6. Regime Override Contingency (If Market Moves Sharply)

If **AegisIntel** returns a shift during Day 3, 6, or 9:
- **Shift to `defensive` (sentiment `<= -20`, high volatility, or 7d drawdown `> 5.0%`):**
  - Skip remaining scheduled `USDC → SOL` micro-DCA buys (`AegisYield` pauses spot buying).
  - Keep `18.00 USDC` (and any unspent DCA USDC) earning carry in Kamino USDC lending (`70%` target).
  - Continue only non-circular reserve sweeps if retained equity stays safely `>= 21.50 USDC`.
- **Shift to `opportunistic` (sentiment `>= +40`, low volatility, zero protocol alerts):**
  - Increase scheduled DCA ticket modestly only using unallocated balance (up to `35%` target) — **never** breach `6.00 USDC` single-tx cap or `50 bps` slippage cap.
