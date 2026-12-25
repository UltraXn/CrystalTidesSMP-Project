import { useQuery } from '@tanstack/react-query';
import { adminAccessResponseSchema, type Permission } from '@crystaltides/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { ADMIN_ACCESS_KEY, ADMIN_QUERY_META } from '../services/queryClient';
import { isStaff } from '../utils/roleUtils';

/**
 * What the server lets this person do in the panel. It is never reused: leaving forgets it
 * and entering asks again.
 */
export const useAdminAccess = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const userId = useAuth()?.user?.id;
  return useQuery({
    queryKey: [ADMIN_ACCESS_KEY, userId],
    queryFn: async ({ signal }) => {
      const { data } = await apiRequest('/admin/access', adminAccessResponseSchema, {
        auth: 'admin',
        signal,
      });
      return data;
    },
    enabled: enabled && Boolean(userId),
    meta: ADMIN_QUERY_META,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
};

/**
 * For the public pages that show more to the staff. Players never send the question, and
 * the staff sees its controls after verifying the second factor in the panel.
 */
export const useStaffPermission = (permission: Permission): boolean => {
  const { data } = useAdminAccess({ enabled: isStaff(useAuth()?.profile) });
  return data?.permissions.includes(permission) ?? false;
};
