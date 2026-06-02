'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Briefcase, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';

export default function RecruiterLoginPage() {
  const router = useRouter();
  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading]       = useState(false);
  const [error, setError]               = useState('');

  // Already logged in → skip
  useEffect(() => {
    if (localStorage.getItem('user_role') === 'recruiter') router.push('/recruiter');
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setError('Please fill in all fields.'); return; }
    setIsLoading(true); setError('');
    try {
      const form = new URLSearchParams();
      form.append('username', email);
      form.append('password', password);

      const res = await fetch(`${API_BASE}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Login failed');
      }

      const data = await res.json();
      localStorage.setItem('auth_token', data.access_token);
      localStorage.setItem('user_role',  'recruiter');
      localStorage.setItem('user_email', email);
      router.push('/recruiter');
    } catch (err: any) {
      setError(err.message || 'Login failed. Check credentials.');
    } finally { setIsLoading(false); }
  };

  return (
    <div className="min-h-screen geo-bg flex flex-col items-center justify-center px-4 py-12">
      {/* Logo Section */}
      <Link href="/" className="flex items-center gap-2.5 mb-10 transition-transform hover:scale-105">
        <div className="bg-[#3B82F6] p-2 rounded-xl shadow-lg shadow-blue-200">
          <Briefcase className="h-6 w-6 text-white" />
        </div>
        <span className="text-2xl font-black text-[#0F172A] tracking-tight">
          Hire<span className="text-[#3B82F6]">Ability</span>
        </span>
      </Link>

      {/* Main Login Card */}
      <div className="w-full max-w-[440px] bg-white/80 backdrop-blur-xl rounded-[32px] p-10 sm:p-12 border border-white shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Role Header */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-[#F0FDF4] flex items-center justify-center mb-4 shadow-inner border border-emerald-50">
            <ShieldCheck className="h-8 w-8 text-[#10B981]" />
          </div>
          <h1 className="text-[28px] font-black text-[#0F172A] tracking-tight">Recruiter Access</h1>
          <p className="text-[#64748B] text-sm font-medium mt-1">Manage your talent pipeline</p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-[0.15em] mb-2 px-1">
              Recruiter ID / Email
            </label>
            <input 
              type="email" 
              className="ha-input w-full" 
              placeholder="recruiter@hireability.ai"
              value={email} 
              onChange={e => setEmail(e.target.value)} 
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-[0.15em] mb-2 px-1">
              Secure Key
            </label>
            <div className="relative">
              <input 
                type={showPassword ? 'text' : 'password'} 
                className="ha-input w-full pr-12"
                placeholder="••••••••" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
              />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#10B981] transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-100 text-[#F43F5E] text-sm font-semibold px-4 py-3 rounded-xl animate-in fade-in duration-300">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={isLoading}
            className="w-full h-[56px] bg-[#10B981] hover:bg-[#059669] text-white rounded-2xl font-black text-base shadow-lg shadow-emerald-200 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3 mt-4"
          >
            {isLoading ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> Authenticating...</>
            ) : (
              'Sign In as Recruiter'
            )}
          </button>
        </form>

        {/* Role Switcher */}
        <div className="mt-10 pt-8 border-t border-slate-100 flex flex-col items-center gap-4">
          <p className="text-center text-sm text-[#64748B] font-medium">
            Applying for a job?{' '}
            <Link href="/login/applicant" className="text-[#10B981] font-black hover:underline underline-offset-4 decoration-2">
              Applicant Access
            </Link>
          </p>
          <Link href="/login" className="text-xs font-bold text-[#94A3B8] hover:text-[#64748B] transition-colors">
            ← Back to Role Selection
          </Link>
        </div>
      </div>
    </div>
  );
}
