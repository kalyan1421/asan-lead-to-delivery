'use client';

import { createContext, useContext } from 'react';
import type { UserRole } from './roles';

export interface Me {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

const MeContext = createContext<Me | null>(null);

export const MeProvider = MeContext.Provider;

/** The signed-in team member, as resolved by (app)/layout.tsx. */
export function useMe(): Me | null {
  return useContext(MeContext);
}
