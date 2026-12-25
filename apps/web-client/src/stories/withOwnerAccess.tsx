import type { ComponentType } from 'react';
import { PERMISSIONS } from '@crystaltides/shared';
import { AdminAccessContext } from '../components/Admin/adminAccessContext';

/** Shows a section of the panel as an owner sees it, with every action. */
export const withOwnerAccess = (Story: ComponentType) => (
  <AdminAccessContext
    value={{
      role: 'owner',
      permissions: [...PERMISSIONS],
      mfaVerified: true,
      expiresAt: '2026-12-31T00:00:00Z',
    }}
  >
    <Story />
  </AdminAccessContext>
);
