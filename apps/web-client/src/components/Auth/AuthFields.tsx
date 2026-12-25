import { useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Provider } from '@supabase/supabase-js';
import { ACTION_OUTLINE, EYEBROW, FIELD, NOTICE } from '../Layout/pageStyles';

export function AuthAlert({ id, children }: Readonly<{ id?: string; children: ReactNode }>) {
  return (
    <div
      id={id}
      role="alert"
      className={`${NOTICE} mb-8 flex items-center gap-3 border-red-400/70 text-[15px] font-medium text-red-200`}
    >
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

interface AuthFieldProps extends ComponentPropsWithRef<'input'> {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  /** Control placed inside the field, at its right edge. */
  trailing?: ReactNode;
}

export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  trailing,
  className = '',
  ...input
}: Readonly<AuthFieldProps>) {
  return (
    <div>
      <label htmlFor={id} className={`${EYEBROW} text-(--accent) mb-2.5 flex items-center gap-2`}>
        <Icon className="size-4" aria-hidden="true" /> {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${FIELD} ${className}`}
          {...input}
        />
        {trailing}
      </div>
      {error && (
        <span
          id={`${id}-error`}
          role="alert"
          className="flex items-center gap-1.5 pt-2 text-sm font-medium text-red-300"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
}

export function PasswordField(props: Readonly<Omit<AuthFieldProps, 'icon' | 'type' | 'trailing'>>) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <AuthField
      placeholder="••••••••"
      required
      {...props}
      icon={Lock}
      type={visible ? 'text' : 'password'}
      className="pr-13"
      trailing={
        <button
          type="button"
          aria-label={
            visible
              ? t('auth.hide_key', 'Ocultar contraseña')
              : t('auth.show_key', 'Mostrar contraseña')
          }
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="focus-visible:outline-(--accent) absolute right-1 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-colors hover:text-white focus-visible:outline-2"
        >
          <Icon className="size-4.5" aria-hidden="true" />
        </button>
      }
    />
  );
}

function DiscordIcon() {
  return (
    <svg className="size-4.5 fill-[#7984f7]" viewBox="0 0 640 512" aria-hidden="true">
      <path d="M524.531,69.836a1.5,1.5,0,0,0-.764-.7A485.065,485.065,0,0,0,404.081,32.03a1.816,1.816,0,0,0-1.923.91,337.461,337.461,0,0,0-14.9,30.6,447.848,447.848,0,0,0-134.426,0,309.541,309.541,0,0,0-15.135-30.6,1.89,1.89,0,0,0-1.924-.91A483.689,483.689,0,0,0,116.085,69.137a1.712,1.712,0,0,0-.788.676C39.068,183.651,18.186,294.69,28.43,404.354a2.016,2.016,0,0,0,.765,1.375A487.666,487.666,0,0,0,176.02,479.918a1.9,1.9,0,0,0,2.063-.676A348.2,348.2,0,0,0,208.12,430.4a1.86,1.86,0,0,0-1.019-2.588,321.173,321.173,0,0,1-45.868-21.853,1.885,1.885,0,0,1-.185-3.126c3.082-2.309,6.166-4.711,9.109-7.137a1.819,1.819,0,0,1,1.9-.256c96.229,43.917,200.41,43.917,295.5,0a1.812,1.812,0,0,1,1.924.233c2.944,2.426,6.027,4.851,9.132,7.16a1.884,1.884,0,0,1-.162,3.126,301.407,301.407,0,0,1-45.89,21.83,1.875,1.875,0,0,0-1,2.611,391.055,391.055,0,0,0,30.014,48.815,1.864,1.864,0,0,0,2.063.7A486.048,486.048,0,0,0,610.7,405.729a1.882,1.882,0,0,0,.765-1.352C623.729,277.594,590.8,167.234,524.531,69.836ZM222.491,337.58c-28.972,0-52.844-26.587-52.844-59.239S193.056,219.1,222.491,219.1c29.665,0,53.306,26.82,52.843,59.239C275.334,310.993,251.924,337.58,222.491,337.58Zm195.38,0c-28.971,0-52.843-26.587-52.843-59.239S388.437,219.1,417.871,219.1c29.667,0,53.307,26.82,52.844,59.239C470.715,310.993,447.538,337.58,417.871,337.58Z" />
    </svg>
  );
}

function TwitchIcon() {
  return (
    <svg className="size-4.5 fill-[#a970ff]" viewBox="0 0 512 512" aria-hidden="true">
      <path d="M80 32l-32 32v304h96v96h96l64-64h64l112-112V32H80zm56 256V80h320v192l-56 56h-88l-48 48v-48h-72v-40h-56zM280 144h48v112h-48V144zm80 0h48v112h-48V144z" />
    </svg>
  );
}

interface SocialSignInProps {
  label: string;
  disabled: boolean;
  onSelect: (provider: Provider) => void;
}

export function SocialSignIn({ label, disabled, onSelect }: Readonly<SocialSignInProps>) {
  return (
    <>
      <div className="my-7 flex items-center gap-4">
        <div className="h-px flex-1 bg-white/10" />
        <span className={`${EYEBROW} text-gray-300`}>{label}</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>
      <div className="mb-8 grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onSelect('discord')}
          disabled={disabled}
          className={ACTION_OUTLINE}
        >
          <DiscordIcon />
          Discord
        </button>
        <button
          type="button"
          onClick={() => onSelect('twitch')}
          disabled={disabled}
          className={ACTION_OUTLINE}
        >
          <TwitchIcon />
          Twitch
        </button>
      </div>
    </>
  );
}
