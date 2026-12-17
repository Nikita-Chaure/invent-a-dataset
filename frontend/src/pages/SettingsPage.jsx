import React, { useEffect, useState } from 'react';
import { Save, Loader2, KeyRound, Cpu, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    llm_provider: 'auto',
    llm_model: 'gpt-4o-mini',
    llm_api_key: '',
    llm_base_url: '',
    similarity_threshold: 0.85,
  });
  const [meta, setMeta] = useState({
    has_api_key: false,
    env_llm_configured: false,
    embedding_model: 'all-MiniLM-L6-v2',
  });

  useEffect(() => {
    api
      .get('/api/settings')
      .then((res) => {
        const s = res.data?.settings;
        if (s) {
          setForm({
            llm_provider: s.llm_provider || 'auto',
            llm_model: s.llm_model || '',
            llm_api_key: s.masked_api_key || '',
            llm_base_url: s.llm_base_url || '',
            similarity_threshold: s.similarity_threshold ?? 0.85,
          });
          setMeta({
            has_api_key: s.has_api_key,
            env_llm_configured: s.env_llm_configured,
            embedding_model: s.embedding_model,
          });
        }
      })
      .catch(() => addToast('Failed to load settings.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/api/settings', {
        ...form,
        similarity_threshold: Number(form.similarity_threshold),
      });
      const s = res.data?.settings;
      if (s) {
        setForm((prev) => ({ ...prev, llm_api_key: s.masked_api_key || '' }));
        setMeta((prev) => ({ ...prev, has_api_key: s.has_api_key }));
      }
      addToast('Settings saved successfully.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Workspace Settings</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure LLM provider credentials, model selection, and default semantic deduplication threshold.
        </p>
      </div>

      <div className="card-surface p-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Signed-in Profile</p>
          <p className="text-base font-bold text-navy-900 mt-1">{user?.name}</p>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold capitalize">
          <ShieldCheck className="w-4 h-4" /> {user?.role}
        </span>
      </div>

      <form onSubmit={handleSave} className="card-surface p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">LLM &amp; Embedding Configuration</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {meta.has_api_key || meta.env_llm_configured ? 'Live LLM Key Active' : 'Demo Mode (No Key)'}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              LLM Provider
            </label>
            <select
              value={form.llm_provider}
              onChange={(e) => setForm({ ...form, llm_provider: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
            >
              <option value="auto">Auto (Env or OpenAI)</option>
              <option value="openai">OpenAI</option>
              <option value="groq">Groq (Llama 3)</option>
              <option value="ollama">Ollama (Local Llama)</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Model Name
            </label>
            <input
              type="text"
              value={form.llm_model}
              onChange={(e) => setForm({ ...form, llm_model: e.target.value })}
              placeholder="gpt-4o-mini or llama-3.3-70b-versatile"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            API Key (Optional — leave blank for Demo Mode)
          </label>
          <input
            type="password"
            value={form.llm_api_key}
            onChange={(e) => setForm({ ...form, llm_api_key: e.target.value })}
            placeholder="sk-... or gsk_..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            Custom Base URL (Optional)
          </label>
          <input
            type="text"
            value={form.llm_base_url}
            onChange={(e) => setForm({ ...form, llm_base_url: e.target.value })}
            placeholder="https://api.groq.com/openai/v1 or http://localhost:11434/v1"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none"
          />
        </div>

        <div className="pt-2 border-t border-slate-100 grid sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Default Cosine Similarity Threshold ({Number(form.similarity_threshold).toFixed(2)})
            </label>
            <input
              type="range"
              min="0.50"
              max="0.99"
              step="0.01"
              value={form.similarity_threshold}
              onChange={(e) => setForm({ ...form, similarity_threshold: e.target.value })}
              className="w-full accent-blue-600"
            />
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <p className="font-semibold text-navy-900 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-blue-600" /> Embedding Engine
            </p>
            <p className="text-slate-600 mt-0.5">{meta.embedding_model}</p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl blue-accent-gradient text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
