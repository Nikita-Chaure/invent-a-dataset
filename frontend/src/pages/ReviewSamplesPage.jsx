import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Edit3,
  MessageSquare,
  Loader2,
  ShieldAlert,
  Save,
  X,
  Search,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  DuplicateBadge,
  QualityDisclaimerBanner,
  ReviewStatusBadge,
  ValidationBadge,
} from '../components/StatusBadges';

export default function ReviewSamplesPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isReviewer = user?.role === 'reviewer';

  const [datasets, setDatasets] = useState([]);
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(true);

  const [datasetFilter, setDatasetFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [validationFilter, setValidationFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [commentMap, setCommentMap] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [dsRes, spRes] = await Promise.all([
        api.get('/api/datasets'),
        api.get('/api/samples', {
          params: {
            dataset_id: datasetFilter || undefined,
            review_status: statusFilter,
            validation_status: validationFilter,
            search: search || undefined,
          },
        }),
      ]);
      setDatasets(dsRes.data?.datasets || []);
      const fetchedSamples = spRes.data?.samples || [];
      setSamples(fetchedSamples);

      const initialComments = {};
      fetchedSamples.forEach((s) => {
        initialComments[s.id] = s.reviewer_comment || '';
      });
      setCommentMap(initialComments);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to load samples.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [datasetFilter, statusFilter, validationFilter]);

  const handleReviewAction = async (sample, reviewStatus, includeEdit = false) => {
    if (!isReviewer) {
      addToast('Only Reviewer accounts can approve, reject, edit, or comment on samples.', 'warning');
      return;
    }
    setSubmittingId(sample.id);
    try {
      const payload = {
        review_status: reviewStatus,
        reviewer_comment: commentMap[sample.id] || '',
        edited_content: includeEdit ? editDraft : null,
      };
      const res = await api.put(`/api/samples/${sample.id}/review`, payload);
      const updated = res.data.sample;
      setSamples((prev) =>
        prev.map((item) =>
          item.id === sample.id
            ? { ...item, ...updated }
            : item
        )
      );
      setEditingId(null);
      addToast(`Sample #${sample.sample_index} marked as ${reviewStatus}.`, 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Review update failed.', 'error');
    } finally {
      setSubmittingId(null);
    }
  };

  const startEditing = (sample) => {
    setEditingId(sample.id);
    setEditDraft(JSON.parse(JSON.stringify(sample.content || {})));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Human-in-the-Loop Sample Review</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Approve, reject, edit content inline, and provide reviewer comments to guide prompt optimization.
        </p>
      </div>

      {!isReviewer && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Read-Only Preview (User Role)</p>
            <p className="text-xs mt-0.5">
              You are signed in with a <strong>User</strong> account. Register or log in with a{' '}
              <strong>Reviewer</strong> account (e.g., Demo Reviewer on Login) to approve, reject, edit,
              and comment on generated samples.
            </p>
          </div>
        </div>
      )}

      <QualityDisclaimerBanner compact />

      {/* Filters */}
      <div className="card-surface p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={datasetFilter}
          onChange={(e) => setDatasetFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="">All Datasets</option>
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="all">All Review Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          value={validationFilter}
          onChange={(e) => setValidationFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="all">All Validation Statuses</option>
          <option value="Valid">Valid</option>
          <option value="Warning">Warning</option>
          <option value="Invalid">Invalid</option>
        </select>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchData();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search text..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
          >
            Go
          </button>
        </form>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm">Loading samples for review...</p>
        </div>
      ) : samples.length === 0 ? (
        <div className="card-surface p-12 text-center text-slate-500 text-sm">
          No samples match your current filters. Generate a dataset first or adjust filters.
        </div>
      ) : (
        <div className="space-y-4">
          {samples.map((sample) => {
            const isEditing = editingId === sample.id;
            const isQA = sample.output_format === 'Question and Answer';
            return (
              <div key={sample.id} className="card-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-bold text-blue-600">{sample.dataset_title}</span>
                    <span className="text-xs text-slate-400 mx-2">•</span>
                    <span className="text-xs font-semibold text-slate-600">
                      Sample #{sample.sample_index}
                    </span>
                    {sample.was_edited && (
                      <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                        Edited
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ValidationBadge
                      status={sample.validation?.status}
                      score={sample.validation?.quality_score}
                    />
                    <DuplicateBadge
                      isDuplicate={sample.is_duplicate}
                      similarityScore={sample.similarity_score}
                    />
                    <ReviewStatusBadge status={sample.review_status} />
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {isQA ? (
                      <>
                        <div>
                          <label className="text-xs font-bold text-slate-600">Question</label>
                          <textarea
                            rows={2}
                            value={editDraft.question || ''}
                            onChange={(e) => setEditDraft({ ...editDraft, question: e.target.value })}
                            className="w-full mt-1 p-2.5 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600">Answer</label>
                          <textarea
                            rows={4}
                            value={editDraft.answer || ''}
                            onChange={(e) => setEditDraft({ ...editDraft, answer: e.target.value })}
                            className="w-full mt-1 p-2.5 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="text-xs font-bold text-slate-600">Prompt / Input</label>
                          <textarea
                            rows={2}
                            value={editDraft.prompt_or_input || ''}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, prompt_or_input: e.target.value })
                            }
                            className="w-full mt-1 p-2.5 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600">Expected Output</label>
                          <textarea
                            rows={4}
                            value={editDraft.expected_output || ''}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, expected_output: e.target.value })
                            }
                            className="w-full mt-1 p-2.5 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submittingId === sample.id}
                        onClick={() => handleReviewAction(sample, 'approved', true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Edit &amp; Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : isQA ? (
                  <div className="space-y-1.5 text-sm">
                    <p className="font-semibold text-navy-900">Q: {sample.content?.question}</p>
                    <p className="text-slate-600 leading-relaxed">A: {sample.content?.answer}</p>
                  </div>
                ) : (
                  <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto">
                    {JSON.stringify(sample.content, null, 2)}
                  </pre>
                )}

                {/* Reviewer Comment & Action Buttons */}
                <div className="pt-2 flex flex-col md:flex-row md:items-center gap-3">
                  <div className="relative flex-1">
                    <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled={!isReviewer}
                      value={commentMap[sample.id] ?? ''}
                      onChange={(e) =>
                        setCommentMap((prev) => ({ ...prev, [sample.id]: e.target.value }))
                      }
                      placeholder={
                        isReviewer
                          ? 'Add reviewer feedback (used by Prompt Optimization)...'
                          : 'Reviewer comments appear here...'
                      }
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white outline-none disabled:opacity-70"
                    />
                  </div>

                  {isReviewer && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={submittingId === sample.id}
                        onClick={() => handleReviewAction(sample, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === sample.id}
                        onClick={() => handleReviewAction(sample, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => startEditing(sample)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-navy-900 text-xs font-semibold transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
