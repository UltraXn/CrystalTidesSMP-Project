import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Send, CheckCircle, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { suggestionFormSchema, type CreateSuggestionFormValues } from '@crystaltides/shared';
import NicknameAvatar from './NicknameAvatar';
import { useAuth } from '../../context/AuthContext';
import { ApiError, getApiErrorMessage } from '../../services/apiError';
import { requestJson } from '../../services/apiClient';
import { ACTION_PRIMARY } from '../Layout/pageStyles';
import { SELECT_OPTION_CLASS } from './constants';
import type { FormStatus } from './types';

interface SuggestionFormProps {
  onSuggestionCreated: () => void;
}

/** The rules are shared with the API, in English: here only which one failed matters. */
const FIELD_ERROR_KEYS: Readonly<Record<string, string>> = {
  too_small: 'suggestions.form.errors.too_short',
  too_big: 'suggestions.form.errors.too_long',
  custom: 'suggestions.form.errors.offensive',
};

const fieldErrorKey = (type: string) => FIELD_ERROR_KEYS[type] ?? 'suggestions.form.errors.invalid';

function SuggestionSuccessCard({
  onReset,
  receivedText,
  successMsgText,
  sendAnotherText,
}: Readonly<{
  onReset: () => void;
  receivedText: string;
  successMsgText: string;
  sendAnotherText: string;
}>) {
  return (
    <div className="py-10 text-center">
      <CheckCircle
        size={60}
        aria-hidden="true"
        className="mx-auto mb-6 animate-bounce text-emerald-400"
      />
      <h4 className="mb-3 text-balance text-3xl font-extrabold tracking-tight text-white">
        {receivedText}
      </h4>
      <p className="mx-auto mb-8 max-w-md text-pretty font-medium leading-relaxed text-slate-300">
        {successMsgText}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="hover:bg-(--accent) focus-visible:outline-offset-3 focus-visible:outline-(--accent) inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-white px-7 py-3.5 text-[15px] font-semibold text-black transition-colors focus-visible:outline-2 active:scale-[0.96]"
      >
        {sendAnotherText}
      </button>
    </div>
  );
}

