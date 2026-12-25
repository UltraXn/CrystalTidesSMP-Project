import type { TFunction } from 'i18next';
import type { Role } from '../aboutRolesData';

interface AboutRolesBranchListProps {
  roles: Role[];
  activeRoleId: string;
  onSelectRole: (roleId: string) => void;
  t: TFunction;
}

export const AboutRolesBranchList: React.FC<Readonly<AboutRolesBranchListProps>> = ({
  roles,
  activeRoleId,
  onSelectRole,
  t,
}) => {
  return (
    <div
      role="tablist"
      aria-label={t('about.roles.branches_list', 'Ramas de progresión')}
      className="grid grid-cols-5 gap-2 lg:sticky lg:top-28 lg:flex lg:flex-col"
    >
      {roles.map((role) => {
        const isActive = role.id === activeRoleId;
        return (
          <button
            type="button"
            key={role.id}
            id={`role-tab-${role.id}`}
            role="tab"
            aria-selected={isActive}
            aria-controls={`role-panel-${role.id}`}
            onClick={() => onSelectRole(role.id)}
            className={`focus-visible:outline-(--accent) flex min-h-14 cursor-pointer items-center gap-4 rounded-xl px-2 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 max-lg:flex-col max-lg:justify-center max-lg:gap-2 max-lg:text-center lg:min-h-20 lg:px-5 lg:py-4 ${
              isActive ? 'bg-(--accent)/18' : 'hover:bg-white/5'
            }`}
          >
            <img
              src={role.iconUrl}
              alt=""
              aria-hidden="true"
              width={28}
              height={28}
              className="size-7 shrink-0 object-contain"
            />
            <span className="min-w-0 max-sm:sr-only">
              <span
                className={`block text-[13px]/snug font-semibold lg:text-[15px]/snug ${isActive ? 'text-(--accent)' : 'text-white'}`}
              >
                {t(`about.roles.branch.${role.id}.title`, role.title)}
              </span>
              <span className="mt-1 block text-[13px]/snug text-gray-300 max-lg:hidden">
                {t(`about.roles.branch.${role.id}.subtitle`, role.subtitle)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
};
