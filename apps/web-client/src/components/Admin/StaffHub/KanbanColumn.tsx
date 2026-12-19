import React from 'react';
import { useTranslation } from 'react-i18next';
import KanbanCard from './KanbanCard';
import { KanbanTask } from '@crystaltides/shared';
import { Layers } from 'lucide-react';

interface KanbanColumnData {
  id: string;
  title: string;
  color: string;
}

interface KanbanColumnProps {
  column: KanbanColumnData;
  cards: KanbanTask[];
  onDragStart: (e: React.DragEvent, cardId: number) => void;
  onDrop: (e: React.DragEvent, columnId: string) => void;
  onDelete?: (id: number) => void;
  onEdit?: (task: KanbanTask) => void;
}

export default function KanbanColumn({
  column,
  cards,
  onDragStart,
  onDrop,
  onDelete,
  onEdit,
}: Readonly<KanbanColumnProps>) {
  const { t } = useTranslation();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    onDrop(e, column.id);
  };

  return (
    <section
      aria-label={column.title}
      className="kanban-column"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <div className="column-header-premium">
        <div className="column-header-left">
          <div
            aria-hidden="true"
            className="column-dot"
            style={{ background: column.color, boxShadow: `0 0 12px ${column.color}` }}
          />
          <h4 className="column-title">{column.title}</h4>
        </div>
        <span className="column-count-premium tabular-nums">{cards.length}</span>
      </div>

      <div className="kanban-cards-container">
        {cards.map((card) => (
          <KanbanCard
            key={card.id}
            card={card}
            onDragStart={onDragStart}
            onDelete={onDelete}
            onEdit={onEdit}
          />
        ))}
        {cards.length === 0 && (
          <div className="empty-column-placeholder">
            <Layers aria-hidden="true" />
            <span>{t('admin.staff_hub.kanban.empty', 'Vacío')}</span>
          </div>
        )}
      </div>
    </section>
  );
}
