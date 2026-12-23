import { createContext, useContext } from 'react';
import type { AdminAccess, Permission } from '@crystaltides/shared';

/** The access the gate obtained. Without one nothing is allowed. */
export const AdminAccessContext = createContext<AdminAccess | null>(null);

/** For what only exists inside the gate. */
export function useGrantedAccess(): AdminAccess {
  const access = useContext(AdminAccessContext);
  if (!access) throw new Error('This must be rendered inside AdminAccessGate');
  return access;
}

export const useAdminPermission = (permission: Permission): boolean =>
  useContext(AdminAccessContext)?.permissions.includes(permission) ?? false;
