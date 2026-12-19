import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/utils/test-utils';
import StaffWorkspace from '@/components/Admin/StaffHub/StaffWorkspace';

vi.mock('@/components/Admin/StaffHub/KanbanBoard', () => ({
  default: ({ onToggleNotes }: { onToggleNotes?: () => void }) => (
    <div data-testid="kanban-board">
      <button data-testid="toggle-notes-btn" onClick={onToggleNotes}>
        Toggle Notes
      </button>
    </div>
  ),
}));

vi.mock('@/components/Admin/StaffHub/StaffNotes', () => ({
  default: ({ onClose }: { onClose?: () => void }) => (
    <div data-testid="staff-notes">
      <span>Staff Notes Mock</span>
      <button data-testid="close-notes-btn" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));

describe('StaffWorkspace', () => {
  it('renders both KanbanBoard and StaffNotes in workspace layout', () => {
    // Arrange & Act
    renderWithProviders(<StaffWorkspace />);

    // Assert
    expect(screen.getByTestId('kanban-board')).toBeInTheDocument();
    expect(screen.getByTestId('staff-notes')).toBeInTheDocument();
  });

  it('toggles notes drawer open and closed', async () => {
    // Arrange
    const user = userEvent.setup();
    renderWithProviders(<StaffWorkspace />);

    const drawer = screen.getByLabelText('Notas Rápidas');
    expect(drawer).not.toHaveClass('open');

    // Act: open drawer
    await user.click(screen.getByTestId('toggle-notes-btn'));
    expect(drawer).toHaveClass('open');

    // Act: close drawer via close button
    await user.click(screen.getByTestId('close-notes-btn'));
    expect(drawer).not.toHaveClass('open');
  });
});
