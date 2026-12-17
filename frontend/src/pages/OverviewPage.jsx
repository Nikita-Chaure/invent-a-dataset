import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Sparkles,
  Loader2,
  AlertCircle,
  Activity,
  ArrowRight,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import { GenerationModeBadge } from '../components/StatusBadges';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function OverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/analytics/overview');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading live workspace statistics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card-surface p-8 text-center max-w-lg mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-navy-900">Unable to Load Overview</h3>
        <p className="text-sm text-slate-600 mt-1">{error}</p>
        <button
          onClick={fetchOverview}
          className="mt-4 px-4 py-2 rounded-lg blue-accent-gradient text-white text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const recentDatasets = data?.recent_datasets || [];
  const recentActivities = data?.recent_activities || [];

  const kpiCards = [
    { label: 'Total Datasets', value: kpis.total_datasets ?? 0, icon: Database, color: 'text-blue-600 bg-blue-50' },
    { label: 'Total Generated Samples', value: kpis.total_samples ?? 0, icon: FileText, color: 'text-navy-800 bg-slate-100' },
    { label: 'Approved Samples', value: kpis.approved_samples ?? 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Rejected Samples', value: kpis.rejected_samples ?? 0, icon: XCircle, color: 'text-rose-600 bg-rose-50' },
    { label: 'Pending Reviews', value: kpis.pending_reviews ?? 0, icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Duplicate Samples', value: kpis.duplicate_samples ?? 0, icon: Copy, color: 'text-purple-600 bg-purple-50' },
  ];

  const timelineLabels = charts.generation_timeline?.labels || [];
  const timelineValues = charts.generation_timeline?.values || [];

  const barData = {
    labels: timelineLabels.length ? timelineLabels : ['No Data'],
    datasets: [
      {
        label: 'Generated Samples',
        data: timelineValues.length ? timelineValues : [0],
        backgroundColor: '#2563EB',
        borderRadius: 6,
      },
    ],
  };

  const reviewValues = charts.review_distribution?.values || [0, 0, 0];
  const doughnutData = {
    labels: ['Approved', 'Rejected', 'Pending'],
    datasets: [
      {
        data: reviewValues,
        backgroundColor: ['#10B981', '#F43F5E', '#94A3B8'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Workspace Overview</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time metrics across generated datasets, validation checks, duplicates, and human review.
          </p>
        </div>
        <Link
          to="/dashboard/generate"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl blue-accent-gradient text-white text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity"
        >
          <Sparkles className="w-4 h-4" />
          Generate Dataset
        </Link>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card-surface p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-navy-900">{card.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Generation Activity</h2>
              <p className="text-xs text-slate-500">Samples generated across dates</p>
            </div>
            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
              Avg Quality Indicator: {kpis.avg_quality_score ?? 0}%
            </span>
          </div>
          <div className="h-64">
            <Bar
              data={barData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-navy-900">Review Status</h2>
            <p className="text-xs text-slate-500">Approval &amp; rejection distribution</p>
          </div>
          {kpis.total_samples === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 text-sm">
              <Clock className="w-8 h-8 mb-2 opacity-60" />
              No samples generated yet.
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <Doughnut
                data={doughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom' } },
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Recent Datasets & Recent Activities */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-navy-900">Recent Datasets</h2>
            <Link
              to="/dashboard/datasets"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentDatasets.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
              <Database className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600">No datasets created yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Generate your first synthetic dataset to populate live metrics.
              </p>
              <Link
                to="/dashboard/generate"
                className="inline-flex items-center gap-1.5 mt-4 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" /> Start Generating
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="pb-2.5 font-semibold">Title</th>
                    <th className="pb-2.5 font-semibold">Topic</th>
                    <th className="pb-2.5 font-semibold">Samples</th>
                    <th className="pb-2.5 font-semibold">Approved</th>
                    <th className="pb-2.5 font-semibold">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentDatasets.map((ds) => (
                    <tr key={ds.id} className="hover:bg-slate-50/80">
                      <td className="py-3 font-semibold text-navy-900">{ds.title}</td>
                      <td className="py-3 text-slate-600">{ds.topic}</td>
                      <td className="py-3 font-medium">{ds.stats?.total_samples ?? 0}</td>
                      <td className="py-3 text-emerald-600 font-semibold">
                        {ds.stats?.approved_samples ?? 0}
                      </td>
                      <td className="py-3">
                        <GenerationModeBadge mode={ds.generation_mode} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 card-surface p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Recent Activity</h2>
          </div>

          {recentActivities.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No recorded activities yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {recentActivities.map((act) => (
                <div key={act.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-medium text-navy-900 leading-snug">{act.description}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{act.user_name}</span>
                    <span>{new Date(act.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
