'use client';

import { Send, Eye, Calendar, X, CheckCircle } from 'lucide-react';

interface StatusBarProps {
  currentStatus: string;
}

const NORMAL_STAGES = [
  { key: 'applied',              label: 'APPLIED',       icon: Send },
  { key: 'under_review',         label: 'UNDER REVIEW',  icon: Eye },
  { key: 'interview_scheduled',  label: 'INTERVIEW',     icon: Calendar },
];

const REJECTED_STAGES = [
  { key: 'applied',      label: 'APPLIED',       icon: Send },
  { key: 'under_review', label: 'UNDER REVIEW',  icon: Eye },
  { key: 'rejected',     label: 'REJECTED',      icon: X },
];

export function StatusBar({ currentStatus }: StatusBarProps) {
  const isRejected = currentStatus === 'rejected';
  const stages = isRejected ? REJECTED_STAGES : NORMAL_STAGES;

  // map key → index
  const activeIndex = Math.max(stages.findIndex(s => s.key === currentStatus), 0);
  const progressPct = stages.length > 1
    ? (activeIndex / (stages.length - 1)) * 100
    : 0;

  return (
    <div className="relative py-4 px-2">
      {/* Background track */}
      <div className="absolute left-[10%] right-[10%] top-[38px] h-1 bg-[#E2E8F0] rounded-full" />

      {/* Active fill */}
      <div
        className="absolute top-[38px] h-1 rounded-full transition-all duration-700"
        style={{
          left: '10%',
          width: `${progressPct * 0.8}%`,
          background: isRejected
            ? 'linear-gradient(90deg, #3B82F6, #F43F5E)'
            : 'linear-gradient(90deg, #3B82F6, #10B981)',
        }}
      />

      {/* Stage nodes */}
      <div className="relative flex justify-between">
        {stages.map((stage, idx) => {
          const isCompleted = idx < activeIndex;
          const isActive    = idx === activeIndex;
          const isPending   = idx > activeIndex;
          const Icon = stage.icon;

          let circleBg = '#E2E8F0';
          let iconColor = '#94A3B8';
          let labelColor = '#94A3B8';

          if (isCompleted) {
            circleBg = '#3B82F6';
            iconColor = '#FFFFFF';
            labelColor = '#0F172A';
          } else if (isActive) {
            circleBg = isRejected ? '#F43F5E' : '#3B82F6';
            iconColor = '#FFFFFF';
            labelColor = isRejected ? '#F43F5E' : '#3B82F6';
          }

          return (
            <div key={stage.key} className="flex flex-col items-center gap-3 bg-transparent z-10">
              {/* Circle */}
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center border-[3px] transition-all duration-300 ${isActive ? 'status-active scale-110' : ''}`}
                style={{
                  backgroundColor: circleBg,
                  borderColor: circleBg === '#E2E8F0' ? '#E2E8F0' : circleBg,
                  boxShadow: isActive ? `0 0 0 4px ${isRejected ? 'rgba(244,63,94,0.2)' : 'rgba(59,130,246,0.2)'}` : 'none',
                }}
              >
                {isCompleted
                  ? <CheckCircle className="w-5 h-5 text-white" />
                  : <Icon className="w-4 h-4" style={{ color: iconColor }} />
                }
              </div>

              {/* Label */}
              <span
                className="text-[11px] font-bold tracking-widest uppercase"
                style={{ color: labelColor }}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
