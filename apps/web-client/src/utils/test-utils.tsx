/* eslint-disable react-refresh/only-export-components */
import React, { ReactNode } from 'react';
import { render, renderHook, RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, type MemoryRouterProps } from 'react-router';
import { vi } from 'vitest';
import type { Permission } from '@crystaltides/shared';
import { AdminAccessContext } from '../components/Admin/adminAccessContext';
import { AuthContext, AuthContextType } from '../context/AuthContext';
import { SidebarProvider } from '../context/SidebarContext';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

export const defaultMockAuth: AuthContextType = {
  user: null,
  profile: null,
  refreshProfile: vi.fn(),
  loading: false,
  login: vi.fn(),
  loginWithProvider: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  updateUser: vi.fn(),
};

interface ExtendedRenderOptions extends Omit<RenderOptions, 'queries'> {
  auth?: Partial<AuthContextType>;
  /** Renders inside an open panel with these permissions. Without it, nothing is allowed. */
  permissions?: readonly Permission[];
  initialEntries?: MemoryRouterProps['initialEntries'];
}

function MockAccessProvider({
  permissions,
  children,
}: Readonly<{ permissions?: readonly Permission[]; children: ReactNode }>) {
  const access = React.useMemo(
    () =>
      permissions
        ? {
            role: 'owner' as const,
            permissions: [...permissions],
            mfaVerified: true as const,
            expiresAt: '2100-01-01T00:00:00Z',
          }
        : null,
    [permissions],
  );
  return <AdminAccessContext value={access}>{children}</AdminAccessContext>;
}

function MockAuthProvider({
  auth,
  children,
}: Readonly<{ auth?: Partial<AuthContextType>; children: ReactNode }>) {
  const authValue = React.useMemo<AuthContextType>(
    () => ({
      ...defaultMockAuth,
      ...auth,
    }),
    [auth],
  );
  return <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>;
}

export function renderWithProviders(ui: React.ReactElement, options?: ExtendedRenderOptions) {
  const testQueryClient = createTestQueryClient();
  const initialEntries = options?.initialEntries;
  const renderOptions = options ? { ...options } : undefined;
  if (renderOptions) {
    delete renderOptions.auth;
    delete renderOptions.permissions;
    delete renderOptions.initialEntries;
  }

  return render(
    <QueryClientProvider client={testQueryClient}>
      <MockAuthProvider auth={options?.auth}>
        <SidebarProvider>
          <MockAccessProvider permissions={options?.permissions}>
            <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
          </MockAccessProvider>
        </SidebarProvider>
      </MockAuthProvider>
    </QueryClientProvider>,
    renderOptions,
  );
}

export function renderHookWithProviders<Result, Props>(
  renderCallback: (props: Props) => Result,
  options?: {
    auth?: Partial<AuthContextType>;
    initialEntries?: MemoryRouterProps['initialEntries'];
  },
) {
  const testQueryClient = createTestQueryClient();

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={testQueryClient}>
      <MockAuthProvider auth={options?.auth}>
        <SidebarProvider>
          <MemoryRouter initialEntries={options?.initialEntries}>{children}</MemoryRouter>
        </SidebarProvider>
      </MockAuthProvider>
    </QueryClientProvider>
  );
  return renderHook(renderCallback, { wrapper });
}
