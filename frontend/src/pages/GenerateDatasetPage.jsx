import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  FileCode2,
  HelpCircle,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  DuplicateBadge,
  GenerationModeBadge,
  QualityDisclaimerBanner,
  ValidationBadge,
} from '../components/StatusBadges';

export default function GenerateDatasetPage() {
  const [form, setForm] = useState({
    title: '',
    topic: '',
    description: '',
    num_samples: 15,
    target_audience: 'Second-year engineering students',
    difficulty: 'Medium',
    output_format: 'Question and Answer',
    additional_instructions: '',
    prompt_version_id: '',
  });
  const [promptVersions, setPromptVersions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const { addToast } = useToast();

  useEffect(() => {
    api
      .get('/api/prompts')
      .then((res) => {
        const versions = res.data?.prompt_versions || [];
        setPromptVersions(versions);
        const active = versions.find((v) => v.is_active);
        if (active) {
          setForm((prev) => ({ ...prev, prompt_version_id: active.id }));
        }
      })
      .catch(() => {});
  }, []);

  const loadExample = () => {
    setForm((prev) => ({
      ...prev,
      title: 'Operating System Dataset',
      topic: 'Operating Systems',
      description:
        'Generate question-answer pairs about operating systems covering process scheduling, deadlocks, virtual memory, and synchronization.',
      num_samples: 12,
      target_audience: 'Second-year engineering students',
      difficulty: 'Mixed',
      output_format: 'Question and Answer',
      additional_instructions: 'Include clear technical explanations and real OS mechanisms.',
    }));
    addToast('Loaded Operating Systems example configuration.', 'info');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 2 || form.topic.trim().length < 2 || form.description.trim().length < 10) {
      setError('Please enter a valid title, topic, and a description of at least 10 characters.');
      return;
    }

    setGenerating(true);
    setProgressStep('Constructing LangChain prompt & calling synthesizer...');
    setResult(null);

    const timer1 = setTimeout(() => {
      setProgressStep('Running 5-dimension AI quality validation...');
    }, 800);
    const timer2 = setTimeout(() => {
      setProgressStep('Computing all-MiniLM-L6-v2 embeddings & cosine similarity...');
    }, 1600);

    try {
      const payload = {
        ...form,
        num_samples: Number(form.num_samples),
        prompt_version_id: form.prompt_version_id || null,
      };
      const res = await api.post('/api/datasets/generate', payload);
      setResult(res.data);
      addToast(
        `Generated ${res.data.dataset.stats.total_samples} samples for "${res.data.dataset.title}".`,
        'success'
      );
    } catch (err) {
      const detail = err.response?.data?.detail || 'Dataset generation failed.';
      setError(detail);
      addToast(detail, 'error');
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setGenerating(false);
      setProgressStep('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Generate Synthetic Dataset</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Define specifications to synthesize, validate, and deduplicate structured dataset samples.
          </p>
        </div>
        <button
          type="button"
          onClick={loadExample}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
          Load OS Example
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form Card */}
        <form onSubmit={handleGenerate} className="lg:col-span-5 card-surface p-6 space-y-4 h-fit">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              1. Dataset Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Operating System Dataset"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              2. Topic / Domain *
            </label>
            <input
              type="text"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="e.g., Operating Systems"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              3. Dataset Description *
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what samples should cover..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                4. Number of Samples
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.num_samples}
                onChange={(e) => setForm({ ...form, num_samples: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                6. Difficulty Level
              </label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="Mixed">Mixed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              5. Target Audience
            </label>
            <input
              type="text"
              value={form.target_audience}
              onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
              placeholder="e.g., Second-year engineering students"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              7. Output Format
            </label>
            <select
              value={form.output_format}
              onChange={(e) => setForm({ ...form, output_format: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="Question and Answer">Question and Answer</option>
              <option value="JSON Records">JSON Records</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              8. Additional Instructions
            </label>
            <textarea
              rows={2}
              value={form.additional_instructions}
              onChange={(e) => setForm({ ...form, additional_instructions: e.target.value })}
              placeholder="Optional constraints, edge cases, or formatting rules..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {promptVersions.length > 0 && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 mb-1">
                <Wand2 className="w-3.5 h-3.5" />
                Feedback-Optimized Prompt Version
              </label>
              <select
                value={form.prompt_version_id}
                onChange={(e) => setForm({ ...form, prompt_version_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/50 text-sm outline-none"
              >
                <option value="">Default Base Prompt</option>
                {promptVersions.map((pv) => (
                  <option key={pv.id} value={pv.id}>
                    {pv.version} — {pv.topic} {pv.is_active ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 px-4 rounded-xl blue-accent-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 transition-all"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Generating Dataset...' : 'Generate Dataset'}
          </button>
        </form>

        {/* Right Column: Progress & Preview */}
        <div className="lg:col-span-7 space-y-4">
          {generating && (
            <div className="card-surface p-8 text-center space-y-4">
              <Loader2 className="w-10 h-10 animate-spin text-blue-600 mx-auto" />
              <div>
                <h3 className="text-base font-bold text-navy-900">Synthesizing &amp; Validating Dataset</h3>
                <p className="text-sm text-blue-600 font-medium mt-1">{progressStep}</p>
              </div>
              <div className="w-full max-w-md mx-auto bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className="h-full blue-accent-gradient animate-pulse w-3/4 rounded-full" />
              </div>
            </div>
          )}

          {!generating && !result && (
            <div className="card-surface p-10 text-center border-dashed">
              <FileCode2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-navy-900">Dataset Preview Panel</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Configure your dataset parameters on the left and click <strong>Generate Dataset</strong> to
                view generated samples, automated 5-point validation checks, and semantic duplicate flags.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              {result.dataset.demo_notice && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Demo Mode Active</p>
                    <p className="text-xs mt-0.5">{result.dataset.demo_notice}</p>
                  </div>
                </div>
              )}

              <div className="card-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-lg font-bold text-navy-900">{result.dataset.title}</h2>
                      <GenerationModeBadge mode={result.dataset.generation_mode} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Topic: {result.dataset.topic} • Embedding Engine: {result.duplicate_report.engine}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Status: {result.dataset.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-xs text-slate-500">Generated</p>
                    <p className="text-xl font-bold text-navy-900">{result.dataset.stats.total_samples}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-100">
                    <p className="text-xs text-emerald-700">Valid</p>
                    <p className="text-xl font-bold text-emerald-700">{result.dataset.stats.valid_samples}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-100">
                    <p className="text-xs text-blue-700">Avg Quality Score</p>
                    <p className="text-xl font-bold text-blue-700">{result.dataset.stats.avg_quality_score}%</p>
                  </div>
                  <div className="p-3 rounded-lg bg-purple-50/70 border border-purple-100">
                    <p className="text-xs text-purple-700">Semantic Duplicates</p>
                    <p className="text-xl font-bold text-purple-700">{result.duplicate_report.duplicate_count}</p>
                  </div>
                </div>
              </div>

              <QualityDisclaimerBanner compact />

              <div className="space-y-3">
                {result.samples.map((sample) => (
                  <div key={sample.id} className="card-surface p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">Sample #{sample.sample_index}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <ValidationBadge
                          status={sample.validation?.status}
                          score={sample.validation?.quality_score}
                        />
                        <DuplicateBadge
                          isDuplicate={sample.is_duplicate}
                          similarityScore={sample.similarity_score}
                        />
                      </div>
                    </div>

                    {result.dataset.output_format === 'Question and Answer' ? (
                      <div className="space-y-1.5 text-sm">
                        <p className="font-semibold text-navy-900">Q: {sample.content.question}</p>
                        <p className="text-slate-600 leading-relaxed">A: {sample.content.answer}</p>
                      </div>
                    ) : (
                      <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto">
                        {JSON.stringify(sample.content, null, 2)}
                      </pre>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                      {Object.entries(sample.validation?.checks || {}).map(([checkKey, checkVal]) => (
                        <span
                          key={checkKey}
                          title={checkVal.message}
                          className={`text-[11px] px-2 py-0.5 rounded border font-medium capitalize ${
                            checkVal.status === 'passed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : checkVal.status === 'warning'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {checkKey.replace('_', ' ')}: {checkVal.status}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
