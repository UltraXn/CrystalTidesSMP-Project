import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import KanbanColumn from '@/components/Admin/StaffHub/KanbanColumn';
import { KanbanTask } from '@crystaltides/shared';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback || key,
  }),
}));

vi.mock('@/components/Admin/StaffHub/KanbanCard', () => ({
  default: ({ card }: { card: KanbanTask }) => (
    <div data-testid={`kanban-card-${card.id}`}>{card.title}</div>
  ),
}));

describe('KanbanColumn', () => {
  const columnData = {
    id: 'in_progress',
    title: 'En Progreso',
    color: '#3b82f6',
  };

  const sampleCards: KanbanTask[] = [
    {
      id: 10,
      title: 'Configurar Permisos LuckPerms',
      columnId: 'in_progress',
      priority: 'High',
      type: 'Feature',
      created_at: '2026-03-01T00:00:00Z',
    },
  ];

  it('renders column header with count, title, and cards', () => {
    // Arrange & Act
    renderWithProviders(
      <KanbanColumn
        column={columnData}
        cards={sampleCards}
        onDragStart={vi.fn()}
        onDrop={vi.fn()}
      />,
    );

    // Assert
    expect(screen.getByText('En Progreso')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-card-10')).toBeInTheDocument();
  });

  it('renders empty placeholder when cards array is empty', () => {
    // Arrange & Act
    renderWithProviders(
      <KanbanColumn column={columnData} cards={[]} onDragStart={vi.fn()} onDrop={vi.fn()} />,
    );

    // Assert
    expect(screen.getByText('Vacío')).toBeInTheDocument();
  });

  it('handles drag over and drop events', () => {
    // Arrange
    const onDrop = vi.fn();
    const { container } = renderWithProviders(
      <KanbanColumn
        column={columnData}
        cards={sampleCards}
        onDragStart={vi.fn()}
        onDrop={onDrop}
      />,
    );

    const columnElement = container.querySelector('.kanban-column');
    expect(columnElement).toBeInTheDocument();

    // Act: drag over and drop
    if (columnElement) {
      fireEvent.dragOver(columnElement);
      fireEvent.drop(columnElement, {
        dataTransfer: {
          getData: () => '10',
        },
      });
      expect(onDrop).toHaveBeenCalledWith(expect.anything(), 'in_progress');
    }
  });
});
