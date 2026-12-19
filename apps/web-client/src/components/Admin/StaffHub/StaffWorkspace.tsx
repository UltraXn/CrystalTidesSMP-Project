import { useState } from 'react';
import KanbanBoard from './KanbanBoard';
import StaffNotes from './StaffNotes';

export default function StaffWorkspace() {
  const [isNotesOpen, setIsNotesOpen] = useState(false);

  return (
    <div className="staff-workspace-container">
      {/* Primary: Full-width Horizontal Kanban Board */}
      <section className="staff-workspace-kanban">
        <KanbanBoard
          onToggleNotes={() => setIsNotesOpen((prev) => !prev)}
          isNotesOpen={isNotesOpen}
        />
      </section>

      {/* Slide-over Notes Drawer & Backdrop */}
      <div
        className={`notes-drawer-backdrop ${isNotesOpen ? 'open' : ''}`}
        onClick={() => setIsNotesOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`staff-notes-drawer ${isNotesOpen ? 'open' : ''}`}
        aria-label="Notas Rápidas"
      >
        <StaffNotes onClose={() => setIsNotesOpen(false)} />
      </aside>
    </div>
  );
}
