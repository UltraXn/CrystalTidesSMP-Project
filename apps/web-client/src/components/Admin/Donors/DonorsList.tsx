import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Crown, GripVertical, Edit, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Donor } from './DonorFormModal';

interface DonorsListProps {
  donors: Donor[];
  onDragEnd: (result: DropResult) => void;
  onEdit: (donor: Donor) => void;
  onDelete: (id: string) => void;
  onImport: () => void;
}

interface DonorCardItemProps {
  donor: Donor;
  index: number;
  onEdit: (donor: Donor) => void;
  onDelete: (id: string) => void;
}

function handleAvatarError(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.src = 'https://mc-heads.net/avatar/Steve/64';
}

function DonorCardItem({ donor, index, onEdit, onDelete }: Readonly<DonorCardItemProps>) {
  const { t } = useTranslation();
  const handleEdit = () => onEdit(donor);
  const handleDelete = () => onDelete(donor.id);
  const skinUrl = donor.skinUrl?.trim() || `https://mc-heads.net/avatar/${donor.name || 'Steve'}/64`;

  return (
    <Draggable draggableId={donor.id} index={index}>
      {(provided) => (
        <div className="donor-card-premium" ref={provided.innerRef} {...provided.draggableProps}>
          <div className="donor-card-accent"></div>
          <div {...provided.dragHandleProps} className="donor-drag-handle">
            <GripVertical aria-hidden="true" />
          </div>

          <div className="donor-card-header">
            <div className="donor-avatar-wrapper">
              <img
                className="donor-avatar"
                src={skinUrl}
                alt={donor.name}
                onError={handleAvatarError}
              />
            </div>
            <div className="donor-info">
              <h4 className="donor-name">{donor.name}</h4>
              <div className="donor-ranks">
                {donor.ranks.map((r) => (
                  <span key={r} className="donor-rank-badge">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="donor-description">"{donor.description}"</p>

          <div className="donor-card-actions">
            <button type="button" onClick={handleEdit} className="donor-btn-action edit">
              <Edit size={14} aria-hidden="true" /> {t('admin.polls.edit_btn', 'Editar')}
            </button>
            <button type="button" onClick={handleDelete} className="donor-btn-action delete">
              <Trash2 size={14} aria-hidden="true" /> {t('admin.donors.delete_btn', 'Eliminar')}
            </button>
          </div>
        </div>
      )}
    </Draggable>
  );
}

export default function DonorsList({
  donors,
  onDragEnd,
  onEdit,
  onDelete,
  onImport,
}: Readonly<DonorsListProps>) {
  const { t } = useTranslation();

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId="donors-list">
        {(provided) => (
          <div className="donors-grid" {...provided.droppableProps} ref={provided.innerRef}>
            {donors.length === 0 && (
              <div
                style={{
                  gridColumn: '1 / -1',
                  textAlign: 'center',
                  padding: '6rem',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: '18px',
                  border: '2px dashed rgba(255,255,255,0.05)',
                }}
              >
                <Crown
                  size={48}
                  aria-hidden="true"
                  style={{ opacity: 0.45, marginBottom: '1.5rem', color: 'var(--accent)' }}
                />
                <p
                  style={{
                    color: 'rgba(255,255,255,0.74)',
                    marginBottom: '2rem',
                    textWrap: 'pretty',
                  }}
                >
                  {t('admin.donors.empty_msg')}
                </p>
                <button type="button" onClick={onImport} className="modal-btn-secondary">
                  {t('admin.donors.import_btn')}
                </button>
              </div>
            )}

            {donors.map((donor, index) => (
              <DonorCardItem
                key={donor.id}
                donor={donor}
                index={index}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}
