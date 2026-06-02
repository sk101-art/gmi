'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Briefcase, UserCircle, ShieldCheck } from 'lucide-react';

const ROLES = [
  {
    href:        '/login/applicant',
    label:       'Applicant',
    description: 'Submit resumes & track your applications',
    Icon:        UserCircle,
    accent:      '#3B82F6',       // blue
    iconBg:      '#EFF6FF',
    badge:       'For Job Seekers',
  },
  {
    href:        '/login/recruiter',
    label:       'Recruiter',
    description: 'Manage roles & review the talent pipeline',
    Icon:        ShieldCheck,
    accent:      '#10B981',       // emerald
    iconBg:      '#F0FDF4',
    badge:       'For Hiring Teams',
  },
];

export default function LoginRootPage() {
  const router = useRouter();

  useEffect(() => {
    const role = localStorage.getItem('user_role');
    if (role === 'applicant') router.push('/applicant');
    else if (role === 'recruiter') router.push('/recruiter');
  }, [router]);

  return (
    /* ── Full-page background ── */
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-16"
      style={{
        background: 'linear-gradient(160deg, #F0F4FF 0%, #F8FAFC 50%, #F0FDF4 100%)',
      }}
    >
      {/* ── Logo ── */}
      <div className="flex items-center gap-2.5 mb-14">
        <div className="bg-[#3B82F6] p-2 rounded-xl shadow-lg shadow-blue-200">
          <Briefcase className="h-6 w-6 text-white" />
        </div>
        <span className="text-2xl font-black text-[#0F172A] tracking-tight">
          Hire<span className="text-[#3B82F6]">Ability</span>
        </span>
      </div>

      {/* ── Heading ── */}
      <div className="text-center mb-12 max-w-[460px]">
        <h1 className="text-[38px] font-black text-[#0F172A] leading-tight">
          Welcome back
        </h1>
        <p className="text-[#64748B] mt-3 text-base leading-relaxed">
          AI-powered recruitment intelligence.
          <br />Choose your role to continue.
        </p>
      </div>

      {/* ── Role cards — identical shell, accent-differentiated ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-[500px]">
        {ROLES.map(({ href, label, description, Icon, accent, iconBg, badge }) => (
          <Link key={href} href={href}>
            <div
              className="group bg-white rounded-[20px] p-8 flex flex-col items-center gap-4 cursor-pointer border-2 border-[#E2E8F0] transition-all duration-200 hover:-translate-y-1"
              style={{
                boxShadow: '0 2px 16px rgba(0,0,0,0.07)',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLDivElement).style.borderColor = accent;
                (e.currentTarget as HTMLDivElement).style.boxShadow = `0 8px 32px ${accent}28`;
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.borderColor = '#E2E8F0';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 16px rgba(0,0,0,0.07)';
              }}
            >
              {/* Badge — inline, centered, top of card */}
              <span
                className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full"
                style={{ background: iconBg, color: accent }}
              >
                {badge}
              </span>

              {/* Icon */}
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center transition-colors duration-200"
                style={{ background: iconBg }}
              >
                <Icon className="h-8 w-8" style={{ color: accent }} />
              </div>

              {/* Text */}
              <div className="text-center">
                <p className="text-lg font-black text-[#0F172A]">{label}</p>
                <p className="text-sm text-[#64748B] mt-1 leading-snug">{description}</p>
              </div>

              {/* CTA */}
              <span
                className="text-sm font-bold transition-all duration-200 group-hover:translate-x-0.5"
                style={{ color: accent }}
              >
                Sign in →
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* ── Footer note ── */}
      <p className="mt-10 text-xs text-[#94A3B8] font-medium">
        Powered by AI · Secured with JWT
      </p>
    </div>
  );
}
