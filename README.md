# Invent-a-Dataset

**Human-in-the-Loop Synthetic Dataset Engineering Platform with Feedback-Guided Prompt Optimization**

An academic Engineering Design and Innovation (EDI) full-stack SaaS platform built with React.js, Tailwind CSS, Chart.js, FastAPI, LangChain, Sentence Transformers (`all-MiniLM-L6-v2`), Cosine Similarity, and MongoDB Atlas.

## Architecture

- `frontend/` — React.js + Vite + Tailwind CSS + React Router + Axios + Chart.js (Vercel-ready via `vercel.json`)
- `backend/` — Python FastAPI REST API + LangChain Prompt Engineering + 5-Dimension AI Validation + `all-MiniLM-L6-v2` Semantic Duplicate Detection + Feedback-Guided Prompt Optimization + MongoDB Atlas Motor driver (Render-ready via `render.yaml`)

## Features

1. **Authentication & Roles**: Registration/login with password strength validation, JWT sessions, and role separation (`user` for dataset creation; `reviewer` for approving, rejecting, editing, and commenting on samples).
2. **Dataset Generation Module**: Configurable title, topic, description, sample count, audience, difficulty, output format (`Question and Answer` / `JSON Records`), and additional instructions. Supports OpenAI/Groq/Llama/Ollama or a clearly labelled **Demo Mode** when no API key is configured.
3. **AI Quality Validation**: Scores every sample across Relevance, Completeness, Formatting, Missing Values, and Repetition (`Valid`, `Warning`, `Invalid`) with explicit disclaimer that quality scores are structural indicators, not proof of factual correctness.
4. **Semantic Duplicate Detection**: Uses `all-MiniLM-L6-v2` embeddings and pairwise Cosine Similarity with configurable threshold (`0.50`–`0.99`).
5. **Human-in-the-Loop Review & Prompt Optimization**: Reviewers approve/reject/edit/comment on samples; the prompt optimizer extracts issues and directives into versioned prompts applied to future generations.
6. **Live Analytics & Export**: Real-time MongoDB-backed KPIs, Chart.js visualizations, and JSON/JSONL/CSV export.

## Local Setup

### Backend
```bash
cd backend
cp .env.example .env
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
