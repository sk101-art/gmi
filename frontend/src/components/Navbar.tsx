'use client';

import Link from 'next/link';
import { Briefcase } from 'lucide-react';

/**
 * Minimal Navbar — no role switcher, no dropdown.
 * Auth/logout is handled inside each dashboard page.
 */
export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur shadow-sm">
      <div className="max-w-[1280px] mx-auto flex h-16 items-center justify-between px-6">
        {/* Logo → goes to /login (role selector) */}
        <Link href="/login" className="flex items-center gap-2.5 font-black text-xl tracking-tight text-[#0F172A]">
          <div className="bg-[#3B82F6] p-1.5 rounded-lg">
            <Briefcase className="h-5 w-5 text-white" />
          </div>
          Hire<span className="text-[#3B82F6]">Ability</span>
        </Link>
      </div>
    </nav>
  );
}
