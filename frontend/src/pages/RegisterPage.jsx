import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers,
  Mail,
  Lock,
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
  Circle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const rules = useMemo(() => {
    return [
      { label: 'At least 8 characters', ok: password.length >= 8 },
      { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
      { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(password) },
      { label: 'One number (0-9)', ok: /\d/.test(password) },
    ];
  }, [password]);

  const allRulesValid = rules.every((r) => r.ok);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!allRulesValid) {
      setError('Please meet all password strength requirements.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register(name.trim(), email.trim(), password, role);
      addToast(`Account created! Welcome, ${user.name}.`, 'success');
      navigate('/dashboard');
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg).join(' ')
        : detail || 'Registration failed.';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen navy-gradient flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5 text-white">
          <div className="w-10 h-10 rounded-xl blue-accent-gradient flex items-center justify-center shadow-lg">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">Invent-a-Dataset</span>
        </Link>
        <h2 className="mt-6 text-2xl font-bold text-white">Create your account</h2>
        <p className="mt-1.5 text-sm text-slate-300">
          Choose a Dataset Creator (User) or Human Reviewer role.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 border border-slate-200">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Full Name</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Sharma"
                  minLength={2}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Account Role</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('user')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    role === 'user'
                      ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-navy-900">
                    <UserIcon className="w-4 h-4 text-blue-600" />
                    User
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Creates &amp; generates datasets</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('reviewer')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    role === 'reviewer'
                      ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-navy-900">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    Reviewer
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Approves, edits &amp; comments</p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  required
                />
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {rules.map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-xs ${
                      rule.ok ? 'text-emerald-600 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {rule.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl blue-accent-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 transition-all"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
