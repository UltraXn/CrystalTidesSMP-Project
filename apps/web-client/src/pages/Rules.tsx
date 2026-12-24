import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { m as motion, AnimatePresence } from 'framer-motion';
import Section from '../components/Layout/Section';
import { useAuth } from '../context/AuthContext';
import { useSEO } from '../hooks/useSEO';
import { INITIAL_FORM_DATA } from '../components/Rules/rulesData';
import { RulesSearchBar } from '../components/Rules/RulesSearchBar';
import { RulesFilterBar } from '../components/Rules/RulesFilterBar';
import { RuleEditorForm } from '../components/Rules/RuleEditorForm';
import { RulesList } from '../components/Rules/RulesList';
import { useRulesManagement } from '../components/Rules/useRulesManagement';
import AccentTitle from '../components/UI/AccentTitle';

/** Rules listed on the landing before opening the full list. */
const SUMMARY_COUNT = 5;

interface RulesProps {
  embedded?: boolean;
}

export default function Rules({ embedded = false }: Readonly<RulesProps> = {}) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  useSEO({
    title: t('seo.rules.title'),
    description: t('seo.rules.description'),
    keywords: t('seo.rules.keywords'),
    canonical: 'https://crystaltidessmp.net/rules',
    enabled: !embedded,
  });

  const {
    loading,
    activeFilter,
    searchTerm,
    expandedRuleId,
    toastMessage,
    isEditing,
    editRuleId,
    formData,
    translating,
    canEdit,
    filteredRules,
    categories,
    setActiveFilter,
    setSearchTerm,
    setExpandedRuleId,
    setIsEditing,
    setEditRuleId,
    setFormData,
    handleTranslate,
    handleSave,
    handleDelete,
    startEdit,
    handleCopyCommand,
    toggleExpandRule,
  } = useRulesManagement(user, t);

  const [showAll, setShowAll] = useState(!embedded);
  const visibleRules = showAll ? filteredRules : filteredRules.slice(0, SUMMARY_COUNT);

  const toggleShowAll = () => {
    setShowAll((current) => !current);
    setSearchTerm('');
    setActiveFilter(null);
    setExpandedRuleId(null);
  };

  return (
    <div className="relative w-full">
      <Section
        title={
          <AccentTitle
            title={t('rules.title', 'Normas del Servidor')}
            accent={t('rules.title_accent')}
          />
        }
        headingLevel={embedded ? 'h2' : 'h1'}
      >
        <div className="relative z-10 flex w-full flex-col items-center pb-20">
          <div className="mb-8 w-full space-y-5">
            <p className="section-intro mb-8">
              {t('rules.intro') ||
                'Para mantener una comunidad sana y divertida, es fundamental respetar estas normas de convivencia. El incumplimiento puede llevar a sanciones severas.'}
            </p>

            {showAll && (
              <>
                <RulesSearchBar
                  searchTerm={searchTerm}
                  resultCount={filteredRules.length}
                  onSearchChange={(value) => {
                    setSearchTerm(value);
                    setExpandedRuleId(null);
                  }}
                  onClear={() => setSearchTerm('')}
                  placeholderText={t(
                    'rules.search_placeholder',
                    'Buscar normas... (ej: pvp, chat, insultos)',
                  )}
                />

                <RulesFilterBar
                  categories={categories}
                  activeFilter={activeFilter}
                  onSelectCategory={(cat) => {
                    setActiveFilter(cat);
                    setExpandedRuleId(null);
                  }}
                  allLabel={t('rules.all', 'Todas')}
                  t={t}
                />
              </>
            )}

            {canEdit && !isEditing && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(true);
                    setEditRuleId(null);
                    setFormData(INITIAL_FORM_DATA);
                  }}
                  className="hover:bg-(--accent) focus-visible:outline-offset-3 focus-visible:outline-(--accent) inline-flex min-h-11 cursor-pointer items-center rounded-full bg-white px-8 py-3.5 text-xs font-bold text-black shadow-xl transition-colors focus-visible:outline-2 active:scale-[0.96]"
                >
                  <Plus className="mr-2 inline" size={16} aria-hidden="true" />{' '}
                  {t('rules.new_rule', 'Nueva normativa')}
                </button>
              </div>
            )}
          </div>

          {isEditing && (
            <RuleEditorForm
              formData={formData}
              editRuleId={editRuleId}
              translating={translating}
              onFormChange={setFormData}
              onClose={() => setIsEditing(false)}
              onSave={handleSave}
              onTranslate={handleTranslate}
              t={t}
            />
          )}

          <RulesList
            loading={loading}
            rules={visibleRules}
            expandedRuleId={expandedRuleId}
            isStaff={canEdit}
            language={i18n.language}
            onToggleExpand={toggleExpandRule}
            onEdit={startEdit}
            onDelete={handleDelete}
            onCopyCommand={handleCopyCommand}
            t={t}
          />

          {embedded && !loading && (showAll || filteredRules.length > SUMMARY_COUNT) && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={toggleShowAll}
              className="focus-visible:outline-(--accent) hover:border-(--accent) mt-8 inline-flex min-h-11 cursor-pointer items-center self-start rounded-xl border border-white/25 px-6 text-[15px] font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {showAll
                ? t('rules.show_less', 'Ver menos reglas')
                : t('rules.show_all', { count: filteredRules.length })}
            </button>
          )}
        </div>
      </Section>

      <AnimatePresence>
        {toastMessage && (
          <motion.output
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="z-1000 border-(--accent)/40 fixed bottom-6 right-6 flex items-center gap-3 rounded-2xl border bg-black/95 px-6 py-4 text-xs font-bold text-white shadow-2xl backdrop-blur-md sm:bottom-10 sm:right-10"
          >
            {toastMessage}
          </motion.output>
        )}
      </AnimatePresence>
    </div>
  );
}
