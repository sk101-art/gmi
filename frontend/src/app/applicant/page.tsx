'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, Loader2, Brain, Send, Search as SearchIcon,
         CheckCircle, AlertCircle, LogOut, Lock } from 'lucide-react';
import { StatusBar } from '@/components/StatusBar';
import { getJobs, analyzeOnly, applyToJob, getMyApplications } from '../../lib/api';

// ─── Types ───────────────────────────────────────────────────────────────────
interface Job { id: number; title: string; company: string; }
interface AnalysisReport {
  score_card: {
    overall_match_score: number; technical_score: number;
    experience_score: number;   cultural_fit_score: number;
    justification: string;      gaps: Array<{ skill: string; severity: string }>;
  };
  suggestions: Array<{ section: string; original_text: string; suggested_rewrite: string; impact_explanation: string }>;
}
interface Application { id: number; job_title: string; job_company: string; status: string; match_score: number; }

// ─── Score Ring ──────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 160 }: { score: number; size?: number }) {
  const r = (size / 2) - 12; const circ = 2 * Math.PI * r;
  const offset = circ - (circ * score) / 100;
  const color = score >= 80 ? '#10B981' : score >= 60 ? '#3B82F6' : '#F59E0B';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#E2E8F0" strokeWidth="10" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black" style={{ color }}>{score}%</span>
        <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">Match</span>
      </div>
    </div>
  );
}

function ScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className="text-sm font-semibold text-[#64748B]">{label}</span>
        <span className="text-sm font-black text-[#0F172A]">{score}%</span>
      </div>
      <div className="h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

