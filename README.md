# SentimentScope

**Bilingual (English + Bangla) sentiment analysis platform that runs entirely in your browser.** Upload CSVs, analyze sentiment with a transparent rule-based engine, train real ML classifiers with live metrics, and visualize the results. An optional Node backend adds an LLM-powered "Ask Compass AI" chat over your dataset insights.

Built with React 18, TypeScript, Vite, and shadcn/ui.

<!-- Replace the live demo link once you deploy. -->
[Live demo](#) · [Report a bug](https://github.com/Nazmussakib247/sentimentscope/issues) · [Request a feature](https://github.com/Nazmussakib247/sentimentscope/issues)

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-build-646CFF?logo=vite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-48%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## Overview

SentimentScope is a self-contained sentiment analysis dashboard. Everything that matters happens client-side, so the app works fully offline with no account, no database, and no server required. The core capabilities are real, not mocked:

- The **rule-based engine** handles mixed English/Bangla text, negation ("not good"), the "not bad" special case, intensifiers and diminishers, emoji scoring, sarcasm cues, and aspect extraction (delivery, quality, price, and more).
- The **training module** fits actual Logistic Regression, Naive Bayes, and SVM classifiers (plus a simplified LSTM-inspired neural net) in the browser on your uploaded data, with a proper train/test split, a confusion matrix, and per-class precision, recall, and F1.
- The **Model Comparison** page shows metrics only from models you actually trained — no placeholder numbers.

An optional Express server proxies the Groq API to power the "Ask Compass AI" chat. When the backend is offline, the app degrades gracefully and stays fully usable.

---

## Key features

| Area | What it does |
| --- | --- |
| **Datasets** | Upload and manage CSV datasets, preview rows, and pick the text and label columns. |
| **Preprocessing** | Clean, tokenize, and normalize text (lowercasing, stopword removal, punctuation stripping) with a live before/after view. |
| **Rule-based analysis** | Transparent EN/BN scoring with negation, intensifiers, emoji, sarcasm cues, and aspect extraction — every result shows which rules fired. |
| **Model training** | Train LR, Naive Bayes, SVM, and an LSTM-inspired neural net in-browser with a real train/test split and live epoch metrics. |
| **Predictions** | Single-text sentiment prediction with confidence and per-word highlights. |
| **Batch predict** | Run sentiment over an entire CSV with a progress indicator. |
| **Visualizations** | Charts and aggregate insights (distribution, trends, top terms). |
| **Model & dataset compare** | Side-by-side model performance (confusion matrices, P/R/F1) and dataset comparisons. |
| **Ask Compass AI** | Optional LLM chat over your dataset insights via a hardened Groq proxy. |
| **Kaggle bookmarks** | Save Kaggle dataset links to download and upload later (an honest bookmark helper, not a scraper). |
| **Export** | Download history and analyses as CSV or JSON. |
| **Auth & profile** | Client-side demo auth with PBKDF2-hashed passwords and guarded `/admin` and `/profile` routes. |

---

## Screenshots

| Dashboard | Row-by-row analysis |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Dataset analysis results](docs/screenshots/analysis-results.png) |

| Model training | Metrics: confusion matrix & per-class P/R/F1 |
| --- | --- |
| ![Model training](docs/screenshots/model-training.png) | ![Model metrics](docs/screenshots/model-metrics.png) |

| Model comparison (real trained metrics) | Compare two datasets side by side |
| --- | --- |
| ![Model comparison](docs/screenshots/model-compare.png) | ![Compare datasets](docs/screenshots/compare-datasets.png) |

| Visualizations | Ask Compass AI (graceful offline state) |
| --- | --- |
| ![Visualizations](docs/screenshots/visualizations.png) | ![Ask Compass AI](docs/screenshots/ask-compass-ai.png) |

<details>
<summary>More screens</summary>

| Dashboard trends | Dataset insights & recommendations |
| --- | --- |
| ![Dashboard trends](docs/screenshots/dashboard-trends.png) | ![Dataset insights](docs/screenshots/dataset-analysis-insights.png) |

| Analysis charts | Sentiment timeline |
| --- | --- |
| ![Analysis charts](docs/screenshots/analysis-charts.png) | ![Sentiment timeline](docs/screenshots/sentiment-timeline.png) |

| Aspect-based sentiment & word cloud | Model comparison radar |
| --- | --- |
| ![Aspect-based sentiment](docs/screenshots/aspect-sentiment.png) | ![Model comparison radar](docs/screenshots/model-compare-radar.png) |

| Dataset comparison charts | Dataset comparison summary |
| --- | --- |
| ![Dataset comparison charts](docs/screenshots/compare-datasets-charts.png) | ![Dataset comparison summary](docs/screenshots/compare-datasets-summary.png) |

</details>

---

## Tech stack

- **Frontend:** React 18, TypeScript (strict), Vite, React Router, TanStack Query
- **UI:** shadcn/ui, Radix UI, Tailwind CSS, Recharts, Framer Motion, Lucide icons
- **Logic:** hand-written rule-based sentiment engine and in-browser ML trainer (no external ML runtime)
- **Backend (optional):** Node.js, Express, Groq SDK, Helmet, express-rate-limit
- **Persistence:** localStorage (client-side)
- **Tooling:** Vitest, ESLint, GitHub Actions CI

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (offline-capable)"]
        UI[React + shadcn/ui] --> Engine[Rule-based engine EN/BN]
        UI --> Trainer[In-browser ML training: LR / NB / SVM / LSTM-inspired]
        UI --> LS[(localStorage)]
    end
    UI -- "optional VITE_API_URL" --> API[Express server]
    API -- "CORS allowlist, rate-limited, validated" --> Groq[Groq LLM API]
