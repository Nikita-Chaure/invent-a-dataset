import React, { useEffect, useState } from 'react';
import { CopyCheck, Loader2, Trash2, SlidersHorizontal, Cpu, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function DuplicateDetectionPage() {
  const [datasets, setDatasets] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [threshold, setThreshold] = useState(0.85);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState(null);

  const { addToast } = useToast();

  useEffect(() => {
    api
      .get('/api/datasets')
      .then((res) => {
        const list = res.data?.datasets || [];
        setDatasets(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch(() => addToast('Failed to load datasets.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const runScan = async (e) => {
    e?.preventDefault();
    if (!selectedId) return;
    setScanning(true);
    try {
      const res = await api.post('/api/duplicates/scan', {
        dataset_id: selectedId,
        threshold: Number(threshold),
      });
      setReport(res.data);
      addToast(
        `Scan complete (${res.data.engine}): found ${res.data.duplicate_count} duplicate(s).`,
        res.data.duplicate_count > 0 ? 'warning' : 'success'
      );
    } catch (err) {
      addToast(err.response?.data?.detail || 'Duplicate scan failed.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const removeSample = async (sampleId) => {
    try {
      await api.delete(`/api/duplicates/sample/${sampleId}`);
      addToast('Duplicate sample removed. Re-scanning dataset...', 'success');
      await runScan();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to remove sample.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Semantic Duplicate Detection</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Compute dense text embeddings with <strong>all-MiniLM-L6-v2</strong> and pairwise Cosine
          Similarity to catch paraphrased or conceptually redundant samples.
        </p>
      </div>

      <form onSubmit={runScan} className="card-surface p-5 grid md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            Select Dataset
          </label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={loading || datasets.length === 0}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
          >
            {datasets.length === 0 ? (
              <option value="">No datasets available</option>
            ) : (
              datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.stats?.total_samples ?? 0} samples)
                </option>
              ))
            )}
          </select>
        </div>

        <div className="md:col-span-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Cosine Threshold
            </label>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
              {Number(threshold).toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.50"
            max="0.99"
            step="0.01"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="w-full accent-blue-600"
          />
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={!selectedId || scanning}
            className="w-full py-2.5 px-4 rounded-xl blue-accent-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <CopyCheck className="w-4 h-4" />}
            {scanning ? 'Scanning...' : 'Run Duplicate Scan'}
          </button>
        </div>
      </form>

      {report && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-blue-600" /> Embedding Model
              </p>
              <p className="text-lg font-bold text-navy-900 mt-1">{report.engine}</p>
              {report.fallback_reason && (
                <p className="text-[11px] text-amber-600 mt-0.5">Offline fallback active</p>
              )}
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Samples Scanned</p>
              <p className="text-lg font-bold text-navy-900 mt-1">{report.total_samples}</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Duplicates Flagged (≥ {report.threshold})</p>
              <p className="text-lg font-bold text-purple-700 mt-1">{report.duplicate_count}</p>
            </div>
          </div>

          {report.duplicate_pairs.length === 0 ? (
            <div className="card-surface p-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-base font-bold text-navy-900">No Semantic Duplicates Detected</h3>
              <p className="text-sm text-slate-500 mt-1">
                All sample pairs scored below the {report.threshold} cosine similarity threshold.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-navy-900">
                Detected Similar Pairs ({report.duplicate_pairs.length})
              </h2>
              {report.duplicate_pairs.map((pair, idx) => (
                <div key={`${pair.sample_a_id}-${pair.sample_b_id}-${idx}`} className="card-surface p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold">
                      Cosine Similarity: {(pair.similarity_score * 100).toFixed(1)}%
                    </span>
                    <button
                      onClick={() => removeSample(pair.sample_b_id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Sample #{pair.sample_b_index}
                    </button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-navy-900 mb-1">Sample #{pair.sample_a_index} (Primary)</p>
                      <p className="text-slate-600 leading-relaxed">{pair.sample_a_preview}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-purple-50/40 border border-purple-200">
                      <p className="font-bold text-purple-900 mb-1">Sample #{pair.sample_b_index} (Duplicate)</p>
                      <p className="text-slate-600 leading-relaxed">{pair.sample_b_preview}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
