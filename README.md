# BidLens — BOQ Variance, Margin & Tendering Bottleneck Analyzer

**BidLens** is an architectural quantity-surveyor workbench designed for **MEP (Mechanical, Electrical, Plumbing, and Fire Fighting)** tendering teams, cost estimators, and commercial leadership. It replaces fragmented spreadsheets with live Bill of Quantities (BOQ) cost auditing, statistical rate-outlier detection, Pareto 80/20 variance attribution, multi-criteria vendor split optimization, material inflation sensitivity modeling, and automated tender sign-off memos.

---

## Core Capabilities

1. **BOQ Cost Audit & Live Ledger**
   - Supports multi-package MEP datasets (`Electrical`, `HVAC`, `Plumbing`, `Fire Fighting`) and custom `.csv` BOQ uploads with row-level validation and a downloadable sample CSV template.
   - Inline editing of **Quoted Rate** and **Actual / Revised Rate** recomputes gross margin, package Z-scores, and Class-A Pareto drivers instantaneously.
   - Full audited ledger export (`Export Audit CSV`).

2. **Vendor Split Optimizer**
   - Compares **Lowest-Cost Allocation** side by side against **Risk-Adjusted Optimal Allocation** across all MEP packages.
   - Interactive **Cost vs. Schedule Speed Priority** slider (`0%` Cost-First to `100%` Schedule-First) quantifies exact procurement cost delta (INR), critical-path schedule days saved, and average SLA reliability gain.

3. **Sensitivity Lab & Tendering Bottleneck Tracker**
   - Real-time stress testing across **Material Inflation Shock** (`-5%` to `+20%`), **Contingency Buffer** (`0%` to `12%`), and **Target Gross Margin** (`8%` to `25%`), reporting live break-even floors and recommended client bid quotes.
   - Tracks 6 tendering pipeline gates (*Lead Qualification → Site & Load Survey → BOQ Takeoff & Pricing → Vendor Quote Collection → Margin & Risk Sign-Off → Final Tender Submission*) against SOP SLA targets, flagging stalled stages.

4. **Founder Decision Memo**
   - Synthesizes margin health, Class-A Pareto cost risks, optimal vendor split, stress-test posture, and pipeline bottlenecks into an actionable `GO` / `CONDITIONAL GO` / `RE-PRICE REQUIRED` brief with one-click Markdown copy and CSV export.

---

## Quantitative Methodology

### 1. Line-Item Cost, Variance & Gross Margin
For each BOQ item $i$ with quantity $q_i$, Schedule-of-Rates benchmark $r_i^{\text{bench}}$, client quoted rate $r_i^{\text{quote}}$, and actual/revised cost rate $r_i^{\text{act}}$:
- $\text{Planned Cost}_i = q_i \cdot r_i^{\text{bench}}$
- $\text{Bid Value}_i = q_i \cdot r_i^{\text{quote}}$
- $\text{Actual Cost}_i = q_i \cdot r_i^{\text{act}}$
- $\text{Rate Deviation}_i = \dfrac{r_i^{\text{act}} - r_i^{\text{bench}}}{r_i^{\text{bench}}}$
- $\text{Gross Margin \%} = \dfrac{\sum \text{Bid Value}_i - \sum \text{Actual Cost}_i}{\sum \text{Bid Value}_i} \times 100$

### 2. Statistical Rate Outlier Detection (Per MEP Package)
Within each MEP package $p$, BidLens computes the mean $\mu_p$ and standard deviation $\sigma_p$ of line-item rate deviations $d_i$:
$$z_i = \frac{d_i - \mu_p}{\sigma_p}$$
An item is flagged as a **Rate Outlier** if:
$$d_i > 0.15 \quad (\text{exceeds } +15\% \text{ above benchmark}) \qquad \text{OR} \qquad z_i > 1.5 \quad (\text{package statistical anomaly})$$

