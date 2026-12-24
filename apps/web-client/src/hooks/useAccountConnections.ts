import { useState, useRef, useEffect } from 'react';
import type { User, UserIdentity } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseClient';
import type { ToastType } from '../components/UI/Toast';
import {
  useGenerateLinkCode,
  useVerifyLinkCode,
  useUnlinkAccount,
  useLinkStatus,
} from './useAccountData';

export function useAccountConnections(user: User | null) {
  const mcUUID = user?.user_metadata?.minecraft_uuid;
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const { data: linkStatus } = useLinkStatus(user?.id, !!linkCode && !mcUUID);

  const { mutate: generateCode, isPending: linkLoading } = useGenerateLinkCode();
  const { mutate: verifyCode, isPending: isVerifyingMutation } = useVerifyLinkCode();
  const { mutate: unlinkAccount, isPending: isUnlinking } = useUnlinkAccount();

  const [isUnlinkModalOpen, setIsUnlinkModalOpen] = useState(false);
  const identityToUnlinkRef = useRef<UserIdentity | null>(null);
  const unlinkTargetRef = useRef<'provider' | 'minecraft' | 'discord' | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [discordManualCode, setDiscordManualCode] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const [toast, setToast] = useState<{ visible: boolean; message: string; type: ToastType }>({
    visible: false,
    message: '',
    type: 'info',
  });

  const showToast = (message: string, type: ToastType = 'info') => {
    setToast({ visible: true, message, type });
  };

  const refreshAndShowSuccess = async () => {
    try {
      await supabase.auth.refreshSession();
    } catch (err) {
      console.warn('Session refresh failed after link:', err);
    }
    setShowSuccessModal(true);
  };

  const handleLinkMicrosoft = () => {
    void refreshAndShowSuccess();
  };

  // Sync session on link success
  useEffect(() => {
    if (linkStatus?.linked) {
      supabase.auth
        .refreshSession()
        .catch((err) => console.warn('Session refresh failed:', err))
        .finally(() => setShowSuccessModal(true));
    }
  }, [linkStatus?.linked]);

  const handleGenerateCode = () => {
    if (!user) return;
    generateCode(user.id, {
      onSuccess: (code) => setLinkCode(code),
      onError: (err: Error) => showToast(err.message || 'Error al generar código', 'error'),
    });
  };

  const handleVerifyManualCode = () => {
    if (!user || !manualCode.trim()) return;
    verifyCode(
      { userId: user.id, code: manualCode.trim().toUpperCase() },
      {
        onSuccess: () => {
          void refreshAndShowSuccess();
        },
        onError: (err: Error) => showToast(err.message, 'error'),
      },
    );
  };

  const handleVerifyDiscordCode = () => {
    if (!user || !discordManualCode.trim()) return;
    verifyCode(
      { userId: user.id, code: discordManualCode.trim().toUpperCase() },
      {
        onSuccess: () => {
          void refreshAndShowSuccess();
        },
        onError: (err: Error) => showToast(err.message, 'error'),
      },
    );
  };

  const handleUnlinkProvider = (identity: UserIdentity) => {
    identityToUnlinkRef.current = identity;
    unlinkTargetRef.current = 'provider';
    setIsUnlinkModalOpen(true);
  };

  const handleUnlinkMinecraft = () => {
    unlinkTargetRef.current = 'minecraft';
    setIsUnlinkModalOpen(true);
  };

  const handleUnlinkDiscord = () => {
    unlinkTargetRef.current = 'discord';
    setIsUnlinkModalOpen(true);
  };

  const confirmUnlink = () => {
    const target = unlinkTargetRef.current;
    if (!target) return;
    unlinkAccount(
      { target, identity: identityToUnlinkRef.current || undefined },
      {
        onSuccess: () => {
          showToast('Cambios guardados correctamente', 'success');
          setIsUnlinkModalOpen(false);
          identityToUnlinkRef.current = null;
          unlinkTargetRef.current = null;
        },
        onError: (err: Error) => {
          showToast(err.message || 'Error al desvincular', 'error');
          setIsUnlinkModalOpen(false);
        },
      },
    );
  };

  return {
    linkCode: linkStatus?.linked ? null : linkCode,
    linkLoading,
    handleGenerateCode,
    manualCode,
    setManualCode,
    handleVerifyManualCode,
    isVerifyingMutation,
    discordManualCode,
    setDiscordManualCode,
    handleVerifyDiscordCode,
    handleLinkMicrosoft,
    handleUnlinkProvider,
    handleUnlinkMinecraft,
    handleUnlinkDiscord,
    isUnlinkModalOpen,
    setIsUnlinkModalOpen,
    confirmUnlink,
    isUnlinking,
    showSuccessModal,
    setShowSuccessModal,
    toast,
    setToast,
    showToast,
  };
}
