import type { UserRole } from '@crystaltides/shared';

interface RoleInfo {
  labelKey: string;
  img: string;
}

/** Every role of the platform, from the highest one. A role missing here does not compile. */
export const ROLE_INFO: Readonly<Record<UserRole, RoleInfo>> = {
  owner: { labelKey: 'account.roles.owner', img: '/ranks/admin.png' },
  neroferno: { labelKey: 'account.roles.neroferno', img: '/ranks/rank-neroferno.png' },
  killuwu: { labelKey: 'account.roles.killuwu', img: '/ranks/rank-killu.png' },
  developer: { labelKey: 'account.roles.developer', img: '/ranks/developer.png' },
  admin: { labelKey: 'account.roles.admin', img: '/ranks/admin.png' },
  moderator: { labelKey: 'account.roles.moderator', img: '/ranks/moderator.png' },
  mod: { labelKey: 'account.roles.mod', img: '/ranks/moderator.png' },
  helper: { labelKey: 'account.roles.helper', img: '/ranks/helper.png' },
  staff: { labelKey: 'account.roles.staff', img: '/ranks/staff.png' },
  founder: { labelKey: 'account.roles.founder', img: '/ranks/rank-fundador.png' },
  donor: { labelKey: 'account.roles.donor', img: '/ranks/rank-donador.png' },
  user: { labelKey: 'account.roles.user', img: '/ranks/user.png' },
};

const ROLES = new Map<string, RoleInfo>(Object.entries(ROLE_INFO));

/** Unknown roles look like an ordinary account, which is how the server treats them. */
export const getRoleInfo = (role: string): RoleInfo => ROLES.get(role) ?? ROLE_INFO.user;
