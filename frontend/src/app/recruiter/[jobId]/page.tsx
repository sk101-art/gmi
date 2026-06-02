'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft, Search, Download, Loader2, Trophy, Users,
  TrendingUp, Calendar, X, CheckCircle, Mail, Phone,
  Star, AlertTriangle, Zap
} from 'lucide-react';
import { getJobDetail, getJobApplications, updateApplicationStatus } from '../../../lib/api';

// ─── Types ──────────────────────────────────────────────────────────────────
interface Gap { skill: string; severity: string; }
interface ScoreCard {
  overall_match_score: number;
  technical_score: number;
  experience_score: number;
  cultural_fit_score: number;
  justification: string;
  gaps: Gap[];
}
interface Application {
  id: number;
  candidate_name: string;
  candidate_email: string;
  match_score: number;
  status: string;
  created_at: string;
  analysis?: { score_card: ScoreCard; suggestions: any[] };
  resume_data?: {
    full_name: string; email: string; phone: string;
    skills: string[]; summary: string;
  };
}
interface Job {
  id: number; title: string; company: string;
  location: string; description: string; required_skills: string;
}

// ─── Sub-components ──────────────────────────────────────────────────────────
function ScoreRing({ score, size = 140 }: { score: number; size?: number }) {
  const r = (size / 2) - 10;
  const circ = 2 * Math.PI * r;
  const offset = circ - (circ * score) / 100;
  const color = score >= 80 ? '#10B981' : score >= 60 ? '#3B82F6' : '#F59E0B';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#E2E8F0" strokeWidth="9" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="9"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-black" style={{ color }}>{score}%</span>
        <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">Match</span>
      </div>
    </div>
  );
}

function SubScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between">
        <span className="text-xs font-semibold text-[#64748B]">{label}</span>
        <span className="text-xs font-black text-[#0F172A]">{score}%</span>
      </div>
      <div className="h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

function StatPill({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="ha-card flex flex-col items-center justify-center text-center py-6 gap-1">
      <span className="text-3xl font-black" style={{ color }}>{value}</span>
      <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-widest">{label}</span>
    </div>
  );
}

