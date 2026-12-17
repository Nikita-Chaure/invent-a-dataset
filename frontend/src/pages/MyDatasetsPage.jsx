import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  Trash2,
  Eye,
  Search,
  Sparkles,
  Loader2,
  X,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  DuplicateBadge,
  GenerationModeBadge,
  QualityDisclaimerBanner,
  ReviewStatusBadge,
  ValidationBadge,
} from '../components/StatusBadges';

export default function MyDatasetsPage() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const { addToast } = useToast();

  const loadDatasets = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/datasets');
      setDatasets(res.data?.datasets || []);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to fetch datasets.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const openDetail = async (datasetId) => {
    setDetailLoading(true);
    try {
      const res = await api.get(`/api/datasets/${datasetId}`);
      setSelectedDetail(res.data);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to load dataset details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async (datasetId, title) => {
    if (!window.confirm(`Delete dataset "${title}" and all its samples?`)) return;
    try {
      await api.delete(`/api/datasets/${datasetId}`);
      setDatasets((prev) => prev.filter((d) => d.id !== datasetId));
      if (selectedDetail?.dataset?.id === datasetId) {
        setSelectedDetail(null);
      }
      addToast(`Deleted "${title}".`, 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Delete failed.', 'error');
    }
  };

  const filtered = datasets.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title?.toLowerCase().includes(q) ||
      d.topic?.toLowerCase().includes(q) ||
      d.description?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">My Datasets</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Inspect generated datasets, validation breakdowns, prompts, and review progress.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or topic..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <Link
            to="/dashboard/generate"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl blue-accent-gradient text-white text-sm font-semibold"
          >
            <Sparkles className="w-4 h-4" /> New
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm">Loading datasets...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <Database className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-navy-900">No Datasets Found</h3>
          <p className="text-sm text-slate-500 mt-1">
            {datasets.length === 0
              ? 'Create your first synthetic dataset to get started.'
              : 'Try adjusting your search query.'}
          </p>
          {datasets.length === 0 && (
            <Link
              to="/dashboard/generate"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2.5 rounded-xl blue-accent-gradient text-white text-sm font-semibold"
            >
              <Sparkles className="w-4 h-4" /> Generate Dataset
            </Link>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((ds) => (
            <div key={ds.id} className="card-surface p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-navy-900 text-base leading-snug">{ds.title}</h3>
                    <p className="text-xs font-medium text-blue-600 mt-0.5">{ds.topic}</p>
                  </div>
                  <GenerationModeBadge mode={ds.generation_mode} />
                </div>

                <p className="text-xs text-slate-600 mt-3 line-clamp-2">{ds.description}</p>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-sm font-bold text-navy-900">{ds.stats?.total_samples ?? 0}</p>
                    <p className="text-[11px] text-slate-500">Samples</p>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50">
                    <p className="text-sm font-bold text-emerald-700">{ds.stats?.approved_samples ?? 0}</p>
                    <p className="text-[11px] text-emerald-600">Approved</p>
                  </div>
                  <div className="p-2 rounded-lg bg-purple-50">
                    <p className="text-sm font-bold text-purple-700">{ds.stats?.duplicate_samples ?? 0}</p>
                    <p className="text-[11px] text-purple-600">Duplicates</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Avg Score: {ds.stats?.avg_quality_score ?? 0}%</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openDetail(ds.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> Inspect
                  </button>
                  <button
                    onClick={() => handleDelete(ds.id, ds.title)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete dataset"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal / Drawer */}
      {(detailLoading || selectedDetail) && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {detailLoading ? (
              <div className="p-16 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                <p className="text-sm text-slate-500">Loading dataset samples...</p>
              </div>
            ) : (
              <>
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                  <div>
                    <h2 className="text-lg font-bold text-navy-900">{selectedDetail.dataset.title}</h2>
                    <p className="text-xs text-slate-500">
                      {selectedDetail.dataset.topic} • {selectedDetail.dataset.difficulty} •{' '}
                      {selectedDetail.dataset.output_format}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedDetail(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-4">
                  <QualityDisclaimerBanner compact />

                  <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <summary className="font-semibold text-navy-900 cursor-pointer">
                      View Engineered LangChain Prompt
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap font-mono text-slate-700">
                      {selectedDetail.dataset.rendered_prompt}
                    </pre>
                  </details>

                  <div className="space-y-3">
                    {selectedDetail.samples.map((s) => (
                      <div key={s.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-500">Sample #{s.sample_index}</span>
                          <div className="flex flex-wrap gap-2">
                            <ValidationBadge
                              status={s.validation?.status}
                              score={s.validation?.quality_score}
                            />
                            <ReviewStatusBadge status={s.review_status} />
                            <DuplicateBadge
                              isDuplicate={s.is_duplicate}
                              similarityScore={s.similarity_score}
                            />
                          </div>
                        </div>

                        {selectedDetail.dataset.output_format === 'Question and Answer' ? (
                          <div className="text-sm space-y-1">
                            <p className="font-semibold text-navy-900">Q: {s.content.question}</p>
                            <p className="text-slate-600">A: {s.content.answer}</p>
                          </div>
                        ) : (
                          <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto">
                            {JSON.stringify(s.content, null, 2)}
                          </pre>
                        )}

                        {s.reviewer_comment && (
                          <p className="text-xs text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg">
                            <strong>Reviewer Comment:</strong> {s.reviewer_comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
