'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Users, Briefcase, TrendingUp, Plus, Loader2, Search, ChevronRight, LogOut, ShieldCheck } from 'lucide-react';
import { getJobs, getJobApplications, createJob } from '../../lib/api';

interface Job { id: number; title: string; company: string; location: string; job_type: string; }

function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className="ha-card flex items-center gap-5" style={{ minHeight: '140px' }}>
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ background: color + '15' }}>
        <div style={{ color }}>{icon}</div>
      </div>
      <div>
        <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest mb-1">{label}</p>
        <p className="text-4xl font-black text-[#0F172A]">{value}</p>
        {sub && <p className="text-xs font-semibold text-[#10B981] mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function RecruiterCenter() {
  const router = useRouter();
  const [userEmail,       setUserEmail]       = useState('');
  const [authChecked,     setAuthChecked]     = useState(false);
  const [jobs,            setJobs]            = useState<Job[]>([]);
  const [applicantCounts, setApplicantCounts] = useState<Record<number, number>>({});
  const [searchQuery,     setSearchQuery]     = useState('');
  const [showModal,       setShowModal]       = useState(false);
  const [isCreating,      setIsCreating]      = useState(false);
  const [isLoading,       setIsLoading]       = useState(true);
  const [newJob,          setNewJob]          = useState({ title: '', company: '', description: '', skills: '' });

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const role  = localStorage.getItem('user_role');
    const email = localStorage.getItem('user_email') || '';
    if (role !== 'recruiter') {
      router.push('/login/recruiter');
    } else {
      setUserEmail(email);
      setAuthChecked(true);
      loadJobs();
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_email');
    router.push('/login');
  };

  const loadJobs = async () => {
    try {
      const jobsData = await getJobs();
      setJobs(jobsData);
      const counts: Record<number, number> = {};
      for (const job of jobsData) {
        const apps = await getJobApplications(job.id);
        counts[job.id] = apps.length;
      }
      setApplicantCounts(counts);
    } catch (e) { console.error(e); }
    finally { setIsLoading(false); }
  };

  const handleCreateJob = async () => {
    if (!newJob.title || !newJob.description) return;
    setIsCreating(true);
    try {
      const token = localStorage.getItem('auth_token') || '';
      await createJob(newJob, token);
      setShowModal(false);
      setNewJob({ title: '', company: '', description: '', skills: '' });
      await loadJobs();
    } catch { alert('Failed to create job. Auth may have expired.'); }
    finally { setIsCreating(false); }
  };

  const totalCandidates = Object.values(applicantCounts).reduce((a, b) => a + b, 0);
  const filtered = jobs.filter(j =>
    j.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    j.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!authChecked || isLoading) return (
    <div className="h-screen flex flex-col items-center justify-center gap-4">
      <Loader2 className="h-10 w-10 animate-spin text-[#3B82F6]" />
      <p className="text-[#64748B] font-semibold">Loading Recruiter Intelligence...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-10">

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              <p className="text-xs font-bold text-[#10B981] uppercase tracking-widest">Recruiter Command Center</p>
            </div>
            <h1 className="text-[48px] font-black text-[#0F172A] leading-tight">Talent <span className="text-[#3B82F6]">Intelligence</span></h1>
            <p className="text-[#64748B] text-base mt-1">Signed in as <span className="font-bold text-[#0F172A]">{userEmail}</span></p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowModal(true)}
              className="ha-btn-primary flex items-center gap-2 px-7 font-bold"
              style={{ height: '48px', fontSize: '14px' }}>
              <Plus className="h-4 w-4" /> Post New Role
            </button>
            <button onClick={handleLogout}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[#E2E8F0] bg-white text-sm font-semibold text-[#64748B] hover:bg-rose-50 hover:border-rose-200 hover:text-[#F43F5E] transition-all"
              style={{ height: '48px' }}>
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard icon={<Users className="h-7 w-7" />}      label="Total Candidates" value={totalCandidates} sub="+12% this month" color="#3B82F6" />
          <StatCard icon={<Briefcase className="h-7 w-7" />}  label="Active Jobs"       value={jobs.length}                            color="#10B981" />
          <StatCard icon={<TrendingUp className="h-7 w-7" />} label="Average Score"     value="72%"                                    color="#F59E0B" />
        </div>

        {/* Posted Roles */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#0F172A]">Posted Roles</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
              <input className="ha-input pl-10" style={{ height: '40px', width: '220px', fontSize: '14px' }}
                placeholder="Search roles..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="ha-card text-center py-16 border-2 border-dashed border-[#E2E8F0]">
              <Briefcase className="h-10 w-10 text-[#94A3B8] mx-auto mb-3" />
              <p className="text-[#64748B] font-semibold">No roles posted yet.</p>
              <p className="text-[#94A3B8] text-sm mt-1">Click "Post New Role" to get started.</p>
            </div>
          ) : filtered.map(job => (
            <Link key={job.id} href={`/recruiter/${job.id}`}>
              <div className="ha-card flex items-center gap-5 hover:shadow-lg hover:border-[#3B82F6] border-2 border-transparent transition-all duration-200 cursor-pointer group"
                style={{ padding: '20px 24px' }}>
                <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] flex items-center justify-center shrink-0">
                  <Briefcase className="h-5 w-5 text-[#3B82F6]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#0F172A] text-base group-hover:text-[#3B82F6] transition-colors">{job.title}</p>
                  <p className="text-sm text-[#64748B]">{job.company} · {job.location || 'Remote'} · {job.job_type || 'Full-time'}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-2xl font-black text-[#0F172A]">{applicantCounts[job.id] || 0}</p>
                    <p className="text-xs text-[#64748B] font-semibold uppercase tracking-wider">Applicants</p>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-[#F1F5F9] group-hover:bg-[#3B82F6] flex items-center justify-center transition-colors">
                    <ChevronRight className="h-4 w-4 text-[#64748B] group-hover:text-white transition-colors" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Create Job Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-[32px] p-10 w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-black text-[#0F172A] mb-6">Post a New Role</h2>
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Job Title</label>
                <input className="ha-input" placeholder="e.g. Senior Python Developer"
                  value={newJob.title} onChange={e => setNewJob({...newJob, title: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Company</label>
                <input className="ha-input" placeholder="e.g. Google"
                  value={newJob.company} onChange={e => setNewJob({...newJob, company: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Job Description</label>
                <textarea className="ha-input" style={{ height: '100px', resize: 'vertical', paddingTop: '12px' }}
                  placeholder="Describe the role..." value={newJob.description}
                  onChange={e => setNewJob({...newJob, description: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Required Skills (comma-separated)</label>
                <input className="ha-input" placeholder="Python, FastAPI, PostgreSQL"
                  value={newJob.skills} onChange={e => setNewJob({...newJob, skills: e.target.value})} />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button className="flex-1 px-6 py-3 rounded-xl border-2 border-[#E2E8F0] font-bold text-[#64748B] hover:bg-[#F1F5F9] transition-colors"
                onClick={() => setShowModal(false)}>Cancel</button>
              <button className="flex-1 ha-btn-primary flex items-center justify-center gap-2 font-bold py-3"
                disabled={isCreating} onClick={handleCreateJob}>
                {isCreating ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating...</> : 'Create Role'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
