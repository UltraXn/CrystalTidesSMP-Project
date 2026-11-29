import { Link } from 'react-router';
import { User, Lock, Send, X, Image as ImageIcon } from 'lucide-react';
import type { useAuth } from '../../context/AuthContext';
import type { useTranslation } from 'react-i18next';
import type { PendingImageRepl } from '../../types/forum';

interface ForumReplySectionProps {
  readonly user: ReturnType<typeof useAuth>['user'];
  readonly threadLocked: boolean;
  readonly isAdmin: boolean;
  readonly newComment: string;
  readonly setNewComment: React.Dispatch<React.SetStateAction<string>>;
  readonly pendingImageRepl: PendingImageRepl | null;
  readonly clearReplImage: () => void;
  readonly handleReplImageSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  readonly handlePostComment: (e: React.SyntheticEvent<HTMLFormElement>) => void;
  readonly t: ReturnType<typeof useTranslation>['t'];
}

export default function ForumReplySection({
  user,
  threadLocked,
  isAdmin,
  newComment,
  setNewComment,
  pendingImageRepl,
  clearReplImage,
  handleReplImageSelect,
  handlePostComment,
  t,
}: Readonly<ForumReplySectionProps>) {
  if (!user) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '2rem',
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '8px',
        }}
      >
        <p style={{ color: 'var(--muted)', marginBottom: '1rem' }}>
          {t('forum_thread.login_to_reply')}
        </p>
        <Link
          to="/login"
          className="btn-secondary focus-visible:outline-(--accent) inline-flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t('forum_thread.login')}
        </Link>
      </div>
    );
  }

  if (threadLocked && !isAdmin) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '2rem',
          background: 'rgba(239, 68, 68, 0.08)',
          borderRadius: '12px',
          border: '1px solid rgba(248, 113, 113, 0.3)',
        }}
      >
        <Lock size={30} style={{ color: '#f87171', marginBottom: '1rem' }} aria-hidden="true" />
        <h3 style={{ color: '#fff', margin: '0 0 0.5rem 0' }}>
          {t('forum_thread.locked_title', 'Tema Cerrado')}
        </h3>
        <p style={{ color: '#d4d4d8', margin: 0 }}>
          {t(
            'forum_thread.locked_desc',
            'Este tema ha sido bloqueado por un moderador y no admite más respuestas.',
          )}
        </p>
      </div>
    );
  }

  const isSubmitDisabled = !newComment.trim() && !pendingImageRepl;

  return (
    <form
      onSubmit={handlePostComment}
      style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}
    >
      <div
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: '#333',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {user.user_metadata?.avatar_url ? (
          <img
            src={user.user_metadata.avatar_url}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            alt="user"
          />
        ) : (
          <User color="#888" style={{ padding: '8px' }} />
        )}
      </div>
      <div
        className="focus-within:border-white/40"
        style={{
          flexGrow: 1,
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '10px',
          overflow: 'hidden',
          transition: 'border-color 0.2s',
        }}
      >
        <textarea
          aria-label={t('forum_thread.write_reply', 'Escribir respuesta...')}
          className="form-textarea focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:-outline-offset-2"
          placeholder={t('forum_thread.write_reply')}
          rows={3}
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          style={{
            width: '100%',
            background: 'transparent',
            border: 'none',
            padding: '1rem',
            color: '#fff',
            resize: 'vertical',
            minHeight: '80px',
          }}
        />

        {pendingImageRepl && (
          <div style={{ padding: '0 1rem 1rem 1rem' }}>
            <div
              style={{
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '8px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '1rem',
                border: '1px solid var(--accent)',
                padding: '0.5rem',
              }}
            >
              <img
                src={pendingImageRepl.preview}
                style={{
                  height: '50px',
                  borderRadius: '4px',
                  objectFit: 'cover',
                }}
                alt="preview"
              />
              <div style={{ fontSize: '0.8rem', color: '#e4e4e7' }}>
                <div style={{ fontWeight: 'bold', color: '#fff' }}>
                  {t('forum_thread.image_ready', 'Imagen lista')}
                </div>
              </div>
              <button
                aria-label={t('common.remove', 'Eliminar imagen')}
                type="button"
                onClick={clearReplImage}
                className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.96]"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#f87171',
                  cursor: 'pointer',
                  minWidth: '44px',
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.1rem',
                }}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.5rem 1rem',
            background: 'rgba(255,255,255,0.03)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <label
            title={t('create_thread.form.attach_image', 'Adjuntar imagen')}
            className="focus-within:outline-(--accent) hover:bg-white/10 hover:text-white focus-within:outline-2 focus-within:outline-offset-2"
            style={{
              cursor: 'pointer',
              color: pendingImageRepl ? 'var(--accent)' : '#d4d4d8',
              fontSize: '1.2rem',
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'color 0.2s, background-color 0.2s, border-color 0.2s, opacity 0.2s',
            }}
          >
            <ImageIcon aria-hidden="true" />
            <input
              aria-label={t('create_thread.form.attach_image', 'Adjuntar imagen')}
              type="file"
              accept="image/*"
              onChange={handleReplImageSelect}
              className="sr-only"
            />
          </label>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            style={{
              background: isSubmitDisabled ? '#3f3f46' : 'var(--accent)',
              color: isSubmitDisabled ? '#d4d4d8' : '#000',
              border: 'none',
              minHeight: '44px',
              padding: '0.5rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '0.9rem',
              cursor: isSubmitDisabled ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'background-color 0.2s, transform 0.15s',
            }}
          >
            <Send size={14} aria-hidden="true" /> {t('forum_thread.publish')}
          </button>
        </div>
      </div>
    </form>
  );
}
