import React from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronDown, Copy, Edit2, Trash2, X } from 'lucide-react';
import type { ProcessedRule, RuleExamplesData, TranslateFn } from './rulesData';
import {
  DEFAULT_CATEGORY,
  LANG_EN,
  getRuleSeverity,
  getRuleExamples,
  getRuleCommands,
} from './rulesData';
import { CategoryIcon } from './CategoryIcon';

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
}) => (
  <div className="sm:pl-22 grid gap-x-10 gap-y-6 pb-8 md:grid-cols-2">
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
        <Check aria-hidden="true" className="size-4" />
        {t('rules.allowed', 'Permitido')}
      </p>
      <p className="mt-2 text-pretty text-[15px]/relaxed text-gray-200">{examples.allowed}</p>
    </div>
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold text-red-400">
        <X aria-hidden="true" className="size-4" />
        {t('rules.forbidden', 'Prohibido y sancionable')}
      </p>
      <p className="mt-2 text-pretty text-[15px]/relaxed text-gray-200">{examples.forbidden}</p>
    </div>

    {commands.length > 0 && (
      <div className="md:col-span-2">
        <p className="text-sm font-semibold text-gray-300">
          {t('rules.useful_commands', 'Comandos útiles')}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {commands.map((cmd) => (
            <button
              type="button"
              key={cmd}
              onClick={() => onCopyCommand(cmd)}
              aria-label={`${t('common.copy', 'Copiar')} ${cmd}`}
              className="hover:text-(--accent) focus-visible:outline-(--accent) bg-white/6 relative z-10 flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 font-mono text-[13px] text-gray-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {cmd}
              <Copy aria-hidden="true" className="size-3.5 text-gray-400" />
            </button>
          ))}
        </div>
      </div>
    )}
  </div>
);

const STAFF_BUTTON_CLASS =
  'focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-xl text-gray-300 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2';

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

/** A rule of the numbered list: the whole row opens its examples and commands. */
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
  const severity = getRuleSeverity(categoryName, rule.title, t);
  const displayTitle = language === LANG_EN && rule.title_en ? rule.title_en : rule.title;
  const displayContent = language === LANG_EN && rule.content_en ? rule.content_en : rule.content;
  const detailId = `rule-detail-${rule.id}`;

  return (
    <article className="rule-row group">
      <div className="relative flex flex-wrap items-start gap-x-6 gap-y-3 py-5 sm:flex-nowrap sm:items-center">
        <span
          aria-hidden="true"
          className={`w-16 shrink-0 text-3xl/none font-extrabold tabular-nums tracking-tighter transition-colors ${isExpanded ? 'text-(--accent)' : 'text-white/35 group-hover:text-white/60'}`}
        >
          {String(rule.globalIndex).padStart(2, '0')}
        </span>

        <div className="min-w-0 flex-1 max-sm:basis-full">
          <h3 className="text-balance text-lg/tight font-bold tracking-tight text-white sm:text-xl/tight">
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={detailId}
              onClick={onToggleExpand}
              className="group-hover:text-(--accent) focus-visible:after:outline-(--accent) cursor-pointer text-left transition-colors after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2"
            >
              {displayTitle}
            </button>
          </h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm font-medium text-gray-300">
            <span className="flex items-center gap-2">
              <CategoryIcon category={categoryName} size={16} />
              {t(`rules.categories.${categoryName.toLowerCase()}`, categoryName)}
            </span>
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: severity.color }}
              />
              {severity.label}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 max-sm:absolute max-sm:right-0 max-sm:top-3">
          {isStaff && (
            <div className="relative z-10 flex">
              <button
                aria-label={t('common.edit', 'Editar')}
                type="button"
                onClick={() => onEdit(rule)}
                className={`${STAFF_BUTTON_CLASS} hover:text-white`}
              >
                <Edit2 aria-hidden="true" className="size-4" />
              </button>
              <button
                aria-label={t('common.delete', 'Eliminar')}
                type="button"
                onClick={() => onDelete(rule.id)}
                className={`${STAFF_BUTTON_CLASS} hover:text-red-400`}
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </button>
            </div>
          )}
          <span
            aria-hidden="true"
            className="group-hover:text-(--accent) flex size-11 items-center justify-center text-gray-300 transition-colors"
          >
            <ChevronDown
              className={`size-5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </span>
        </div>
      </div>

      <div id={detailId}>
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <p className="sm:pl-22 max-w-[90ch] text-pretty pb-6 text-base/relaxed text-gray-200">
                {displayContent}
              </p>
              <RuleExpandedContent
                examples={getRuleExamples(categoryName, rule.title, language)}
                commands={getRuleCommands(categoryName)}
                t={t}
                onCopyCommand={onCopyCommand}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </article>
  );
};
