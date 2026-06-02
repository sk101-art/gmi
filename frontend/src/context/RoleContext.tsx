'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';

type Role = 'recruiter' | 'applicant';

interface RoleContextType {
  role: Role;
  setRole: (role: Role) => void;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>('applicant');
  const router = useRouter();
  const pathname = usePathname();

  // Redirect on role change if we are in a role-specific path
  const handleSetRole = (newRole: Role) => {
    setRole(newRole);
    if (pathname.startsWith('/recruiter') || pathname.startsWith('/applicant')) {
      router.push(`/${newRole}`);
    }
  };

  return (
    <RoleContext.Provider value={{ role, setRole: handleSetRole }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}
