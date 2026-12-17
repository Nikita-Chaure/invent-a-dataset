import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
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
import { QualityDisclaimerBanner } from '../components/StatusBadges';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/analytics/overview')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.detail || 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm">Computing live dataset analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card-surface p-8 text-center">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <p className="text-sm text-slate-600">{error}</p>
      </div>
    );
  }

  const charts = data?.charts || {};
  const kpis = data?.kpis || {};
  const qualityByDs = charts.quality_by_dataset || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Dataset Analytics</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Interactive telemetry across quality validation, semantic duplicate rate, domains, and review throughput.
        </p>
      </div>

      <QualityDisclaimerBanner />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Avg Quality Indicator</p>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">{kpis.avg_quality_score ?? 0}%</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Valid Samples</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{kpis.valid_samples ?? 0}</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Warning / Invalid</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            {(kpis.warning_samples ?? 0) + (kpis.invalid_samples ?? 0)}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Prompt Versions</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">{kpis.prompt_versions_count ?? 0}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-navy-900 mb-4">AI Validation Distribution</h2>
          <div className="h-64">
            <Bar
              data={{
                labels: charts.validation_distribution?.labels || ['Valid', 'Warning', 'Invalid'],
                datasets: [
                  {
                    label: 'Samples',
                    data: charts.validation_distribution?.values || [0, 0, 0],
                    backgroundColor: ['#10B981', '#F59E0B', '#F43F5E'],
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
              }}
            />
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-navy-900 mb-4">Human Review Decisions</h2>
          <div className="h-64 flex items-center justify-center">
            <Doughnut
              data={{
                labels: charts.review_distribution?.labels || ['Approved', 'Rejected', 'Pending'],
                datasets: [
                  {
                    data: charts.review_distribution?.values || [0, 0, 0],
                    backgroundColor: ['#10B981', '#F43F5E', '#94A3B8'],
                    borderWidth: 0,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-navy-900 mb-4">Quality Score per Dataset</h2>
          <div className="h-64">
            <Bar
              data={{
                labels: qualityByDs.length ? qualityByDs.map((q) => q.title) : ['No Datasets'],
                datasets: [
                  {
                    label: 'Avg Quality Score (%)',
                    data: qualityByDs.length ? qualityByDs.map((q) => q.avg_score) : [0],
                    backgroundColor: '#2563EB',
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
              }}
            />
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-navy-900 mb-4">Samples by Domain / Topic</h2>
          <div className="h-64">
            <Bar
              data={{
                labels: charts.topic_breakdown?.labels?.length ? charts.topic_breakdown.labels : ['None'],
                datasets: [
                  {
                    label: 'Total Samples',
                    data: charts.topic_breakdown?.values?.length ? charts.topic_breakdown.values : [0],
                    backgroundColor: '#0F1D36',
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
