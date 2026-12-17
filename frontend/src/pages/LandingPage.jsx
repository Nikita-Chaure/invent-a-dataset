import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers,
  Sparkles,
  ShieldCheck,
  CopyCheck,
  Users,
  Wand2,
  BarChart3,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  Cpu,
  Database,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI Dataset Generation',
    desc: 'Convert high-level topic descriptions into structured Question-Answer pairs or JSON records using LangChain prompt templates and LLMs.',
  },
  {
    icon: ShieldCheck,
    title: 'Automated Quality Validation',
    desc: 'Every candidate sample is automatically scored across relevance, completeness, formatting, missing values, and repetition indicators.',
  },
  {
    icon: CopyCheck,
    title: 'Semantic Duplicate Detection',
    desc: 'Detect conceptual duplicates beyond exact string matching using all-MiniLM-L6-v2 sentence embeddings and pairwise cosine similarity.',
  },
  {
    icon: Users,
    title: 'Human-in-the-Loop Review',
    desc: 'Dedicated Reviewer workflow to inspect, approve, reject, edit sample fields inline, and capture structured rationale comments.',
  },
  {
    icon: Wand2,
    title: 'Feedback-Guided Prompt Optimization',
    desc: 'Synthesize reviewer rejections, edits, and comments into versioned prompt directives that measurably improve future generations.',
  },
  {
    icon: BarChart3,
    title: 'Dataset Analytics & Export',
    desc: 'Track real-time generation, validation, duplicate, and approval metrics via interactive charts and export clean JSON, JSONL, or CSV.',
  },
];

const WORKFLOW_STEPS = [
  'User Input',
  'Prompt Engineering',
  'LLM Generation',
  'AI Validation',
  'Semantic Duplicate Detection',
  'Human Review',
  'Feedback Optimization',
  'Dataset Storage and Export',
];

