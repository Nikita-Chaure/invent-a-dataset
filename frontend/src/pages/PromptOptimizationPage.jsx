import React, { useEffect, useState } from 'react';
import { Wand2, Loader2, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function PromptOptimizationPage() {
  const [datasets, setDatasets] = useState([]);
  const [versions, setVersions] = useState([]);
  const [datasetId, setDatasetId] = useState('');
  const [applyToFuture, setApplyToFuture] = useState(true);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);

  const { addToast } = useToast();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dsRes, pvRes] = await Promise.all([api.get('/api/datasets'), api.get('/api/prompts')]);
      setDatasets(dsRes.data?.datasets || []);
      setVersions(pvRes.data?.prompt_versions || []);
    } catch {
      addToast('Failed to load prompt optimization history.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleOptimize = async (e) => {
    e.preventDefault();
    setOptimizing(true);
    try {
      const res = await api.post('/api/prompts/optimize', {
        dataset_id: datasetId || null,
        apply_to_future: applyToFuture,
      });
      addToast(`Created optimized prompt ${res.data.prompt_version.version}.`, 'success');
      await loadAll();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Optimization failed.', 'error');
    } finally {
      setOptimizing(false);
    }
  };

  const handleActivate = async (promptId) => {
    try {
      await api.put(`/api/prompts/${promptId}/activate`);
      addToast('Updated active prompt version for future generations.', 'success');
      await loadAll();
    } catch {
      addToast('Failed to activate prompt version.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Feedback-Guided Prompt Optimization</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Synthesize reviewer approvals, rejections, manual edits, and comments into improved LangChain
          prompt directives for future generations.
        </p>
      </div>

      <form onSubmit={handleOptimize} className="card-surface p-5 flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex-1">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            Feedback Source Dataset
          </label>
          <select
            value={datasetId}
            onChange={(e) => setDatasetId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
          >
            <option value="">All Accessible Datasets (Aggregated Feedback)</option>
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.topic})
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm text-navy-900 font-medium pb-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={applyToFuture}
            onChange={(e) => setApplyToFuture(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded"
          />
          Set as active for future generations
        </label>

        <button
          type="submit"
          disabled={optimizing}
          className="px-5 py-2.5 rounded-xl blue-accent-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {optimizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          {optimizing ? 'Optimizing...' : 'Optimize Prompt'}
        </button>
      </form>

      {loading ? (
        <div className="py-16 flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm">Loading prompt versions...</p>
        </div>
      ) : versions.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <Sparkles className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-base font-bold text-navy-900">No Prompt Optimizations Yet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Review a few samples and click <strong>Optimize Prompt</strong> to generate your first
            feedback-guided prompt version.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {versions.map((pv) => (
            <div key={pv.id} className="card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg navy-gradient text-white text-xs font-bold">
                    {pv.version}
                  </span>
                  <span className="font-bold text-navy-900">{pv.topic}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                    {pv.optimization_mode}
                  </span>
                  {pv.is_active && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>

                {!pv.is_active && (
                  <button
                    onClick={() => handleActivate(pv.id)}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                  >
                    Activate Version
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50">
                  Analyzed: <strong>{pv.stats?.total_analyzed ?? 0}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800">
                  Approved: <strong>{pv.stats?.approved_count ?? 0}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 text-rose-800">
                  Rejected: <strong>{pv.stats?.rejected_count ?? 0}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-800">
                  Edited: <strong>{pv.stats?.edited_count ?? 0}</strong>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-bold text-navy-900 mb-2">Issues Identified</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {(pv.issues_detected || []).map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
                  <p className="font-bold text-blue-900 mb-2">Injected Optimization Directives</p>
                  <ul className="list-disc pl-4 space-y-1 text-blue-900">
                    {(pv.directives || []).map((dir, idx) => (
                      <li key={idx}>{dir}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <summary className="font-semibold text-navy-900 cursor-pointer flex items-center gap-1.5">
                  Compare Original <ArrowRight className="w-3 h-3" /> Optimized Prompt Template
                </summary>
                <div className="grid md:grid-cols-2 gap-3 mt-3">
                  <div>
                    <p className="font-bold text-slate-500 mb-1">Original Prompt</p>
                    <pre className="p-3 rounded-lg bg-white border border-slate-200 whitespace-pre-wrap font-mono text-[11px]">
                      {pv.original_prompt}
                    </pre>
                  </div>
                  <div>
                    <p className="font-bold text-blue-700 mb-1">Optimized Prompt</p>
                    <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 whitespace-pre-wrap font-mono text-[11px]">
                      {pv.optimized_prompt}
                    </pre>
                  </div>
                </div>
              </details>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