export default function SuggestionForm({ onSuggestionCreated }: Readonly<SuggestionFormProps>) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [formStatus, setFormStatus] = useState<FormStatus>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateSuggestionFormValues>({
    resolver: zodResolver(suggestionFormSchema),
    defaultValues: {
      nickname: '',
      type: 'General',
      message: '',
    },
  });

  const watchNickname = useWatch({ control, name: 'nickname', defaultValue: '' });

  const handleResetForm = () => {
    setFormStatus('idle');
    setValidationError(null);
  };

  const onSubmit = async (data: CreateSuggestionFormValues) => {
    setFormStatus('sending');
    setValidationError(null);

    try {
      await requestJson('/suggestions', {
        method: 'POST',
        auth: 'session',
        body: JSON.stringify(data),
      });
      setFormStatus('success');
      reset();
      onSuggestionCreated();
    } catch (error) {
      setFormStatus('error');
      // A 400 carries the reason the moderation gave.
      const refused = error instanceof ApiError && error.status === 400;
      setValidationError(refused ? error.message : getApiErrorMessage(t, error));
    }
  };

  return (
    <div className="min-w-0">
      <div className="mb-6 flex items-center gap-3">
        <h3 className="text-balance text-2xl font-extrabold tracking-tight text-white sm:text-[34px]/tight">
          {t('suggestions.form_title')}
        </h3>
      </div>

      <div>
        {formStatus === 'success' ? (
          <SuggestionSuccessCard
            onReset={handleResetForm}
            receivedText={t('suggestions.form.received')}
            successMsgText={t('suggestions.form.success_msg')}
            sendAnotherText={t('suggestions.form.send_another')}
          />
        ) : (
          <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="focus-within:border-(--accent) focus-within:ring-(--accent)/30 bg-(--surface-medium) flex items-center gap-4 rounded-xl border border-white/15 px-4 py-3 transition-colors focus-within:ring-2 hover:border-white/30">
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white/5">
                  <NicknameAvatar nickname={watchNickname} />
                </div>
                <div className="flex min-w-0 grow flex-col">
                  <label
                    htmlFor="suggestion-nickname"
                    className="text-xs font-bold uppercase tracking-wider text-slate-300"
                  >
                    {t('suggestions.form.nick')}
                  </label>
                  <input
                    id="suggestion-nickname"
                    type="text"
                    autoComplete="username"
                    aria-invalid={Boolean(errors.nickname)}
                    aria-describedby={errors.nickname ? 'suggestion-nickname-error' : undefined}
                    className="mt-0.5 w-full bg-transparent text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none"
                    placeholder={t('suggestions.form.nick_placeholder')}
                    {...register('nickname')}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="suggestion-type"
                  className="mb-1 ml-4 text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  {t('suggestions.form.type')}
                </label>
                <select
                  id="suggestion-type"
                  className="focus:border-(--accent) bg-(--surface-medium) focus-visible:outline-(--accent) min-h-12 grow cursor-pointer appearance-none rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white transition-colors hover:border-white/30 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
                  {...register('type')}
                >
                  <option value="General" className={SELECT_OPTION_CLASS}>
                    {t('suggestions.form.options.general')}
                  </option>
                  <option value="Bug" className={SELECT_OPTION_CLASS}>
                    {t('suggestions.form.options.bug')}
                  </option>
                  <option value="Mod" className={SELECT_OPTION_CLASS}>
                    {t('suggestions.form.options.mod')}
                  </option>
                  <option value="Complaint" className={SELECT_OPTION_CLASS}>
                    {t('suggestions.form.options.complaint')}
                  </option>
                  <option value="Poll" className={SELECT_OPTION_CLASS}>
                    {t('suggestions.form.options.poll')}
                  </option>
                </select>
              </div>
            </div>

            {errors.nickname && (
              <p
                id="suggestion-nickname-error"
                role="alert"
                className="-mt-3 ml-4 text-xs font-bold text-red-400"
              >
                {t(fieldErrorKey(errors.nickname.type))}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <label
                htmlFor="suggestion-message"
                className="ml-4 text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                {t('suggestions.form.msg')}
              </label>
              <textarea
                id="suggestion-message"
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'suggestion-message-error' : undefined}
                className="focus:border-(--accent) min-h-37.5 bg-(--surface-medium) focus-visible:outline-(--accent) resize-y rounded-xl border border-white/15 px-4 py-3.5 text-sm/relaxed font-medium text-white transition-colors placeholder:text-slate-400 hover:border-white/30 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
                placeholder={t('suggestions.form.msg_placeholder')}
                {...register('message')}
              />
              {errors.message && (
                <p
                  id="suggestion-message-error"
                  role="alert"
                  className="ml-4 text-xs font-bold text-red-400"
                >
                  {t(fieldErrorKey(errors.message.type))}
                </p>
              )}
            </div>

            {user ? (
              <button
                type="submit"
                className="bg-(--accent) min-h-13 focus-visible:outline-offset-3 focus-visible:outline-(--accent) mt-2 cursor-pointer rounded-xl px-7 text-[15px] font-semibold text-black transition-[filter,transform] hover:brightness-110 focus-visible:outline-2 active:scale-[0.96] disabled:opacity-50 sm:self-start"
                disabled={isSubmitting || formStatus === 'sending'}
              >
                {isSubmitting || formStatus === 'sending' ? (
                  <span className="flex items-center justify-center gap-3">
                    <Loader2 className="animate-spin" aria-hidden="true" />{' '}
                    {t('suggestions.form.validating', 'Validando propuesta por IA...')}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-3">
                    <Send size={16} aria-hidden="true" /> {t('suggestions.form.submit')}
                  </span>
                )}
              </button>
            ) : (
              <Link to="/login" className={`${ACTION_PRIMARY} mt-2 sm:self-start`}>
                {t('suggestions.form.login_required')}
              </Link>
            )}

            {formStatus === 'error' && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-red-300"
              >
                {validationError ?? t('suggestions.form.error_msg')}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
