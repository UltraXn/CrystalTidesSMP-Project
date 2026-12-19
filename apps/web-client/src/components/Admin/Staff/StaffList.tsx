import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { useTranslation } from 'react-i18next';
import { Users, RefreshCw } from 'lucide-react';

import StaffCardComponent from '../StaffCard';
import { StaffCardData } from './StaffFormModal';

interface StaffListProps {
  cards: StaffCardData[];
  onlineStatus: Record<string, { mc: string; discord: string }>;
  onDragEnd: (result: DropResult) => void;
  onEdit: (card: StaffCardData) => void;
  onDelete: (id: string | number) => void;
  onSync?: () => void;
  onAdd?: () => void;
  syncing?: boolean;
}

const RANK_BADGES: Record<string, string> = {
  Neroferno: '/ranks/rank-neroferno.png',
  Killuwu: '/ranks/rank-killu.png',
  Developer: '/ranks/developer.png',
  Admin: '/ranks/admin.png',
  Moderator: '/ranks/moderator.png',
  Helper: '/ranks/helper.png',
  Usuario: '/ranks/user.png',
  Staff: '/ranks/staff.png',
};

const getRoleBadge = (role: string) => {
  return RANK_BADGES[role] || null;
};

interface DraggableStaffCardItemProps {
  card: StaffCardData;
  index: number;
  onlineStatus: Record<string, { mc: string; discord: string }>;
  roleBadge: string | null;
  onEdit: (card: StaffCardData) => void;
  onDelete: (id: string | number) => void;
}

function DraggableStaffCardItem({
  card,
  index,
  onlineStatus,
  roleBadge,
  onEdit,
  onDelete,
}: Readonly<DraggableStaffCardItemProps>) {
  const handleEdit = () => onEdit(card);
  const handleDelete = () => onDelete(card.id);
  const nickKey = (card.mc_nickname ?? card.name).toLowerCase();
  const statusInfo = onlineStatus[nickKey];

  return (
    <Draggable draggableId={card.id.toString()} index={index}>
      {(provided) => (
        <StaffCardComponent
          innerRef={provided.innerRef}
          draggableProps={provided.draggableProps}
          dragHandleProps={provided.dragHandleProps}
          style={provided.draggableProps.style}
          data={card}
          status={{
            mc: statusInfo?.mc ?? 'offline',
            discord: statusInfo?.discord ?? 'offline',
          }}
          roleBadge={roleBadge}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}
    </Draggable>
  );
}

export default function StaffList({
  cards,
  onlineStatus,
  onDragEnd,
  onEdit,
  onDelete,
  onSync,
  onAdd,
  syncing = false,
}: Readonly<StaffListProps>) {
  const { t } = useTranslation();

  return (
    <>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="staff-cards" direction="horizontal">
          {(provided) => (
            <div {...provided.droppableProps} ref={provided.innerRef} className="staff-cards-grid">
              {cards.map((card, index) => (
                <DraggableStaffCardItem
                  key={card.id}
                  card={card}
                  index={index}
                  onlineStatus={onlineStatus}
                  roleBadge={getRoleBadge(card.role)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {cards.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '4rem 1rem',
            color: 'rgba(255,255,255,0.78)',
          }}
        >
          <Users size={48} aria-hidden="true" style={{ marginBottom: '1rem', opacity: 0.55 }} />
          <p style={{ textWrap: 'pretty' }}>{t('admin.staff.empty')}</p>
          <div
            style={{
              display: 'flex',
              gap: '1rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginTop: '1.25rem',
            }}
          >
            <button
              type="button"
              onClick={onSync}
              className="btn-secondary"
              disabled={syncing}
              style={{
                minWidth: '160px',
                minHeight: '44px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              {syncing ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <RefreshCw className="spin-icon" size={16} aria-hidden="true" />{' '}
                  {t('admin.staff.syncing')}
                </span>
              ) : (
                t('admin.staff.sync_btn')
              )}
            </button>
            <button
              type="button"
              onClick={onAdd}
              className="btn-primary"
              style={{ minHeight: '44px' }}
            >
              {t('admin.staff.add_manual')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
