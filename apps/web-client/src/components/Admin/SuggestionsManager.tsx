import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Loader from "../UI/Loader"
import "../../styles/admin/suggestions_manager.css"

import { 
    useAdminSuggestions, 
    useUpdateSuggestionStatus, 
    useDeleteSuggestion 
} from "../../hooks/useAdminData"

import { Suggestion } from './Suggestions/types';
import SuggestionCard from './Suggestions/SuggestionCard';
import SuggestionDeleteModal from './Suggestions/SuggestionDeleteModal';
import SuggestionsFilters from './Suggestions/SuggestionsFilters';

export default function SuggestionsManager() {
    const { t } = useTranslation();
    const { data: suggestionsData, isLoading: loading } = useAdminSuggestions();
    const updateStatusMutation = useUpdateSuggestionStatus();
    const deleteMutation = useDeleteSuggestion();

    const [expandedCard, setExpandedCard] = useState<number | null>(null)
    const [filterType, setFilterType] = useState('All')
    const [filterStatus, setFilterStatus] = useState('All')
    const [showDeleteModal, setShowDeleteModal] = useState(false)
    const selectedIdRef = useRef<number | null>(null)

    const suggestions = suggestionsData || [];

    const handleDelete = (id: number) => {
        selectedIdRef.current = id
        setShowDeleteModal(true)
    }

    const confirmDelete = async () => {
        if (selectedIdRef.current === null) return
        deleteMutation.mutate(selectedIdRef.current, {
            onSuccess: () => {
                setShowDeleteModal(false)
                selectedIdRef.current = null
            }
        });
    }

    const handleUpdateStatus = async (id: number, status: string) => {
        updateStatusMutation.mutate({ id, status });
    }

    const filteredSuggestions = suggestions.filter((s: Suggestion) => {
        const typeMatch = filterType === 'All' ? true : s.type.toLowerCase() === filterType.toLowerCase();
        const statusMatch = filterStatus === 'All' ? true : s.status?.toLowerCase() === filterStatus.toLowerCase();
        return typeMatch && statusMatch;
    })

    return (
        <div className="admin-container suggestions-wrapper" style={{ maxWidth: '1600px', margin: '0 auto' }}>
            
            <SuggestionsFilters 
                filterType={filterType}
                setFilterType={setFilterType}
                filterStatus={filterStatus}
                setFilterStatus={setFilterStatus}
            />
            
            <div style={{ flex: 1 }}>
                {loading ? (
                    <div style={{ padding: '5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                        <Loader text="" style={{ height: 'auto', minHeight: '100px' }} />
                    </div>
                ) : (
                <>
                    {filteredSuggestions.length > 0 ? (
                        <div style={{ 
                            display: 'flex', 
                            flexDirection: 'column', 
                            gap: '12px'
                        }}>
                            {filteredSuggestions.map((s: Suggestion) => (
                                <SuggestionCard 
                                    key={s.id}
                                    suggestion={s}
                                    isExpanded={expandedCard === s.id}
                                    onToggleExpand={() => setExpandedCard(expandedCard === s.id ? null : s.id)}
                                    onUpdateStatus={handleUpdateStatus}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </div>
                    ) : (
                        <div style={{ 
                            background: 'rgba(255,255,255,0.03)', borderRadius: '16px', padding: '4rem', 
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            border: '2px dashed rgba(255,255,255,0.1)'
                        }}>
                            <h3 style={{ margin: 0, color: '#cbd5e1' }}>{t('admin.suggestions.empty_title', 'No hay sugerencias')}</h3>
                            <p style={{ color: 'rgba(255,255,255,0.74)', fontSize: '0.9rem', textWrap: 'pretty' }}>{t('admin.suggestions.empty_desc', 'No hay sugerencias que coincidan con los filtros actuales.')}</p>
                        </div>
                    )}
                </>
            )}
            <SuggestionDeleteModal 
                isOpen={showDeleteModal}
                onClose={() => setShowDeleteModal(false)}
                onConfirm={confirmDelete}
            />
            </div>
        </div>
    )
}
