import React, { useEffect, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ExportDatasetPage() {
  const [datasets, setDatasets] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [format, setFormat] = useState('json');
  const [statusFilter, setStatusFilter] = useState('all');
  const [excludeDuplicates, setExcludeDuplicates] = useState(true);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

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

  const selectedDataset = datasets.find((d) => d.id === selectedId);

  const handleExport = async () => {
    if (!selectedId) return;
    setDownloading(true);
    try {
      const res = await api.get(`/api/datasets/${selectedId}/export`, {
        params: {
          format,
          status: statusFilter,
          exclude_duplicates: excludeDuplicates,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const slug = (selectedDataset?.title || 'dataset').replace(/[^a-zA-Z0-9_-]/g, '_');
      link.setAttribute('download', `${slug}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      addToast(`Exported "${selectedDataset?.title}" as ${format.toUpperCase()}.`, 'success');
    } catch {
      addToast('Failed to export dataset.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Export Dataset</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Download curated datasets in JSON, JSONL, or CSV with optional approval and deduplication filters.
        </p>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="card-surface p-6 space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Dataset to Export
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
            >
              {datasets.length === 0 ? (
                <option value="">No datasets available</option>
              ) : (
                datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} — {d.stats?.total_samples ?? 0} total ({d.stats?.approved_samples ?? 0} approved)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Export Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'json', label: 'JSON', icon: FileJson },
                  { id: 'jsonl', label: 'JSONL', icon: FileJson },
                  { id: 'csv', label: 'CSV', icon: FileSpreadsheet },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                        format === opt.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Sample Filter
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
              >
                <option value="all">All Samples</option>
                <option value="approved">Human-Approved Only</option>
                <option value="valid">AI-Validated (Valid Only)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-navy-900 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeDuplicates}
              onChange={(e) => setExcludeDuplicates(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            Exclude semantic duplicates flagged by all-MiniLM-L6-v2
          </label>

          <button
            type="button"
            disabled={!selectedId || downloading}
            onClick={handleExport}
            className="w-full py-3 rounded-xl blue-accent-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {downloading ? 'Preparing Download...' : `Download ${format.toUpperCase()} Dataset`}
          </button>
        </div>
      )}
    </div>
  );
}
