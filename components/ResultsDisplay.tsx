import React from 'react';
import { AnalysisResult } from '../types';
import RuleCard from './RuleCard';

interface ResultsDisplayProps {
  result: AnalysisResult;
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result }) => {
  const eligibleRules = result.rules.filter(r => r.eligible);
  const notEligibleRules = result.rules.filter(r => !r.eligible);

  // For eligible rules, "most advantageous" is by remuneration type
  const getRemunerationRank = (remuneration: string) => {
      if (remuneration.toLowerCase().includes('integralidade')) return 1;
      return 2;
  }
  const sortedEligibleRules = [...eligibleRules].sort((a, b) => getRemunerationRank(a.remuneration) - getRemunerationRank(b.remuneration));

  // For non-eligible rules, "closest" is the one with the soonest projected date.
  // This is ONLY calculated if there are NO eligible rules.
  let closestRuleName: string | null = null;
  if (eligibleRules.length === 0 && notEligibleRules.length > 0) {
    const rulesWithDates = notEligibleRules.filter(r => r.projectedDateObject);
    if (rulesWithDates.length > 0) {
      // Sort by the soonest date first
      const sortedByDate = rulesWithDates.sort((a, b) => a.projectedDateObject!.getTime() - b.projectedDateObject!.getTime());
      closestRuleName = sortedByDate[0].ruleName;
    } else {
      // Fallback to overall progress if no dates are available for some reason
      const sortedByProgress = [...notEligibleRules].sort((a, b) => (b.overallProgress ?? 0) - (a.overallProgress ?? 0));
      if (sortedByProgress.length > 0 && (sortedByProgress[0].overallProgress ?? 0) > 0) {
          closestRuleName = sortedByProgress[0].ruleName;
      }
    }
  }

  // This variable is passed to the card to show the "MAIS PRÓXIMA" badge
  const mostAdvantageousNotEligibleRuleName = closestRuleName;

  return (
    <div className="space-y-8">
      <div className="text-center p-4 bg-slate-100 rounded-lg border">
        <h2 className="text-2xl font-bold text-slate-800">Resultado da Simulação</h2>
        <p className="text-slate-600">Calculado em: {result.calculatedOn}</p>
      </div>
      
      {eligibleRules.length > 0 && (
        <div className="p-4 bg-teal-50 border-l-4 border-teal-500 rounded-r-lg shadow-sm">
            <div className="flex">
                <div className="flex-shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-teal-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v.01M12 12v4m0 4v1m-4-8.25c.621 0 1.222.056 1.78.156M12 18.75c-5.116 0-9.25-4.134-9.25-9.25S6.884.25 12 .25s9.25 4.134 9.25 9.25-4.134 9.25-9.25 9.25z" />
                    </svg>
                </div>
                <div className="ml-3">
                    <h3 className="text-lg font-semibold text-teal-800">Direito ao Abono de Permanência!</h3>
                    <div className="mt-2 text-sm text-teal-700">
                        <p>
                            Como você já preenche os requisitos para se aposentar em pelo menos uma regra, você tem direito a receber o <strong>Abono de Permanência</strong> se optar por continuar trabalhando. Este benefício corresponde ao valor da sua contribuição previdenciária.
                        </p>
                    </div>
                </div>
            </div>
        </div>
      )}

      {sortedEligibleRules.length > 0 && (
        <div>
            <h3 className="text-xl font-semibold mb-4 pb-2 border-b-2 border-green-500 text-green-700">🎉 Parabéns! Você já possui direito à aposentadoria pelas seguintes regras:</h3>
            <div className="space-y-6">
                {sortedEligibleRules.map((rule, index) => <RuleCard key={rule.ruleName} rule={rule} isMostAdvantageous={index === 0} />)}
            </div>
        </div>
      )}

      {notEligibleRules.length > 0 && (
        <div>
            <h3 className="text-xl font-semibold mb-4 pb-2 border-b-2 border-orange-500 text-orange-700">🔍 Análise das demais regras (requisitos ainda não cumpridos):</h3>
            <div className="space-y-6">
                {notEligibleRules.map(rule => <RuleCard key={rule.ruleName} rule={rule} isMostAdvantageous={rule.ruleName === mostAdvantageousNotEligibleRuleName} />)}
            </div>
        </div>
      )}
    </div>
  );
};

export default ResultsDisplay;