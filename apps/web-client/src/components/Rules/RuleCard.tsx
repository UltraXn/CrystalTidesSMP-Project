import React from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Edit2, Trash2 } from 'lucide-react';
import type { ProcessedRule, RuleExamplesData, TranslateFn } from './rulesData';
import {
  DEFAULT_CATEGORY,
  LANG_EN,
  getCategoryColor,
  getRuleSeverity,
  getRuleExamples,
  getRuleCommands,
} from './rulesData';
import { CategoryIcon } from './CategoryIcon';

// Subcomponent: Rule Expandable Details
interface RuleExpandedContentProps {
  examples: RuleExamplesData;
  commands: string[];
  t: TranslateFn;
  onCopyCommand: (cmd: string) => void;
}

export const RuleExpandedContent: React.FC<Readonly<RuleExpandedContentProps>> = ({
  examples,
  commands,
  t,
  onCopyCommand,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="relative z-20 flex flex-col gap-5 overflow-hidden border-t border-white/10 pt-6 text-left"
    >
      <div className="grid grid-cols-1 gap-3">
        <div className="rounded-2xl border border-emerald-500/10 bg-emerald-500/5 p-4">
          <div className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-400">
            {t('rules.allowed', 'PERMITIDO')}
          </div>
          <div className="text-xs/relaxed font-medium text-gray-300">{examples.allowed}</div>
        </div>
        <div className="rounded-2xl border border-red-500/10 bg-red-500/5 p-4">
          <div className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-red-400">
            {t('rules.forbidden', 'PROHIBIDO / SANCIONABLE')}
          </div>
          <div className="text-xs/relaxed font-medium text-gray-300">{examples.forbidden}</div>
        </div>
      </div>

      {commands.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="ml-1 text-xs font-bold uppercase tracking-wider text-slate-300">
            {t('rules.useful_commands', 'COMANDOS ÚTILES')}
          </div>
          <div className="flex flex-wrap gap-2">
            {commands.map((cmd) => (
              <button
                type="button"
                key={cmd}
                onClick={() => onCopyCommand(cmd)}
                className="hover:bg-(--accent)/15 hover:border-(--accent)/40 hover:text-(--accent) group/cmd flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs text-slate-200 transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
              >
                <span>{cmd}</span>
                <span className="text-[11px] text-slate-400 transition-colors group-hover/cmd:text-(--accent)">
                  ({t('common.copy', 'Copiar')})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};

// Subcomponent: Rule Card
export interface RuleCardProps {
  rule: ProcessedRule;
  isExpanded: boolean;
  isStaff: boolean;
  language: string;
  onToggleExpand: () => void;
  onEdit: (rule: ProcessedRule) => void;
  onDelete: (id: number) => void;
  onCopyCommand: (cmd: string) => void;
  t: TranslateFn;
}

export const RuleCard: React.FC<Readonly<RuleCardProps>> = ({
  rule,
  isExpanded,
  isStaff,
  language,
  onToggleExpand,
  onEdit,
  onDelete,
  onCopyCommand,
  t,
}) => {
  const categoryName = rule.category || DEFAULT_CATEGORY;
  const accent = rule.color ?? getCategoryColor(categoryName);
  const severity = getRuleSeverity(categoryName, rule.title, t);
  const examples = getRuleExamples(categoryName, rule.title, language);
  const commands = getRuleCommands(categoryName);

  const displayTitle = language === LANG_EN && rule.title_en ? rule.title_en : rule.title;
  const displayContent = language === LANG_EN && rule.content_en ? rule.content_en : rule.content;

  const cardBorderClass = isExpanded
    ? 'border-(--accent)/60 shadow-(--accent)/10 shadow-2xl'
    : 'hover:border-(--accent)/40 border-white/15';

  return (
    <article
      className={`rule-card-premium group relative flex size-full min-w-0 flex-col gap-6 overflow-hidden rounded-3xl border bg-black/60 p-6 text-left backdrop-blur-xl transition-colors duration-300 hover:-translate-y-1 hover:shadow-2xl sm:p-8 ${cardBorderClass}`}
    >
      <button
        type="button"
        aria-label={
          isExpanded
            ? t('rules.collapse_rule', 'Colapsar regla')
            : t('rules.expand_rule', 'Expandir regla')
        }
        aria-expanded={isExpanded}
        onClick={onToggleExpand}
        className="absolute inset-0 z-10 cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-(--accent)"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-8 top-8 select-none font-sans text-5xl font-black tabular-nums text-white/10 transition-transform duration-300 group-hover:scale-110"
      >
        #{String(rule.globalIndex).padStart(2, '0')}
      </div>

      {isStaff && (
        <div className="absolute right-16 top-4 z-20 flex gap-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <button
            aria-label={t('common.edit', 'Editar')}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(rule);
            }}
            className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/20 text-emerald-300 transition-colors hover:bg-emerald-500 hover:text-black active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            <Edit2 size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={t('common.delete', 'Eliminar')}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(rule.id);
            }}
            className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-red-400/30 bg-red-500/20 text-red-300 transition-colors hover:bg-red-500 hover:text-black active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.15em]"
          style={{ color: accent }}
        >
          <span
            aria-hidden="true"
            className="group-hover:scale-115 text-lg transition-transform duration-300 group-hover:rotate-12"
          >
            <CategoryIcon category={categoryName} size={18} />
          </span>
          <span>{t(`rules.categories.${categoryName.toLowerCase()}`, categoryName)}</span>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${severity.class}`}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-emerald-400"
            style={{ backgroundColor: severity.color }}
          />
          {severity.label}
        </div>
      </div>

      <h3 className="group-hover:text-(--accent) m-0 text-2xl/tight font-black text-white transition-colors text-balance">
        {displayTitle}
      </h3>

      <div className="grow text-sm/relaxed font-medium text-slate-300 text-pretty">
        {displayContent}
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <RuleExpandedContent
            examples={examples}
            commands={commands}
            t={t}
            onCopyCommand={onCopyCommand}
          />
        )}
      </AnimatePresence>

      <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-6">
        <div
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xl transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110"
          style={{ color: accent }}
        >
          <CategoryIcon category={categoryName} size={20} />
        </div>
        <div className="group-hover:text-(--accent) text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors">
          {isExpanded
            ? t('rules.view_less', 'Ver menos ↑')
            : t('rules.view_more', 'Ver detalles ↓')}
        </div>
      </div>
    </article>
  );
};
