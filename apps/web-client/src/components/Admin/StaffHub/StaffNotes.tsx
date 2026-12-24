import { secureRandom } from '../../../utils/random';
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, X } from 'lucide-react';
import Loader from '../../UI/Loader';
import ConfirmationModal from '../../UI/ConfirmationModal';
import { useAdminDialog } from '../useAdminDialog';
import { supabase } from '../../../services/supabaseClient';
import { getAuthHeaders } from '../../../services/adminAuth';

import { API_URL } from '../../../utils/apiConfig';
const COLORS = [
  'rgba(139, 92, 246, 0.15)', // Purple
  'rgba(59, 130, 246, 0.15)', // Blue
  'rgba(16, 185, 129, 0.15)', // Emerald
  'rgba(249, 115, 22, 0.15)', // Orange
  'rgba(255, 255, 255, 0.05)', // Gray
];

interface Note {
  id: number;
  text: string;
  color: string;
  date?: string;
}

interface StaffNotesProps {
  onClose?: () => void;
}

export default function StaffNotes({ onClose }: Readonly<StaffNotesProps> = {}) {
  const { t } = useTranslation();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const isSubmittingRef = useRef(false);
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null);
  const { dialogRef } = useAdminDialog({
    isOpen: showCreateModal,
    onClose: () => setShowCreateModal(false),
    initialFocusRef: noteTextareaRef,
  });

  useEffect(() => {
    let isMounted = true;

    const loadNotes = async () => {
      try {
        const { data } = await supabase
          .from('staff_notes')
          .select('*')
          .order('created_at', { ascending: false });
        if (isMounted && data) setNotes(data);
      } catch (err) {
        console.error('Error fetching notes:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadNotes();

    const channel = supabase
      .channel('public:staff_notes')
      .on('postgres_changes', { event: '*', table: 'staff_notes', schema: 'public' }, () => {
        if (isMounted) loadNotes();
      })
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const handleCreateNote = async () => {
    if (isSubmittingRef.current || !newNoteText.trim()) return;
    isSubmittingRef.current = true;

    const randomColor = COLORS[Math.floor(secureRandom() * COLORS.length)];
    const newNoteData = {
      text: newNoteText,
      color: randomColor,
      rotation: 0,
    };

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/staff/notes`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(session?.access_token ?? null),
        },
        body: JSON.stringify(newNoteData),
      });

      if (res.ok) {
        const savedNote = await res.json();
        setNotes((prev) => [savedNote, ...prev]);
        setNewNoteText('');
        setShowCreateModal(false);
      }
    } catch (error) {
      console.error('Error creating note:', error);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;

    // Optimistic update
    const previousNotes = [...notes];
    setNotes(notes.filter((n) => n.id !== deleteConfirmId));

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/staff/notes/${deleteConfirmId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(session?.access_token ?? null),
      });
      if (!res.ok) throw new Error('Failed to delete');
    } catch (error) {
      console.error('Error deleting note:', error);
      setNotes(previousNotes); // Revert on error
    } finally {
      setDeleteConfirmId(null);
    }
  };

  if (loading)
    return (
      <div style={{ padding: '2rem', display: 'flex', justifyContent: 'center' }}>
        <Loader style={{ height: 'auto', minHeight: '100px' }} />
      </div>
    );

  return (
    <div className="staff-notes-container">
      <div className="notes-header-premium">
        <h3 className="admin-page-title-small">
          {t('admin.staff_hub.notes.title', 'Notas Rápidas')}
        </h3>
        <div className="notes-header-actions">
          <button type="button" onClick={() => setShowCreateModal(true)} className="new-note-btn">
            <Plus size={14} aria-hidden="true" />{' '}
            {t('admin.staff_hub.notes.new_note_btn', 'Nueva Nota')}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="notes-drawer-close-btn"
              aria-label={t('common.close', 'Cerrar')}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="staff-notes-grid">
        {notes.map((note) => {
          // Fallback for old light-theme notes (legacy hex colors)
          // If the color starts with '#', we map it to one of the new dark colors
          // to prevent white-text-on-light-background issues.
          const isLegacyColor = note.color.startsWith('#');
          const displayColor = isLegacyColor ? COLORS[note.id % COLORS.length] : note.color;

          return (
            <div key={note.id} className="staff-note-card" style={{ background: displayColor }}>
              <p className="note-text-premium">{note.text}</p>

              <div className="note-footer-premium">
                <span className="note-date-premium tabular-nums">{note.date}</span>
                <button
                  type="button"
                  aria-label={t('common.delete', 'Borrar')}
                  onClick={() => setDeleteConfirmId(note.id)}
                  className="note-delete-btn"
                  title={t('common.delete', 'Borrar')}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Note Modal */}
      {showCreateModal && (
        <dialog
          ref={dialogRef}
          open
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby="create-note-modal-title"
          onCancel={(e) => {
            e.preventDefault();
            setShowCreateModal(false);
          }}
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 'none',
            margin: 0,
            padding: 0,
            width: '100%',
            height: '100dvh',
            maxWidth: 'none',
            maxHeight: 'none',
            zIndex: 1000,
          }}
        >
          <div
            className="modal-content"
            style={{
              width: '400px',
              maxWidth: '90%',
              background: '#111',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '12px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div style={{ padding: '1.5rem' }}>
              <h3
                id="create-note-modal-title"
                style={{
                  margin: '0 0 1.5rem 0',
                  fontSize: '1.2rem',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <span style={{ color: 'var(--accent)', display: 'flex' }}>
                  <Plus size={16} aria-hidden="true" />
                </span>{' '}
                {t('admin.staff_hub.notes.create_modal.title', 'Nueva Nota')}
              </h3>

              <textarea
                ref={noteTextareaRef}
                aria-label={t(
                  'admin.staff_hub.notes.create_modal.placeholder',
                  'Contenido de la nota',
                )}
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder={t(
                  'admin.staff_hub.notes.create_modal.placeholder',
                  'Escribe tu nota aquí...',
                )}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '1rem',
                  minHeight: '120px',
                  resize: 'none',
                  outline: 'none',
                  marginBottom: '1.5rem',
                  fontSize: '1rem',
                  lineHeight: '1.5',
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleCreateNote();
                  }
                }}
              />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '0.8rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary"
                  style={{ padding: '0.6rem 1.2rem', minHeight: '44px' }}
                >
                  {t('admin.staff_hub.notes.create_modal.cancel', 'Cancelar')}
                </button>
                <button
                  type="button"
                  onClick={handleCreateNote}
                  className="btn-primary"
                  style={{ padding: '0.6rem 1.5rem', minHeight: '44px' }}
                >
                  {t('admin.staff_hub.notes.create_modal.save', 'Guardar Nota')}
                </button>
              </div>
            </div>
          </div>
        </dialog>
      )}

      <ConfirmationModal
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={confirmDelete}
        title={t('admin.staff_hub.notes.delete_modal.title', '¿Eliminar Nota?')}
        message={t('admin.staff_hub.notes.delete_modal.msg', 'Esta acción no se puede deshacer.')}
        confirmText={t('admin.staff_hub.notes.delete_modal.confirm', 'Sí, Eliminar')}
        isDanger={true}
      />
    </div>
  );
}
