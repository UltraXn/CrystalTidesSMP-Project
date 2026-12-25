import { Pin, Lock, Unlock, Edit, Trash2, Check, X } from 'lucide-react';

interface ForumThreadActionButtonsProps {
  readonly isTopic: boolean;
  readonly isOwnerOrAdmin: boolean;
  readonly isEditingThread: boolean;
  readonly isAdmin: boolean;
  readonly pinned: boolean;
  readonly locked: boolean;
  readonly onTogglePin: () => void;
  readonly onToggleLock: () => void;
  readonly onStartEditThread: () => void;
  readonly onDeleteThread: () => void;
  readonly onUpdateThread: () => void;
  readonly onCancelEditThread: () => void;
}

export default function ForumThreadActionButtons({
  isTopic,
  isOwnerOrAdmin,
  isEditingThread,
  isAdmin,
  pinned,
  locked,
  onTogglePin,
  onToggleLock,
  onStartEditThread,
  onDeleteThread,
  onUpdateThread,
  onCancelEditThread,
}: Readonly<ForumThreadActionButtonsProps>) {
  if (isEditingThread) {
    return (
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onUpdateThread}
          className="btn-primary focus-visible:outline-(--accent) min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          style={{
            padding: '0.5rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
          }}
        >
          <Check size={16} aria-hidden="true" /> Guardar
        </button>
        <button
          type="button"
          onClick={onCancelEditThread}
          className="btn-secondary focus-visible:outline-(--accent) min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          style={{
            padding: '0.5rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
          }}
        >
          <X size={16} aria-hidden="true" /> Cancelar
        </button>
      </div>
    );
  }

  if (!isTopic || !isOwnerOrAdmin) return null;

  return (
    <div className="flex items-center gap-3">
      {/* Mod Tools - Only for Staff */}
      {isAdmin && (
        <div className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/25 p-1">
          <button
            type="button"
            aria-label={pinned ? 'Desfijar tema' : 'Fijar tema'}
            aria-pressed={pinned}
            onClick={onTogglePin}
            className="focus-visible:outline-(--accent) flex size-10 items-center justify-center rounded-sm transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            title={pinned ? 'Desfijar' : 'Fijar'}
          >
            <Pin
              size={15}
              aria-hidden="true"
              className={pinned ? 'text-(--accent)' : 'text-gray-300'}
              style={{
                transform: pinned ? 'rotate(0deg)' : 'rotate(45deg)',
                transition: 'color 0.3s, background-color 0.3s, border-color 0.3s, opacity 0.3s',
              }}
            />
          </button>
          <button
            type="button"
            aria-label={locked ? 'Desbloquear tema' : 'Bloquear tema'}
            aria-pressed={locked}
            onClick={onToggleLock}
            className="focus-visible:outline-(--accent) flex size-10 items-center justify-center rounded-sm transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            title={locked ? 'Desbloquear' : 'Bloquear'}
          >
            {locked ? (
              <Lock size={15} className="text-red-300" aria-hidden="true" />
            ) : (
              <Unlock size={15} className="text-gray-300" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Editar tema"
          onClick={onStartEditThread}
          className="bg-(--accent)/10 hover:bg-(--accent)/20 text-(--accent) focus-visible:outline-(--accent) flex size-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          title="Editar"
        >
          <Edit size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Eliminar tema"
          onClick={onDeleteThread}
          className="flex size-11 items-center justify-center rounded-xl bg-red-500/15 text-red-300 transition-colors hover:bg-red-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.96]"
          title="Eliminar"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