### 3. ABC / Pareto 80–20 Variance Classification
All BOQ items are ranked by absolute cost variance $|\text{Actual Cost}_i - \text{Planned Cost}_i|$ descending. Walking the cumulative share $\text{CumShare}_{i-1}$ prior to adding item $i$:
- **Class A**: $\text{CumShare}_{i-1} < 80\%$ (vital few drivers accounting for up to 80% of total absolute variance)
- **Class B**: $80\% \le \text{CumShare}_{i-1} < 95\%$
- **Class C**: $\text{CumShare}_{i-1} \ge 95\%$

### 4. Multi-Criteria Vendor Split Optimization
For candidate quotes within each MEP package $p$, BidLens normalizes cost, lead time, and reliability shortfall onto $[0, 1]$ and minimizes composite penalty controlled by `speedPriorityWeight` $w \in [0, 1]$:
$$\text{Penalty}_{p,v} = (1 - 0.80w)\,\widetilde{\text{Cost}}_{p,v} + (0.55w)\,\widetilde{\text{Lead}}_{p,v} + (0.25w)\,\widetilde{\text{RelGap}}_{p,v}$$
Weights sum to $1.00$ across the entire $[0, 1]$ spectrum, collapsing cleanly to pure Lowest-Cost selection when $w = 0$.

### 5. Stress-Test Break-Even & Recommended Quote
$$\text{Break-Even} = \text{ActualCost} \cdot \left(1 + \frac{\text{Inflation\%}}{100}\right) \cdot \left(1 + \frac{\text{Contingency\%}}{100}\right)$$
$$\text{Recommended Bid Quote} = \frac{\text{Break-Even}}{1 - \text{TargetMargin\%}/100}$$

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── tenders/analyze/route.ts   # POST BOQ items or CSV -> full Pareto & outlier audit JSON
│   │   └── vendors/optimize/route.ts  # POST package vendor quotes -> Lowest-Cost vs Optimal delta
│   ├── globals.css                    # Warm drafting-paper tokens & accessible focus rules
│   ├── layout.tsx                     # Fraunces, Plus Jakarta Sans, JetBrains Mono fonts
│   └── page.tsx                       # Server page bootstrapping seed MEP tenders
├── components/
│   ├── BidLensWorkbench.tsx           # Two-pane workbench state & layout coordinator
│   ├── WorkbenchHeader.tsx            # Single-row header, dataset switcher, 4-mode rail
│   ├── DiagnosticRail.tsx             # Sticky 360px Pareto, margin & delta diagnostic rail
│   ├── BoqAuditView.tsx               # Interactive ledger table + mobile cards + CSV actions
│   ├── VendorOptimizerView.tsx        # Speed priority slider & package vendor comparison matrix
│   ├── SensitivityLabView.tsx         # Inflation/contingency/margin lab & SLA bottleneck tracker
│   ├── DecisionMemoView.tsx           # Executive Tender Sign-Off Memo & Markdown/CSV export
│   └── CsvImportModal.tsx             # Validated CSV file upload & paste modal
└── lib/
    ├── types.ts                       # Domain & calculation types
    ├── formatters.ts                  # INR (Cr/L/exact) and signed percentage formatters
    ├── boqEngine.ts                   # CSV parser, Pareto 80/20, Z-score outliers, sensitivity
    ├── vendorOptimizer.ts             # Lowest-Cost vs Risk-Adjusted multi-criteria optimizer
    ├── memoGenerator.ts               # Automated sign-off verdict & Markdown memo builder
    ├── seedData.ts                    # 3 realistic MEP tender datasets
    └── __tests__/                     # Vitest unit test suites
```

---

## Local Setup & Commands

```bash
npm install
npm run dev       # Start local Next.js development server at http://localhost:3000
npm test          # Run Vitest unit test suites
npm run typecheck # Run strict TypeScript check (tsc --noEmit)
npm run build     # Build production Next.js bundle
```

---

## API Endpoints

- `POST /api/tenders/analyze` — Accepts `{ items, targetMarginPct }` or `{ csvText, targetMarginPct }` and returns `{ summary, warnings }`.
- `POST /api/vendors/optimize` — Accepts `{ quotesByPackage, speedPriorityWeight }` and returns `{ allocation }`.

---

## Deployment

Deploy directly to **Vercel** or any Node.js container (`npm run build && npm run start`). No database or external API keys are required; all calculation engines run deterministically in TypeScript.