export default function LandingPage() {
  const { user } = useAuth();
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* A. Navigation Bar */}
      <header className="sticky top-0 z-40 bg-navy-950/95 backdrop-blur border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#home" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg blue-accent-gradient flex items-center justify-center shadow-lg shadow-blue-600/30">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">Invent-a-Dataset</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#home" className="hover:text-white transition-colors">Home</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#about" className="hover:text-white transition-colors">About</a>
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-lg blue-accent-gradient text-white font-semibold hover:opacity-95 transition-opacity"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-white transition-colors">
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg blue-accent-gradient text-white font-semibold shadow-md shadow-blue-900/40 hover:opacity-95 transition-opacity"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>

          <button
            onClick={() => setMobileMenu(!mobileMenu)}
            className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-white/10 bg-navy-900 px-4 py-4 space-y-3 text-sm">
            <a href="#home" onClick={() => setMobileMenu(false)} className="block text-slate-200 py-1">Home</a>
            <a href="#features" onClick={() => setMobileMenu(false)} className="block text-slate-200 py-1">Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="block text-slate-200 py-1">How It Works</a>
            <a href="#about" onClick={() => setMobileMenu(false)} className="block text-slate-200 py-1">About</a>
            <div className="pt-2 border-t border-white/10 flex gap-3">
              <Link to="/login" className="flex-1 text-center py-2 rounded-lg border border-white/20 text-white">
                Login
              </Link>
              <Link to="/register" className="flex-1 text-center py-2 rounded-lg blue-accent-gradient text-white font-semibold">
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* B. Hero Section */}
      <section id="home" className="navy-gradient text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.22),transparent_55%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 relative">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-200 text-xs font-semibold mb-6">
                <Cpu className="w-3.5 h-3.5 text-blue-400" />
                Engineering Design &amp; Innovation (EDI) Platform
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] text-white">
                Generate Better Datasets.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-blue-500">
                  Validate with Intelligence.
                </span>
              </h1>
              <p className="mt-6 text-lg text-slate-300 leading-relaxed max-w-2xl">
                An AI-powered synthetic dataset engineering platform that combines automated generation,
                semantic validation, human expertise, and feedback-guided prompt optimization.
              </p>

              <div className="mt-9 flex flex-wrap gap-4">
                <Link
                  to={user ? '/dashboard/generate' : '/register'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl blue-accent-gradient text-white font-semibold text-sm shadow-lg shadow-blue-950/50 hover:opacity-95 transition-all"
                >
                  Start Generating
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition-all"
                >
                  Explore Features
                </a>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-white/10 max-w-lg">
                <div>
                  <p className="text-xl font-bold text-white">LangChain</p>
                  <p className="text-xs text-slate-400 mt-0.5">Structured Prompts</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-white">MiniLM-L6-v2</p>
                  <p className="text-xs text-slate-400 mt-0.5">Cosine Deduplication</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-white">HITL Loop</p>
                  <p className="text-xs text-slate-400 mt-0.5">Feedback Optimization</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-navy-800/90 border border-white/15 p-6 shadow-2xl">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                    Live Engineering Pipeline
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    Active Workflow
                  </span>
                </div>
                <div className="mt-5 space-y-3.5">
                  {[
                    { step: '1. LangChain Prompt Synthesis', tag: 'Structured Schema', color: 'text-blue-300' },
                    { step: '2. 5-Check Quality Validation', tag: 'Valid / Warning / Invalid', color: 'text-emerald-300' },
                    { step: '3. all-MiniLM-L6-v2 Embeddings', tag: 'Cosine Similarity ≥ 0.85', color: 'text-purple-300' },
                    { step: '4. Reviewer Approval & Edits', tag: 'Human-in-the-Loop', color: 'text-amber-300' },
                    { step: '5. Feedback Prompt Optimizer', tag: 'Versioned Directives', color: 'text-sky-300' },
                  ].map((row) => (
                    <div
                      key={row.step}
                      className="flex items-center justify-between p-3 rounded-xl bg-navy-900/90 border border-white/10"
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className={`w-4 h-4 ${row.color}`} />
                        <span className="text-sm font-medium text-slate-100">{row.step}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">{row.tag}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Features Section */}
      <section id="features" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-navy-900">
              End-to-End Synthetic Data Engineering
            </h2>
            <p className="mt-3 text-slate-600">
              Designed for reliable AI dataset curation with transparent automated scoring,
              semantic deduplication, and continuous human feedback.
            </p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="card-surface p-6 hover:shadow-md hover:border-blue-200 transition-all duration-200"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-navy-900">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. How It Works */}
      <section id="how-it-works" className="py-20 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Closed-Loop Architecture
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-navy-900">
              How Invent-a-Dataset Works
            </h2>
            <p className="mt-3 text-slate-600">
              Every generation cycle feeds human judgment back into the prompt engineering layer.
            </p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div
                key={step}
                className="relative p-5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3.5"
              >
                <div className="w-8 h-8 rounded-lg navy-gradient text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-navy-900">{step}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {idx === 0 && 'Define domain, audience, difficulty & format.'}
                    {idx === 1 && 'LangChain constructs schema-bound templates.'}
                    {idx === 2 && 'LLM produces structured candidate records.'}
                    {idx === 3 && '5-dimension automated quality validation.'}
                    {idx === 4 && 'all-MiniLM-L6-v2 + Cosine Similarity scan.'}
                    {idx === 5 && 'Reviewers approve, reject, edit & comment.'}
                    {idx === 6 && 'Extract feedback rules into prompt versions.'}
                    {idx === 7 && 'Persist to MongoDB & export JSON/JSONL/CSV.'}
                  </p>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ChevronRight className="hidden lg:block w-4 h-4 text-blue-500 absolute -right-3 top-1/2 -translate-y-1/2 bg-white rounded-full" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E. About Section */}
      <section id="about" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                About the Project
              </span>
              <h2 className="mt-2 text-3xl font-bold text-navy-900">
                Why Synthetic Datasets Need Human-in-the-Loop Engineering
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                High-quality training and evaluation datasets are often scarce, expensive to curate,
                or constrained by privacy regulations. While Large Language Models accelerate synthetic
                dataset creation, unverified LLM outputs frequently suffer from semantic repetition,
                formatting drift, shallow answers, or domain mismatch.
              </p>
              <p className="mt-4 text-slate-600 leading-relaxed">
                <strong>Invent-a-Dataset</strong>—developed as an academic Engineering Design and
                Innovation (EDI) project—solves this gap by pairing automated validation and
                embedding-based duplicate detection with structured human review and feedback-guided
                prompt optimization.
              </p>
            </div>

            <div className="card-surface p-7 bg-white space-y-4">
              <div className="flex items-center gap-3">
                <Database className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-navy-900">Full-Stack Architecture</h3>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                {[
                  ['Frontend', 'React.js, Tailwind CSS, Chart.js, Axios'],
                  ['Backend', 'Python, FastAPI, REST APIs, JWT Auth'],
                  ['AI & Embeddings', 'LangChain, LLM APIs, all-MiniLM-L6-v2'],
                  ['Database & Hosting', 'MongoDB Atlas, Vercel & Render'],
                ].map(([label, value]) => (
                  <div key={label} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">{label}</p>
                    <p className="text-slate-800 font-medium mt-1">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* F. Footer */}
      <footer className="navy-gradient text-slate-300 py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8 pb-8 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2.5 text-white font-bold text-lg">
                <Layers className="w-5 h-5 text-blue-400" />
                Invent-a-Dataset
              </div>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">
                Academic Engineering Design and Innovation (EDI) project for human-in-the-loop
                synthetic dataset generation, validation, deduplication, and prompt optimization.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Navigation</h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li><a href="#home" className="hover:text-white">Home</a></li>
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-white">How It Works</a></li>
                <li><a href="#about" className="hover:text-white">About</a></li>
                <li><Link to="/login" className="hover:text-white">Login / Register</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Technology Stack</h4>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">
                React.js • Tailwind CSS • Chart.js • FastAPI • LangChain • Sentence Transformers
                (all-MiniLM-L6-v2) • Cosine Similarity • MongoDB Atlas • Vercel • Render
              </p>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
            <p>© {new Date().getFullYear()} Invent-a-Dataset — EDI Project.</p>
            <p>Human-in-the-Loop Synthetic Dataset Engineering Platform</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