// ─── Tab Button ──────────────────────────────────────────────────────────────
function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className="flex-1 py-3 text-sm font-bold rounded-xl transition-all duration-200"
      style={{
        background: active ? '#0F172A' : 'transparent',
        color:      active ? '#FFFFFF' : '#64748B',
      }}>
      {children}
    </button>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function ApplicantPortal() {
  const router = useRouter();

  // Auth state
  const [userEmail,    setUserEmail]    = useState('');
  const [authChecked,  setAuthChecked]  = useState(false);

  // Tab state
  const [activeTab, setActiveTab] = useState<'application' | 'analysis'>('application');

  // Shared
  const [jobs,          setJobs]          = useState<Job[]>([]);

  // Application tab
  const [appJobId,      setAppJobId]      = useState<number | ''>('');
  const [appName,       setAppName]       = useState('');
  const [appEmail,      setAppEmail]      = useState('');
  const [appFile,       setAppFile]       = useState<File | null>(null);
  const [isApplying,    setIsApplying]    = useState(false);
  const [successMsg,    setSuccessMsg]    = useState('');
  const [myApplications, setMyApplications] = useState<Application[]>([]);
  const [isLoadingApps,  setIsLoadingApps]  = useState(false);

  // Analysis tab
  const [anlJobId,      setAnlJobId]      = useState<number | ''>('');
  const [anlFile,       setAnlFile]       = useState<File | null>(null);
  const [isAnalyzing,   setIsAnalyzing]   = useState(false);
  const [report,        setReport]        = useState<AnalysisReport | null>(null);

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const role  = localStorage.getItem('user_role');
    const email = localStorage.getItem('user_email') || '';
    if (role !== 'applicant') {
      router.push('/login/applicant');
    } else {
      setUserEmail(email);
      setAppEmail(email);
      setAuthChecked(true);
      getJobs().then(setJobs).catch(console.error);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_email');
    router.push('/login');
  };

  // ── Application tab handlers ────────────────────────────────────────────────
  const handleApply = async () => {
    if (!appFile || !appJobId || !appName || !appEmail) return;
    setIsApplying(true); setSuccessMsg('');
    try {
      await applyToJob(appFile, Number(appJobId), appName, appEmail);
      setSuccessMsg('Application submitted successfully!');
      setAppFile(null); setAppJobId('');
      loadMyApps();
    } catch { alert('Submission failed. Ensure backend is running on port 8010.'); }
    finally { setIsApplying(false); }
  };

  const loadMyApps = async () => {
    if (!appEmail) return;
    setIsLoadingApps(true);
    try { setMyApplications(await getMyApplications(appEmail)); }
    catch { console.error('Failed to load applications'); }
    finally { setIsLoadingApps(false); }
  };

  useEffect(() => { if (authChecked && appEmail) loadMyApps(); }, [authChecked]);

  // ── Analysis tab handler ────────────────────────────────────────────────────
  const handleAnalyze = async () => {
    if (!anlFile || !anlJobId) return;
    setIsAnalyzing(true); setReport(null);
    try { setReport(await analyzeOnly(anlFile, Number(anlJobId))); }
    catch { alert('Analysis failed. Check backend.'); }
    finally { setIsAnalyzing(false); }
  };

  if (!authChecked) return (
    <div className="h-screen flex flex-col items-center justify-center gap-4">
      <Loader2 className="h-10 w-10 animate-spin text-[#3B82F6]" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="max-w-[1100px] mx-auto px-6 py-10 space-y-10">

        {/* ── Page Header ── */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold text-[#3B82F6] uppercase tracking-widest mb-2">Applicant Portal</p>
            <h1 className="text-[44px] font-black text-[#0F172A] leading-tight">
              Your Career <span className="text-[#3B82F6]">Hub</span>
            </h1>
            <p className="text-[#64748B] mt-1">Welcome back, <span className="font-bold text-[#0F172A]">{userEmail}</span></p>
          </div>
          <button onClick={handleLogout}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[#E2E8F0] bg-white text-sm font-semibold text-[#64748B] hover:bg-rose-50 hover:border-rose-200 hover:text-[#F43F5E] transition-all">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>

        {/* ── Tab Navigation ── */}
        <div className="ha-card p-2 flex gap-2">
          <TabBtn active={activeTab === 'application'} onClick={() => setActiveTab('application')}>
            📤 Application
          </TabBtn>
          <TabBtn active={activeTab === 'analysis'} onClick={() => setActiveTab('analysis')}>
            🔍 AI Analysis
          </TabBtn>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            TAB 1: APPLICATION
        ══════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'application' && (
          <div className="space-y-8">

            {/* Submit form */}
            <div className="ha-card-lg space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">Submit Application</h2>
                <p className="text-sm text-[#64748B] mt-1">Apply directly — your resume will be analyzed and sent to the recruiter.</p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Select Job Role</label>
                    <select className="ha-input appearance-none cursor-pointer" value={appJobId}
                      onChange={e => setAppJobId(Number(e.target.value))}>
                      <option value="">— Choose a position —</option>
                      {jobs.map(j => <option key={j.id} value={j.id}>{j.title} @ {j.company}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Your Full Name</label>
                    <input className="ha-input" placeholder="Alex Johnson" value={appName} onChange={e => setAppName(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Email Address</label>
                    <input type="email" className="ha-input" placeholder="alex@example.com" value={appEmail}
                      onChange={e => setAppEmail(e.target.value)} />
                  </div>
                </div>

                {/* File Upload */}
                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Upload Resume</label>
                  <div className={`h-[196px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all cursor-pointer ${appFile ? 'border-[#3B82F6] bg-blue-50' : 'border-[#E2E8F0] hover:border-[#3B82F6] bg-[#F8FAFC]'}`}>
                    <input type="file" id="app-resume" className="hidden" accept=".pdf,.doc,.docx"
                      onChange={e => setAppFile(e.target.files?.[0] || null)} />
                    <label htmlFor="app-resume" className="cursor-pointer flex flex-col items-center gap-3 w-full h-full justify-center">
                      {appFile
                        ? <><FileText className="h-10 w-10 text-[#3B82F6]" /><p className="font-bold text-[#3B82F6] text-sm truncate max-w-[200px]">{appFile.name}</p></>
                        : <><Upload className="h-10 w-10 text-[#94A3B8]" /><p className="font-semibold text-[#64748B]">Click to upload PDF or DOCX</p><p className="text-xs text-[#94A3B8]">Max 10MB</p></>}
                    </label>
                  </div>
                </div>
              </div>

              {successMsg && (
                <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-3 rounded-xl text-sm font-semibold">
                  <CheckCircle className="h-4 w-4 shrink-0" /> {successMsg}
                </div>
              )}

              <button onClick={handleApply} disabled={isApplying || !appFile || !appJobId || !appName || !appEmail}
                className="ha-btn-primary w-full flex items-center justify-center gap-2 font-bold"
                style={{ height: '52px', fontSize: '15px' }}>
                {isApplying ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</> : <><Send className="h-4 w-4" /> Submit Application</>}
              </button>
            </div>

            {/* ── My Applications ── */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-[#0F172A]">My Application Status</h2>
                <button onClick={loadMyApps} disabled={isLoadingApps}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-[#E2E8F0] bg-white text-sm font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors">
                  {isLoadingApps ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchIcon className="h-4 w-4" />}
                  Refresh
                </button>
              </div>

              {isLoadingApps ? (
                <div className="ha-card flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-[#3B82F6]" />
                </div>
              ) : myApplications.length === 0 ? (
                <div className="ha-card text-center py-16 border-2 border-dashed border-[#E2E8F0]">
                  <div className="w-16 h-16 bg-[#F1F5F9] rounded-full flex items-center justify-center mx-auto mb-4">
                    <Send className="h-7 w-7 text-[#94A3B8]" />
                  </div>
                  <p className="text-[#64748B] font-semibold">No applications yet.</p>
                  <p className="text-[#94A3B8] text-sm mt-1">Submit your first application above.</p>
                </div>
              ) : (
                myApplications.map(app => (
                  <div key={app.id} className="ha-card">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-lg font-bold text-[#0F172A]">{app.job_title}</h3>
                        <p className="text-sm text-[#64748B]">{app.job_company}</p>
                      </div>
                      <span className="px-4 py-1.5 rounded-full text-sm font-black bg-blue-50 text-[#3B82F6]">
                        {app.match_score}% Match
                      </span>
                    </div>
                    <StatusBar currentStatus={app.status || 'applied'} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════════
            TAB 2: ANALYSIS (private — not submitted to recruiter)
        ══════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'analysis' && (
          <div className="space-y-8">

            {/* Privacy notice */}
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-100 px-5 py-4 rounded-2xl">
              <Lock className="h-5 w-5 text-[#F59E0B] shrink-0" />
              <div>
                <p className="text-sm font-bold text-[#92400E]">Private Analysis Mode</p>
                <p className="text-xs text-[#B45309] mt-0.5">Results are shown only to you. Nothing is sent to recruiters.</p>
              </div>
            </div>

            {/* Analysis form */}
            <div className="ha-card-lg space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">AI Resume Analysis</h2>
                <p className="text-sm text-[#64748B] mt-1">Get AI feedback on your resume before applying.</p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Select Job for Analysis</label>
                    <select className="ha-input appearance-none cursor-pointer" value={anlJobId}
                      onChange={e => setAnlJobId(Number(e.target.value))}>
                      <option value="">— Choose a position —</option>
                      {jobs.map(j => <option key={j.id} value={j.id}>{j.title} @ {j.company}</option>)}
                    </select>
                  </div>
                  <div className="ha-card p-4 space-y-2 bg-[#F8FAFC]">
                    <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">What you'll get:</p>
                    {['Overall compatibility score', 'Technical skill gap analysis', 'AI-powered rewrite suggestions', 'Cultural fit assessment'].map(i => (
                      <div key={i} className="flex items-center gap-2 text-sm text-[#475569]">
                        <CheckCircle className="h-3.5 w-3.5 text-[#10B981] shrink-0" /> {i}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-widest mb-2">Upload Resume</label>
                  <div className={`h-[196px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all cursor-pointer ${anlFile ? 'border-[#10B981] bg-emerald-50' : 'border-[#E2E8F0] hover:border-[#10B981] bg-[#F8FAFC]'}`}>
                    <input type="file" id="anl-resume" className="hidden" accept=".pdf,.doc,.docx"
                      onChange={e => setAnlFile(e.target.files?.[0] || null)} />
                    <label htmlFor="anl-resume" className="cursor-pointer flex flex-col items-center gap-3 w-full h-full justify-center">
                      {anlFile
                        ? <><FileText className="h-10 w-10 text-[#10B981]" /><p className="font-bold text-[#10B981] text-sm truncate max-w-[200px]">{anlFile.name}</p></>
                        : <><Upload className="h-10 w-10 text-[#94A3B8]" /><p className="font-semibold text-[#64748B]">Click to upload PDF or DOCX</p><p className="text-xs text-[#94A3B8]">Max 10MB</p></>}
                    </label>
                  </div>
                </div>
              </div>

              <button onClick={handleAnalyze} disabled={isAnalyzing || !anlFile || !anlJobId}
                className="w-full flex items-center justify-center gap-2 font-bold text-white rounded-xl transition-all"
                style={{
                  height: '52px', fontSize: '15px',
                  background: 'linear-gradient(135deg, #10B981, #059669)',
                  opacity: (!anlFile || !anlJobId) ? 0.5 : 1, cursor: (!anlFile || !anlJobId) ? 'not-allowed' : 'pointer'
                }}>
                {isAnalyzing ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyzing...</> : <><Brain className="h-4 w-4" /> Run AI Analysis</>}
              </button>
            </div>

            {/* ── Report ── */}
            {report && (
              <div className="space-y-6 animate-in">
                <h2 className="text-[32px] font-black text-[#0F172A]">Analysis <span className="text-[#10B981]">Results</span></h2>

                <div className="grid md:grid-cols-2 gap-6">
                  {/* Score Ring */}
                  <div className="ha-card flex flex-col items-center justify-center py-8 gap-6"
                    style={{ background: 'linear-gradient(135deg, #0F172A, #1E3A5F)' }}>
                    <p className="text-sm font-bold text-emerald-300 uppercase tracking-widest">Overall Match Score</p>
                    <ScoreRing score={report.score_card.overall_match_score} size={180} />
                    <p className="text-white/60 text-sm text-center max-w-xs px-4">{report.score_card.justification}</p>
                  </div>

                  {/* Sub-scores */}
                  <div className="ha-card space-y-5 flex flex-col justify-center">
                    <ScoreBar label="Technical Depth"    score={report.score_card.technical_score}    color="#3B82F6" />
                    <ScoreBar label="Experience Match"   score={report.score_card.experience_score}   color="#10B981" />
                    <ScoreBar label="Cultural Alignment" score={report.score_card.cultural_fit_score} color="#8B5CF6" />

                    {report.score_card.gaps.length > 0 && (
                      <div className="border-t pt-4">
                        <p className="text-xs font-bold text-[#F59E0B] uppercase tracking-widest mb-3">Skill Gaps to Address</p>
                        <div className="flex flex-wrap gap-2">
                          {report.score_card.gaps.map((g, i) => (
                            <span key={i} className="px-3 py-1 rounded-full text-xs font-bold uppercase"
                              style={{ background: g.severity === 'High' ? '#FFF1F2' : '#FFFBEB', color: g.severity === 'High' ? '#F43F5E' : '#F59E0B' }}>
                              {g.skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Suggestions */}
                {report.suggestions.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-xl font-bold text-[#0F172A]">AI Recommendations</h3>
                    {report.suggestions.map((s, i) => (
                      <div key={i} className="ha-card border-l-4 border-[#10B981] pl-6">
                        <p className="text-xs font-bold text-[#10B981] uppercase tracking-widest mb-3">{s.section} — Optimization</p>
                        <div className="grid md:grid-cols-2 gap-5">
                          <div>
                            <p className="text-xs text-[#94A3B8] uppercase tracking-widest mb-1">Current</p>
                            <p className="text-[#64748B] line-through text-sm italic">"{s.original_text}"</p>
                          </div>
                          <div>
                            <p className="text-xs text-[#10B981] uppercase tracking-widest mb-1 font-bold">AI Enhancement</p>
                            <p className="text-[#0F172A] font-semibold text-sm">"{s.suggested_rewrite}"</p>
                            <p className="mt-2 text-xs text-[#10B981] font-medium bg-emerald-50 px-3 py-2 rounded-lg">{s.impact_explanation}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
