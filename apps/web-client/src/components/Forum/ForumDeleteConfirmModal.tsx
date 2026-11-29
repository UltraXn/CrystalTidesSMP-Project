import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';

interface DeleteModalState {
  type: 'thread' | 'post';
  id: string | number;
}

interface ForumDeleteConfirmModalProps {
  readonly deleteModal: DeleteModalState;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

export default function ForumDeleteConfirmModal({
  deleteModal,
  onClose,
  onConfirm,
}: Readonly<ForumDeleteConfirmModalProps>) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const supportsShowModal =
    typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof dialog.showModal !== 'function') return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      open={!supportsShowModal}
      aria-labelledby="delete-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100dvh',
        background: 'rgba(0, 0, 0, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        backdropFilter: 'blur(6px)',
        border: 'none',
        margin: 0,
        padding: '1rem',
        maxWidth: 'none',
        maxHeight: 'none',
        overscrollBehavior: 'contain',
        scrollbarGutter: 'stable',
      }}
    >
      <button
        type="button"
        aria-label={t('common.close', 'Cerrar modal')}
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          background: 'transparent',
          border: 'none',
          cursor: 'default',
          padding: 0,
          margin: 0,
        }}
      />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          background: '#1e1e24',
          padding: '2rem',
          borderRadius: '16px',
          border: '1px solid rgba(248, 113, 113, 0.6)',
          maxWidth: '400px',
          width: '90%',
          maxHeight: '90dvh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          textAlign: 'center',
          boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.14)',
            color: '#f87171',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem',
            fontSize: '2rem',
          }}
        >
          <Trash2 />
        </div>
        <h1
          id="delete-modal-title"
          style={{ margin: '0 0 0.5rem 0', fontSize: '1.4rem', color: '#fff', textWrap: 'balance' }}
        >
          {t('forum_thread.delete_modal.title', '¿Estás seguro?')}
        </h1>
        <p style={{ color: '#d4d4d8', marginBottom: '2rem', lineHeight: '1.5', textWrap: 'pretty' }}>
          {deleteModal.type === 'thread'
            ? t(
                'forum_thread.delete_modal.thread_desc',
                'Esta acción eliminará el post y todos sus comentarios permanentemente.',
              )
            : t(
                'forum_thread.delete_modal.post_desc',
                'Esta acción eliminará el comentario permanentemente.',
              )}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button
            aria-label={t('common.cancel', 'Cancelar eliminación')}
            type="button"
            autoFocus
            className="btn-secondary focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            onClick={onClose}
            style={{ flex: 1, minHeight: '44px' }}
          >
            {t('common.cancel', 'Cancelar')}
          </button>
          <button
            aria-label={t('common.confirm_delete', 'Confirmar eliminación')}
            type="button"
            className="btn-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.96]"
            onClick={onConfirm}
            style={{
              flex: 1,
              minHeight: '44px',
              background: '#dc2626',
              borderColor: '#ef4444',
              color: '#fff',
            }}
          >
            {t('common.delete', 'Eliminar')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
