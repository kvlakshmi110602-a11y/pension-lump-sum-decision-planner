# Pension vs Lump Sum Decision Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (United States) — Full Stack Developer.
Contact: vlakshmik1106@gmail.com

> **Sample data only.** This is an illustrative decision model, not a pension offer,
> actuarial valuation, or financial advice. It ignores taxes, mortality probabilities,
> plan funding, and personal health/family factors.

## What it does

When a retiree is offered a choice — a monthly pension for life, or a one-time lump
sum — the headline numbers are not comparable. This planner makes them comparable:

- **Present value of the pension** — every monthly payment (with annual COLA steps)
  discounted back to today, next to the nominal total.
- **Lump vs value ratio + verdict band** — lump below 90% of pension PV =
  "pension-favored-on-value", 90–110% = "close-call", above 110% = "lump-favored-on-value".
- **Implied return** — the exact investment return the lump sum must earn to fund the
  pension payments, solved by binary search on the present-value equation.
- **Depletion simulation** — invest the lump, withdraw the pension amount monthly,
  and see when (or whether) it runs out.
- **Joint-and-survivor option** — reduced monthly payment, survivor amount, and what
  the survivor protection costs per month.
- **Purchasing power** — the final-year payment in today's dollars when COLA trails inflation.
- **Sensitivity** — horizon (15–35 yrs), assumed return, and discount rate.
- **Saved scenarios** via the REST API (in-memory).

### Sample default result

$3,200/mo pension, 1.5% COLA, 25-year horizon, 4% discount rate vs a $520,000 lump sum:

| Measure | Value |
|---|---|
| Pension nominal total | $1,154,420 |
| Pension present value | $707,039 |
| Lump as % of pension value | 73.5% → pension-favored-on-value |
| Implied return lump must earn | 6.94%/yr |
| Lump at 5% return, drawn like pension | runs out after 18.7 years |
| Joint-and-survivor (50%, 10% reduction) | $2,880/mo, survivor $1,440/mo, option costs $320/mo |
| Final-year payment | $4,574/mo nominal, $2,467/mo in today's dollars |

## Tech stack

React.js + TypeScript (`src/`, source), Node.js REST API (`server/`, no framework
dependency), shared calculation engine (`lib/pension.js`, integer-cents money),
Jest-style tests run with the Node test runner (`tests/`), WCAG-conscious demo page
(labels, focus outline, `aria-live` results).

## Architecture

![Architecture](docs/architecture.svg)

```mermaid
flowchart LR
  A[Demo page<br/>public/index.html] -->|POST /api/analyze| B[Node.js REST API<br/>server/server.js :3041]
  C[React + TypeScript UI<br/>src/ source] --> B
  B --> D[Pension engine<br/>lib/pension.js]
  D --> E[Present value + verdict<br/>implied return + depletion]
  E --> A
```

**Interface label:** `npm start` serves the demo page in `public/index.html`, which
calls the real API. The React/TypeScript UI in `src/` is source code and is not wired
to a build tool in this sample.

## Run it

No install step is needed for the demo or tests (Node.js only).

```bash
npm test     # 16 tests
npm start    # demo at http://localhost:3041
```

Then open http://localhost:3041 on the same computer, change the lump sum to
`750000`, and watch the verdict flip toward the lump. Stop with Ctrl+C.

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Demo page |
| GET | `/api/defaults` | Sample plan |
| POST | `/api/analyze` | `{ analysis, sensitivity }` for a plan JSON body |
| GET / POST | `/api/scenarios` | List / save named scenarios |
| DELETE | `/api/scenarios/:id` | Remove a scenario |

## Key concepts

- Money is integer cents end-to-end; rounding happens once per payment.
- COLA steps up once a year (`floor(month/12)`), matching how pensions adjust.
- Present value uses end-of-month discounting at `discountRate/12`.
- Implied return is a root-find: PV(rate) is monotonic in rate, so binary search
  converges reliably; it returns `null` outside the −10%…30% bracket instead of guessing.