```

The frontend never depends on the backend to function. The service layer in `src/lib/sentiment/api.ts` uses the local engine by default and only calls a remote API when `VITE_API_URL` is set, falling back to local processing if the request fails.

---

## Getting started

### Prerequisites

- Node.js 18 or newer
- npm

### 1. Frontend (works standalone, fully offline)

```bash
npm install
npm run dev
```

The app runs at **http://localhost:8080**.

### 2. Optional AI chat backend

```bash
cd server
cp .env.example .env      # add your GROQ_API_KEY from console.groq.com
npm install
npm start
```

The server runs at **http://localhost:5000**.

### 3. Enable the chat in the frontend

Copy the root `.env.example` to `.env` (it points `VITE_API_URL` at the server) and restart `npm run dev`. Leave `VITE_API_URL` unset to keep the app fully offline.

---

## Environment variables

**Root `.env` (frontend):**

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | URL of the API server. Leave unset to run fully offline with the built-in engine. |

**`server/.env` (backend):**

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes | Groq API key from console.groq.com. Never commit the real key. |
| `PORT` | No | Port to listen on (default `5000`). |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS allowlist, e.g. `http://localhost:8080,https://your-app.vercel.app`. |
| `GROQ_MODEL` | No | Model id (default `llama-3.1-8b-instant`). |

---

## Sample data

Labeled sample datasets live in `data/samples/`:

- `sentiment_train.csv` — labeled dataset for end-to-end training
- `sentiment_predict.csv` — unlabeled dataset for batch prediction

Upload `sentiment_train.csv` on the **Datasets** page to try labeled training end to end.

---

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check with strict TypeScript |
| `npm test` | Run the Vitest suite |
| `npm run test:watch` | Run tests in watch mode |

---

## Project structure

```
.
├── data/samples/          Labeled and unlabeled sample CSVs
├── docs/screenshots/      Screenshots referenced by this README
├── public/                Static assets (favicon, robots.txt)
├── server/                Optional Express proxy for Ask Compass AI
│   └── index.js           Hardened Groq proxy (CORS, rate limit, helmet, validation)
├── src/
│   ├── components/        UI components (shadcn/ui + app-specific)
│   ├── hooks/             Auth, datasets, history, notifications, theme
│   ├── lib/
│   │   ├── sentiment/     Rule-based engine, lexicons, service layer
│   │   ├── training/      In-browser LR / NB / SVM / LSTM-inspired trainer
│   │   ├── csv.ts         CSV parsing
│   │   ├── password.ts    PBKDF2 hashing
│   │   └── storage.ts     Safe localStorage helpers
│   ├── pages/             Route pages (Dashboard, Training, Predictions, ...)
│   └── test/              Vitest unit tests
└── .github/workflows/     CI (lint, typecheck, test, build)
```

---

## Testing

```bash
npm test
```

The suite covers the pure logic where bugs actually hide: the sentiment engine (negation, intensifiers, Bangla, emoji, sarcasm), the ML trainer (train/test split, confusion matrix invariants, per-class metrics), the CSV parser (quoted fields, embedded commas, BOM), preprocessing, and password hashing. CI runs lint, typecheck, tests, and a production build on every push and pull request.

---

## Deployment

- **Frontend:** deploy to Vercel or Netlify. Set `VITE_API_URL` at build time if you want the AI chat enabled.
- **Backend:** deploy `server/` to Render, Railway, or Fly. Set `GROQ_API_KEY` as a secret and `ALLOWED_ORIGINS` to your deployed frontend origin.
- After deploying, smoke-test the live URL: the chat responds, batch predict works, and a refresh keeps your datasets.

---

## Limitations and roadmap

Being upfront about scope:

- **Client-side auth is for demonstration only.** Passwords are PBKDF2-hashed to keep plaintext out of storage, but browser-only auth can never be truly secure. A production build should use a real provider such as Supabase Auth.
- **localStorage is the only persistence layer** (roughly a 5 MB cap). Large datasets can exceed it; the app surfaces a clear message instead of silently dropping data. Moving to IndexedDB or a hosted database is the natural next step.
- **The "LSTM-inspired" model is a simplified approximation**, not a full recurrent network — labeled honestly throughout the UI.
- **Kaggle bookmarks save links only**; you still download the CSV from Kaggle and upload it manually.
- Roadmap ideas: IndexedDB persistence, server-side batch analysis endpoints, richer aspect-based sentiment, and exportable model artifacts.

---

## License

Released under the [MIT License](LICENSE).

---

## Author

**Nazmus Sakib**

- GitHub: [@Nazmussakib247](https://github.com/Nazmussakib247)
- LinkedIn: [nazmussakib247](https://www.linkedin.com/in/nazmussakib247/)
- Medium:[How I Built this](./docs/screenshots/medium.jpeg)](https://medium.com/@nazmussakib.cse.nubt/i-built-sentimentscope-a-bilingual-english-bangla-sentiment-analysis-platform-that-runs-a93fb9996a68)
 [![How I Built this](./docs/screenshots/medium.jpeg)](https://medium.com/@nazmussakib.cse.nubt/i-built-sentimentscope-a-bilingual-english-bangla-sentiment-analysis-platform-that-runs-a93fb9996a68)
