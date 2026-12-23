import { useTranslation } from 'react-i18next';
import { getRoleInfo } from './userRoles';

export function UserRoleBadge({ role }: Readonly<{ role: string }>) {
  const { t } = useTranslation();
  const { labelKey, img } = getRoleInfo(role);

  return (
    <img
      src={img}
      alt={role}
      title={t(labelKey)}
      style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }}
    />
  );
}
