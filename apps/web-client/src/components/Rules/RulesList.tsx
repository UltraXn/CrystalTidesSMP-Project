import React from 'react';
import { LoadingRegion, RuleBones } from '../Skeletons/SkeletonBlocks';
import type { ProcessedRule, TranslateFn } from './rulesData';
import { RuleCard } from './RuleCard';

export interface RulesListProps {
  loading: boolean;
  rules: ProcessedRule[];
  expandedRuleId: number | null;
  isStaff: boolean;
  language: string;
  onToggleExpand: (id: number) => void;
  onEdit: (rule: ProcessedRule) => void;
  onDelete: (id: number) => void;
  onCopyCommand: (cmd: string) => void;
  t: TranslateFn;
}

export const RulesList: React.FC<Readonly<RulesListProps>> = ({
  loading,
  rules,
  expandedRuleId,
  isStaff,
  language,
  onToggleExpand,
  onEdit,
  onDelete,
  onCopyCommand,
  t,
}) => {
  if (loading) {
    return (
      <LoadingRegion label={t('rules.loading')}>
        <RuleBones />
      </LoadingRegion>
    );
  }

  if (rules.length === 0) {
    return (
      <div className="text-pretty border-y border-white/10 py-16 text-center text-lg text-gray-300">
        {t('rules.no_results', 'No se encontraron normas para tu búsqueda.')}
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 divide-y divide-white/10 border-y border-white/10 text-left">
      {rules.map((rule) => (
        <RuleCard
          key={rule.id}
          rule={rule}
          isExpanded={expandedRuleId === rule.id}
          isStaff={isStaff}
          language={language}
          onToggleExpand={() => onToggleExpand(rule.id)}
          onEdit={onEdit}
          onDelete={onDelete}
          onCopyCommand={onCopyCommand}
          t={t}
        />
      ))}
    </div>
  );
};
