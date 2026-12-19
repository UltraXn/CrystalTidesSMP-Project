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
import { RulesAmbientLighting } from '../components/Rules/RulesAmbientLighting';
import { useRulesManagement } from '../components/Rules/useRulesManagement';

interface RulesProps {
  embedded?: boolean;
}

export default function Rules({ embedded = false }: Readonly<RulesProps> = {}) {
  const { t, i18n } = useTranslation();
  const { user, profile } = useAuth();

  useSEO({
    title: 'Reglamento Oficial y Normas de Convivencia | CrystalTides SMP',
    description:
      'Consulta el reglamento oficial de CrystalTides SMP Java 1.21+. Normas sobre PvP, construcciones, fair play y convivencia comunitaria.',
    keywords:
      'reglas minecraft, reglamento smp, normas servidor minecraft, fair play minecraft, pvp reglas',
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
    isStaff,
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
  } = useRulesManagement(user, t, profile);

  return (
    <div className="relative w-full">
      <Section
        title={t('rules.title') || 'Normas del Servidor'}
        headingLevel={embedded ? 'h2' : 'h1'}
      >
        <div className="relative z-10 flex w-full flex-col items-center pb-20">
          <div className="mx-auto mb-12 w-full max-w-5xl space-y-6 text-center">
            <p className="mx-auto max-w-3xl text-pretty text-base/relaxed text-slate-300 md:text-lg">
              {t('rules.intro') ||
                'Para mantener una comunidad sana y divertida, es fundamental respetar estas normas de convivencia. El incumplimiento puede llevar a sanciones severas.'}
            </p>

            <RulesSearchBar
              searchTerm={searchTerm}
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

            {isStaff && !isEditing && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(true);
                    setEditRuleId(null);
                    setFormData(INITIAL_FORM_DATA);
                  }}
                  className="hover:bg-(--accent) focus-visible:outline-offset-3 focus-visible:outline-(--accent) inline-flex min-h-11 cursor-pointer items-center rounded-full bg-white px-8 py-3.5 text-xs font-black uppercase tracking-widest text-black shadow-xl transition-colors hover:scale-105 focus-visible:outline-2 active:scale-[0.96]"
                >
                  <Plus className="mr-2 inline" size={16} aria-hidden="true" />{' '}
                  {t('rules.new_rule', 'Nueva Normativa')}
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
            rules={filteredRules}
            expandedRuleId={expandedRuleId}
            isStaff={isStaff}
            language={i18n.language}
            onToggleExpand={toggleExpandRule}
            onEdit={startEdit}
            onDelete={handleDelete}
            onCopyCommand={handleCopyCommand}
            t={t}
          />
        </div>
      </Section>

      <AnimatePresence>
        {toastMessage && (
          <motion.output
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="z-1000 border-(--accent)/40 fixed bottom-6 right-6 flex items-center gap-3 rounded-2xl border bg-black/95 px-6 py-4 text-xs font-black uppercase tracking-widest text-white shadow-2xl backdrop-blur-md sm:bottom-10 sm:right-10"
          >
            <span className="bg-(--accent) size-2.5 animate-ping rounded-full" aria-hidden="true" />
            {toastMessage}
          </motion.output>
        )}
      </AnimatePresence>

      <RulesAmbientLighting />
    </div>
  );
}