function tierBadge(score: number) {
  if (score >= 85) return { label: 'ELITE', bg: '#F0FDF4', color: '#10B981' };
  if (score >= 70) return { label: 'STRONG', bg: '#EFF6FF', color: '#3B82F6' };
  if (score >= 55) return { label: 'GOOD', bg: '#FFFBEB', color: '#F59E0B' };
  return { label: 'REVIEW', bg: '#FFF1F2', color: '#F43F5E' };
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; bg: string; color: string }> = {
    applied:              { label: 'APPLIED',    bg: '#EFF6FF', color: '#3B82F6' },
    under_review:         { label: 'REVIEWING',  bg: '#FFFBEB', color: '#F59E0B' },
    interview_scheduled:  { label: 'INTERVIEW',  bg: '#F0FDF4', color: '#10B981' },
    rejected:             { label: 'REJECTED',   bg: '#FFF1F2', color: '#F43F5E' },
  };
  return map[status] || map['applied'];
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function CandidatePipeline() {
  const { jobId } = useParams();
  const router = useRouter();

  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [selected, setSelected] = useState<Application | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    // Auth guard
    const role = typeof window !== 'undefined' ? localStorage.getItem('user_role') : null;
    if (role !== 'recruiter') { router.push('/login/recruiter'); return; }

    if (!jobId) return;
    Promise.all([getJobDetail(jobId as string), getJobApplications(jobId as string)])
      .then(([jobData, apps]) => {
        setJob(jobData);
        const sorted = [...apps].sort((a, b) => b.match_score - a.match_score);
        setApplications(sorted);
        if (sorted.length > 0) setSelected(sorted[0]);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [jobId]);

  const handleStatusChange = async (newStatus: string) => {
    if (!selected) return;
    setActionLoading(true);
    try {
      await updateApplicationStatus(selected.id, newStatus);
      const updated = applications.map(a => a.id === selected.id ? { ...a, status: newStatus } : a);
      setApplications(updated);
      setSelected({ ...selected, status: newStatus });
    } catch { alert('Failed to update status. Check backend.'); }
    finally { setActionLoading(false); }
  };

  const filtered = applications.filter(a =>
    a.candidate_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.candidate_email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const avgScore = applications.length
    ? Math.round(applications.reduce((s, a) => s + a.match_score, 0) / applications.length)
    : 0;
  const topScore = applications.length ? applications[0]?.match_score : 0;
  const interviewCount = applications.filter(a => a.status === 'interview_scheduled').length;

  if (isLoading) return (
    <div className="h-screen flex flex-col items-center justify-center gap-4">
      <Loader2 className="h-10 w-10 animate-spin text-[#3B82F6]" />
      <p className="text-[#64748B] font-semibold">Loading candidate pipeline...</p>
    </div>
  );

  if (!job) return (
    <div className="h-screen flex items-center justify-center">
      <p className="text-[#F43F5E] font-semibold">Job not found.</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">

        {/* ── Back + Header ── */}
        <div>
          <Link href="/recruiter" className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] hover:text-[#3B82F6] transition-colors mb-6">
            <ChevronLeft className="h-4 w-4" /> Back to Dashboard
          </Link>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <p className="text-xs font-bold text-[#3B82F6] uppercase tracking-widest mb-1">Candidate Pipeline</p>
              <h1 className="text-[40px] font-black text-[#0F172A] leading-tight">{job.title}</h1>
              <p className="text-[#64748B] font-medium mt-1">
                {job.company}{job.location ? ` · ${job.location}` : ''}
              </p>
            </div>
            <div className="flex gap-3">
              <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[#E2E8F0] bg-white text-sm font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors">
                <Download className="h-4 w-4" /> Export
              </button>
            </div>
          </div>
        </div>

        {/* ── 4-column Stats ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatPill label="Applicants"   value={applications.length} color="#3B82F6" />
          <StatPill label="Avg Score"    value={`${avgScore}%`}       color="#F59E0B" />
          <StatPill label="Top Match"    value={`${topScore}%`}       color="#10B981" />
          <StatPill label="Interviews"   value={interviewCount}        color="#8B5CF6" />
        </div>

        {/* ── Main 2-column layout ── */}
        <div className="flex gap-6" style={{ minHeight: '600px' }}>

          {/* ── LEFT: Candidate Sidebar (320px) ── */}
          <div className="shrink-0" style={{ width: '320px' }}>
            <div className="ha-card h-full flex flex-col gap-0 p-0 overflow-hidden">
              {/* Search header */}
              <div className="p-4 border-b border-[#E2E8F0]">
                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest mb-3">
                  Ranked Candidates ({applications.length})
                </p>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
                  <input
                    className="ha-input pl-9 text-sm"
                    style={{ height: '40px', fontSize: '14px' }}
                    placeholder="Search candidates..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto">
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                    <Users className="h-8 w-8 text-[#94A3B8] mb-3" />
                    <p className="text-sm font-semibold text-[#64748B]">No candidates found.</p>
                  </div>
                ) : filtered.map((app, idx) => {
                  const isSelected = selected?.id === app.id;
                  const tier = tierBadge(app.match_score);
                  const sBadge = statusBadge(app.status);
                  return (
                    <button
                      key={app.id}
                      onClick={() => setSelected(app)}
                      className="w-full text-left transition-all duration-150"
                      style={{
                        padding: '14px 16px',
                        borderLeft: isSelected ? '4px solid #3B82F6' : '4px solid transparent',
                        background: isSelected ? '#EFF6FF' : 'transparent',
                        borderBottom: '1px solid #F1F5F9',
                      }}
                    >
                      <div className="flex items-center gap-3">
                        {/* Rank */}
                        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-black"
                          style={{ background: isSelected ? '#3B82F6' : '#F1F5F9', color: isSelected ? '#fff' : '#64748B' }}>
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-[#0F172A] text-sm truncate">{app.candidate_name}</p>
                          <p className="text-xs text-[#64748B] truncate">{app.candidate_email}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-sm font-black text-[#0F172A]">{app.match_score}%</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                            style={{ background: tier.bg, color: tier.color }}>
                            {tier.label}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 ml-11">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                          style={{ background: sBadge.bg, color: sBadge.color }}>
                          {sBadge.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── RIGHT: Detail Pane ── */}
          <div className="flex-1 min-w-0">
            {!selected ? (
              <div className="ha-card h-full flex flex-col items-center justify-center text-center gap-4 py-20">
                <div className="w-20 h-20 bg-[#F1F5F9] rounded-full flex items-center justify-center">
                  <Users className="h-8 w-8 text-[#94A3B8]" />
                </div>
                <p className="font-bold text-[#64748B]">Select a candidate to view their profile</p>
              </div>
            ) : (
              <div className="space-y-5">

                {/* Header Card */}
                <div className="ha-card-lg"
                  style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)' }}>
                  <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
                    {/* Avatar */}
                    <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-black text-[#3B82F6] bg-white/10 shrink-0">
                      {selected.candidate_name.charAt(0).toUpperCase()}
                    </div>
                    {/* Info */}
                    <div className="flex-1 text-center md:text-left">
                      <h2 className="text-2xl font-black text-white">{selected.candidate_name}</h2>
                      <div className="flex flex-col md:flex-row gap-3 mt-2">
                        <span className="flex items-center gap-1.5 text-blue-300 text-sm font-medium">
                          <Mail className="h-3.5 w-3.5" /> {selected.candidate_email}
                        </span>
                        {selected.resume_data?.phone && (
                          <span className="flex items-center gap-1.5 text-blue-300 text-sm font-medium">
                            <Phone className="h-3.5 w-3.5" /> {selected.resume_data.phone}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 justify-center md:justify-start">
                        {(() => { const b = statusBadge(selected.status); return (
                          <span className="px-3 py-1 rounded-full text-xs font-bold uppercase"
                            style={{ background: b.color + '30', color: b.color }}>
                            {b.label}
                          </span>
                        )})()}
                        {(() => { const t = tierBadge(selected.match_score); return (
                          <span className="px-3 py-1 rounded-full text-xs font-bold uppercase"
                            style={{ background: t.color + '30', color: t.color }}>
                            {t.label}
                          </span>
                        )})()}
                      </div>
                    </div>
                    {/* Score Ring */}
                    <div className="shrink-0">
                      <ScoreRing score={selected.match_score} size={130} />
                    </div>
                  </div>
                </div>

                {/* Score Breakdown + Skills Row */}
                <div className="grid md:grid-cols-2 gap-5">
                  {/* Score breakdown */}
                  <div className="ha-card space-y-4">
                    <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Score Breakdown</p>
                    {selected.analysis ? (
                      <>
                        <SubScoreBar label="Technical Depth"    score={selected.analysis.score_card.technical_score}    color="#3B82F6" />
                        <SubScoreBar label="Experience Match"   score={selected.analysis.score_card.experience_score}   color="#10B981" />
                        <SubScoreBar label="Cultural Alignment" score={selected.analysis.score_card.cultural_fit_score} color="#8B5CF6" />
                        {selected.analysis.score_card.justification && (
                          <p className="text-xs text-[#64748B] bg-[#F8FAFC] rounded-xl p-3 leading-relaxed">
                            {selected.analysis.score_card.justification}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <SubScoreBar label="Technical Depth"    score={selected.match_score}                            color="#3B82F6" />
                        <SubScoreBar label="Experience Match"   score={Math.max(selected.match_score - 10, 0)}          color="#10B981" />
                        <SubScoreBar label="Cultural Alignment" score={Math.max(selected.match_score - 20, 0)}          color="#8B5CF6" />
                      </>
                    )}
                  </div>

                  {/* Skills & Gaps */}
                  <div className="ha-card space-y-4">
                    <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Skills Profile</p>
                    {selected.resume_data?.skills && selected.resume_data.skills.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selected.resume_data.skills.slice(0, 12).map((skill, i) => (
                          <span key={i} className="px-3 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#3B82F6]">
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-[#94A3B8]">Skills data not available.</p>
                    )}

                    {selected.analysis?.score_card?.gaps && selected.analysis.score_card.gaps.length > 0 && (
                      <div className="border-t pt-4">
                        <p className="text-xs font-bold text-[#F59E0B] uppercase tracking-widest mb-2 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" /> Skill Gaps
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {selected.analysis.score_card.gaps.map((g, i) => (
                            <span key={i} className="px-3 py-1 rounded-full text-xs font-bold uppercase"
                              style={{
                                background: g.severity === 'High' ? '#FFF1F2' : '#FFFBEB',
                                color: g.severity === 'High' ? '#F43F5E' : '#F59E0B',
                              }}>
                              {g.skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Summary */}
                {selected.resume_data?.summary && (
                  <div className="ha-card">
                    <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest mb-3">Candidate Summary</p>
                    <p className="text-sm text-[#475569] leading-relaxed">{selected.resume_data.summary}</p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4">
                  <button
                    className="ha-btn-danger flex items-center justify-center gap-2 font-bold"
                    style={{ height: '52px', fontSize: '15px' }}
                    disabled={actionLoading || selected.status === 'rejected'}
                    onClick={() => handleStatusChange('rejected')}
                  >
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                    {selected.status === 'rejected' ? 'Rejected' : 'Reject'}
                  </button>
                  <button
                    className="ha-btn-success flex items-center justify-center gap-2 font-bold"
                    style={{ height: '52px', fontSize: '15px' }}
                    disabled={actionLoading || selected.status === 'interview_scheduled'}
                    onClick={() => handleStatusChange('interview_scheduled')}
                  >
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
                    {selected.status === 'interview_scheduled' ? 'Scheduled ✓' : 'Schedule Interview'}
                  </button>
                </div>

                {/* Under review button */}
                {selected.status === 'applied' && (
                  <button
                    className="w-full flex items-center justify-center gap-2 font-bold text-[#3B82F6] border-2 border-[#3B82F6] rounded-xl hover:bg-[#EFF6FF] transition-colors"
                    style={{ height: '48px', fontSize: '14px' }}
                    disabled={actionLoading}
                    onClick={() => handleStatusChange('under_review')}
                  >
                    <Star className="h-4 w-4" /> Move to Under Review
                  </button>
                )}

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
