import { UserData, AnalysisResult, RuleResult, RequirementStatus, Gender, Role, DisabilityDegree } from '../types';
import {
  MIN_CONTRIBUTION,
  PERMANENT_RULE_MIN_CONTRIBUTION,
  MIN_AGE_TOLL,
  MIN_AGE_POINTS,
  MIN_AGE_PERMANENT,
  MIN_AGE_COMPULSORY,
  MIN_PUBLIC_SERVICE_DAYS,
  MIN_ROLE_SERVICE_DAYS,
  REFORM_DATE_2020,
  EC41_DATE,
  POINTS_TABLE,
  MIN_CONTRIBUTIONS_DISABLED_RULE,
  MIN_AGE_DISABLED,
  MIN_CONTRIBUTION_DISABLED
} from '../constants';

// --- HELPER FUNCTIONS ---
const Y = 365.25;

const parseDate = (dateStr: string): Date => {
  if (!dateStr) throw new Error("Uma data obrigatória não foi fornecida.");
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) throw new Error(`Data inválida: ${dateStr}`);
  return new Date(year, month - 1, day);
};

const daysBetween = (date1: Date, date2: Date): number => {
    return Math.round((date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24));
};

const formatDays = (totalDays: number): string => {
    if (totalDays <= 0) return "0 dias";
    const years = Math.floor(totalDays / Y);
    const months = Math.floor((totalDays % Y) / (Y / 12));
    const days = Math.round(totalDays % (Y / 12));
    let result = '';
    if (years > 0) result += `${years} ano${years > 1 ? 's' : ''}`;
    if (months > 0) result += `${result ? ', ' : ''}${months} m${months > 1 ? 'eses' : 'ês'}`;
    if (days > 0) result += `${result ? ' e ' : ''}${days} dia${days > 1 ? 's' : ''}`;
    return result || '0 dias';
};

const getRequiredPoints = (key: string, year: number): number => {
    const table = POINTS_TABLE[key];
    const years = Object.keys(table).map(Number).sort();
    for (const y of years) {
        if (year <= y) return table[y];
    }
    return table[years[years.length - 1]];
};

const createRequirementStatus = (
    label: string,
    required: string,
    current: string,
    met: boolean,
    currentValue?: number,
    requiredValue?: number,
): RequirementStatus => {
    const status: RequirementStatus = { label, required, current, met, currentValue, requiredValue };
    if (!met && requiredValue && currentValue !== undefined && requiredValue > currentValue) {
        if (label.toLowerCase().includes('ponto')) {
            const missingPoints = requiredValue - currentValue;
            status.missing = `${missingPoints.toFixed(2)} pontos`;
        } else {
            status.missing = formatDays(Math.ceil(requiredValue - currentValue));
        }
    }
    return status;
};

const calculateOverallProgress = (requirements: RequirementStatus[]): number => {
    const requirementsWithProgress = requirements.filter(
      r => !r.met && typeof r.currentValue !== 'undefined' && typeof r.requiredValue !== 'undefined' && r.requiredValue > 0
    );
    if (requirementsWithProgress.length === 0) return 100;

    const totalProgress = requirementsWithProgress.reduce((acc, req) => {
        const progress = (req.currentValue! / req.requiredValue!) * 100;
        return acc + Math.min(progress, 100);
    }, 0);
    return totalProgress / requirementsWithProgress.length;
}

// --- PROJECTION ENGINE ---
const projectEligibilityDate = (
    checkerFunction: (data: UserData, date: Date, age: number, contribution: number, contribution2020?: number) => RuleResult,
    data: UserData,
    initialAge: number,
    initialContribution: number,
    initialContribution2020?: number,
): Date | null => {
    let projectedDate = new Date();
    let projectedAge = initialAge;
    let projectedContribution = initialContribution;
    const maxProjectionYears = 40; // Safety break

    for (let i = 0; i < maxProjectionYears * Y; i++) {
        projectedDate.setDate(projectedDate.getDate() + 1);
        projectedAge++;
        projectedContribution++;
        
        const result = checkerFunction(data, projectedDate, projectedAge, projectedContribution, initialContribution2020);
        if (result.eligible) {
            return projectedDate;
        }
    }
    return null;
};

// --- RULE CHECKERS ---

function checkTransitionPointsRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number): RuleResult {
    const key = `${data.role === Role.Teacher ? 'teacher_' : ''}${data.gender}`;
    const minContribution = MIN_CONTRIBUTION[key as keyof typeof MIN_CONTRIBUTION];
    
    const originalMinAgeYears = MIN_AGE_POINTS[key as keyof typeof MIN_AGE_POINTS];
    let minAgeDays = originalMinAgeYears * Y;
    let ageRequirementLabel = `${originalMinAgeYears} anos`;

    if (data.entryDatePre1998) {
        // The age reduction applies for each day of contribution that exceeds the required time.
        const extraContributionDays = Math.max(0, contributionDaysToday - minContribution);
        minAgeDays = Math.max(0, minAgeDays - extraContributionDays);
        ageRequirementLabel += ' (com possível redução)';
    }

    const requiredPoints = getRequiredPoints(key, today.getFullYear());
    
    const ageInYearsToday = ageInDaysToday / Y;
    const contributionInYearsToday = contributionDaysToday / Y;
    const currentPoints = ageInYearsToday + contributionInYearsToday;

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Idade Mínima', ageRequirementLabel, formatDays(ageInDaysToday), ageInDaysToday >= minAgeDays, ageInDaysToday, minAgeDays),
        createRequirementStatus('Tempo de Contribuição Mínimo', formatDays(minContribution), formatDays(contributionDaysToday), contributionDaysToday >= minContribution, contributionDaysToday, minContribution),
        createRequirementStatus('Pontuação Mínima', `${requiredPoints} pontos`, `${currentPoints.toFixed(2)} pontos`, currentPoints >= requiredPoints, currentPoints, requiredPoints),
        { label: 'Tempo de Serviço Público', required: '10 anos', current: 'Assumido como cumprido', met: true },
        { label: 'Tempo no Cargo', required: '5 anos', current: 'Assumido como cumprido', met: true },
    ];

    const allMet = requirements.every(r => r.met);
    const remuneration = new Date(data.entryDate) <= EC41_DATE ? 'Integralidade e Paridade' : 'Média das contribuições';

    return {
        ruleName: 'Regra de Transição por Pontos',
        description: 'Soma da idade e do tempo de contribuição, com requisitos mínimos de idade e contribuição.',
        eligible: allMet,
        remuneration,
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}


function checkTransitionTollRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number, contributionDays2020: number): RuleResult {
    const key = `${data.role === Role.Teacher ? 'teacher_' : ''}${data.gender}`;
    const minContribution = MIN_CONTRIBUTION[key as keyof typeof MIN_CONTRIBUTION];
    let minAgeYears = MIN_AGE_TOLL[key as keyof typeof MIN_AGE_TOLL];
    let minAgeDays = minAgeYears * Y;

    const contributionMissingOnReform = Math.max(0, minContribution - contributionDays2020);
    const toll = contributionMissingOnReform * 0.5;
    const totalRequiredContribution = minContribution + toll;

    if (data.entryDatePre1998) {
        // The age reduction applies for each day of contribution that exceeds the total required time (base + toll).
        const extraContributionDays = Math.max(0, contributionDaysToday - totalRequiredContribution);
        minAgeDays = Math.max(0, minAgeDays - extraContributionDays);
        minAgeYears = minAgeDays / Y;
    }

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Idade Mínima', `${MIN_AGE_TOLL[key as keyof typeof MIN_AGE_TOLL]} anos${data.entryDatePre1998 ? ' (com possível redução)' : ''}`, formatDays(ageInDaysToday), ageInDaysToday >= minAgeDays, ageInDaysToday, minAgeDays),
        createRequirementStatus('Tempo de Contribuição + Pedágio', formatDays(totalRequiredContribution), formatDays(contributionDaysToday), contributionDaysToday >= totalRequiredContribution, contributionDaysToday, totalRequiredContribution),
        { label: 'Tempo de Serviço Público', required: '10 anos', current: 'Assumido como cumprido', met: true },
        { label: 'Tempo no Cargo', required: '5 anos', current: 'Assumido como cumprido', met: true },
    ];
    
    const allMet = requirements.every(r => r.met);
    const remuneration = new Date(data.entryDate) <= EC41_DATE ? 'Integralidade e Paridade' : 'Média das contribuições';

    return {
        ruleName: 'Regra de Transição com Pedágio de 50%',
        description: 'Cumprir o tempo de contribuição que faltava em 15/09/2020, acrescido de um pedágio de 50%.',
        eligible: allMet,
        remuneration,
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}


function checkPermanentRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number): RuleResult {
    const key = `${data.role === Role.Teacher ? 'teacher_' : ''}${data.gender}`;
    const minAge = MIN_AGE_PERMANENT[key as keyof typeof MIN_AGE_PERMANENT];
    const minContribution = PERMANENT_RULE_MIN_CONTRIBUTION;

    const ageInYearsToday = ageInDaysToday / Y;

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Idade Mínima', `${minAge} anos`, formatDays(ageInYearsToday), ageInYearsToday >= minAge, ageInDaysToday, minAge * Y),
        createRequirementStatus('Tempo de Contribuição Mínimo', formatDays(minContribution), formatDays(contributionDaysToday), contributionDaysToday >= minContribution, contributionDaysToday, minContribution),
        { label: 'Tempo de Serviço Público', required: '10 anos', current: 'Assumido como cumprido', met: true },
        { label: 'Tempo no Cargo', required: '5 anos', current: 'Assumido como cumprido', met: true },
    ];

    const allMet = requirements.every(r => r.met);
    
    return {
        ruleName: 'Regra Permanente',
        description: 'Para quem ingressou no serviço público após 15/09/2020 ou para quem não se enquadra nas regras de transição.',
        eligible: allMet,
        remuneration: 'Média das contribuições',
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}

function checkCompulsoryRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number): RuleResult {
    const minAgeDays = MIN_AGE_COMPULSORY * Y;
    const ageInYearsToday = ageInDaysToday / Y;
    const eligible = ageInYearsToday >= MIN_AGE_COMPULSORY;

    const contributionInYears = contributionDaysToday / Y;
    let remuneration: string;

    if (contributionInYears < 20) {
        remuneration = 'Proporcional à média das contribuições';
    } else {
        const yearsOver20 = Math.floor(contributionInYears - 20);
        const percentage = 60 + (yearsOver20 * 2);
        const finalPercentage = Math.min(100, percentage);
        remuneration = `Média das contribuições (${finalPercentage}%)`;
    }

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Idade Mínima', `${MIN_AGE_COMPULSORY} anos`, formatDays(ageInDaysToday), eligible, ageInDaysToday, minAgeDays),
    ];

    return {
        ruleName: 'Aposentadoria Compulsória',
        description: 'Ocorre obrigatoriamente aos 75 anos. O benefício é calculado com base na média das contribuições e no tempo total de serviço.',
        eligible,
        remuneration,
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}

function checkDisabledContributionRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number): RuleResult {
    // This check is a safeguard, should not be called if no disability
    if (!data.disabilityDegree || data.disabilityDegree === DisabilityDegree.None) {
        return { eligible: false } as RuleResult; 
    }
    
    const genderKey = data.gender as keyof typeof MIN_CONTRIBUTION_DISABLED['grave'];
    const degreeKey = data.disabilityDegree as 'grave' | 'moderada' | 'leve';
    
    const minContribution = MIN_CONTRIBUTION_DISABLED[degreeKey][genderKey];

    const contributionInYears = contributionDaysToday / Y;
    // Calculation: 70% + 1% per group of 12 contributions (per year), limited to a total of 100%
    const remunerationPercentage = Math.min(100, 70 + Math.floor(contributionInYears));
    const remuneration = `Média das contribuições (${remunerationPercentage}%)`;

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Tempo de Contribuição (conforme grau)', formatDays(minContribution), formatDays(contributionDaysToday), contributionDaysToday >= minContribution, contributionDaysToday, minContribution),
        createRequirementStatus('Total de Contribuições Mínimas (180)', formatDays(MIN_CONTRIBUTIONS_DISABLED_RULE), formatDays(contributionDaysToday), contributionDaysToday >= MIN_CONTRIBUTIONS_DISABLED_RULE, contributionDaysToday, MIN_CONTRIBUTIONS_DISABLED_RULE),
        { label: 'Tempo de Serviço Público', required: '10 anos', current: 'Assumido como cumprido', met: true },
        { label: 'Tempo no Cargo', required: '5 anos', current: 'Assumido como cumprido', met: true },
    ];

    const allMet = requirements.every(r => r.met);
    const degreeName = degreeKey.charAt(0).toUpperCase() + degreeKey.slice(1);

    return {
        ruleName: `Aposentadoria da Pessoa com Deficiência (Contribuição - Grau ${degreeName})`,
        description: 'Regra da LC 142/2013, com tempo de contribuição reduzido conforme o grau da deficiência.',
        eligible: allMet,
        remuneration,
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}

function checkDisabledAgeRule(data: UserData, today: Date, ageInDaysToday: number, contributionDaysToday: number): RuleResult {
    const genderKey = data.gender as keyof typeof MIN_AGE_DISABLED;
    const minAge = MIN_AGE_DISABLED[genderKey];
    const minAgeDays = minAge * Y;

    const requirements: RequirementStatus[] = [
        createRequirementStatus('Idade Mínima', `${minAge} anos`, formatDays(ageInDaysToday), ageInDaysToday >= minAgeDays, ageInDaysToday, minAgeDays),
        createRequirementStatus('Total de Contribuições Mínimas (180)', formatDays(MIN_CONTRIBUTIONS_DISABLED_RULE), formatDays(contributionDaysToday), contributionDaysToday >= MIN_CONTRIBUTIONS_DISABLED_RULE, contributionDaysToday, MIN_CONTRIBUTIONS_DISABLED_RULE),
        { label: 'Tempo de Serviço Público', required: '10 anos', current: 'Assumido como cumprido', met: true },
        { label: 'Tempo no Cargo', required: '5 anos', current: 'Assumido como cumprido', met: true },
    ];

    const allMet = requirements.every(r => r.met);
    
    return {
        ruleName: 'Aposentadoria da Pessoa com Deficiência (Idade)',
        description: 'Regra alternativa por idade para servidores com deficiência, baseada na LC 142/2013.',
        eligible: allMet,
        remuneration: '100% da média (80% maiores salários)',
        requirements,
        overallProgress: calculateOverallProgress(requirements),
    };
}


// --- MAIN ORCHESTRATOR ---
export const analyzeRetirement = (data: UserData): AnalysisResult => {
    const today = new Date();
    const birthDate = parseDate(data.birthDate);
    const entryDate = parseDate(data.entryDate);

    if (birthDate > today || entryDate > today || birthDate > entryDate) {
        throw new Error("As datas fornecidas são inválidas. Verifique a data de nascimento e de ingresso.");
    }
    
    let processedContribution2020 = data.contributionDays_2020;
    let contributionDaysUpToToday = data.contributionDays_today;

    // If 'contribution today' is empty/zero, calculate it automatically based on entry date relative to TODAY.
    if (!contributionDaysUpToToday || contributionDaysUpToToday <= 0) {
        if (processedContribution2020 > 0) {
            const daysSinceReform = daysBetween(REFORM_DATE_2020, today);
            contributionDaysUpToToday = processedContribution2020 + daysSinceReform;
        } else {
            contributionDaysUpToToday = Math.max(0, daysBetween(entryDate, today));
            if (entryDate < REFORM_DATE_2020) {
                processedContribution2020 = Math.max(0, daysBetween(entryDate, REFORM_DATE_2020));
            } else {
                processedContribution2020 = 0;
            }
        }
    }

    if (data.hasAveragedTime && data.averagedTimeInDays && !data.averagedTimeIncluded) {
        processedContribution2020 += data.averagedTimeInDays;
        contributionDaysUpToToday += data.averagedTimeInDays;
    }

    const ageInDaysToday = daysBetween(birthDate, today);
    
    const rulesCalculations = [];

    // For those who entered before the reform
    if (entryDate <= REFORM_DATE_2020) {
        rulesCalculations.push({
            checker: (d: UserData, t: Date, age: number, contrib: number) => checkTransitionPointsRule(d, t, age, contrib),
            args: [data, today, ageInDaysToday, contributionDaysUpToToday]
        });
        rulesCalculations.push({
            checker: (d: UserData, t: Date, age: number, contrib: number, contrib2020: number) => checkTransitionTollRule(d, t, age, contrib, contrib2020),
            args: [data, today, ageInDaysToday, contributionDaysUpToToday, processedContribution2020]
        });
    }
    
    // Permanent rule is always an option
    rulesCalculations.push({
        checker: (d: UserData, t: Date, age: number, contrib: number) => checkPermanentRule(d, t, age, contrib),
        args: [data, today, ageInDaysToday, contributionDaysUpToToday]
    });

    // Rules for servants with disabilities
    if (data.disabilityDegree && data.disabilityDegree !== DisabilityDegree.None) {
        rulesCalculations.push({
            checker: (d: UserData, t: Date, age: number, contrib: number) => checkDisabledContributionRule(d, t, age, contrib),
            args: [data, today, ageInDaysToday, contributionDaysUpToToday]
        });
        rulesCalculations.push({
            checker: (d: UserData, t: Date, age: number, contrib: number) => checkDisabledAgeRule(d, t, age, contrib),
            args: [data, today, ageInDaysToday, contributionDaysUpToToday]
        });
    }
    
    const rules: RuleResult[] = rulesCalculations.map(({ checker, args }) => {
        const result = checker(...args);
        if (!result.eligible) {
             const projectedDate = projectEligibilityDate(
                checker, 
                data, 
                ageInDaysToday, 
                contributionDaysUpToToday, 
                processedContribution2020
            );

            if (projectedDate) {
                result.projectedEligibilityDate = projectedDate.toLocaleDateString('pt-BR', { year: 'numeric', month: 'long', day: 'numeric' });
                result.projectedDateObject = projectedDate;

                // If this is the points rule, update the required points to the value of the projected year
                if (result.ruleName === 'Regra de Transição por Pontos') {
                    const projectedYear = projectedDate.getFullYear();
                    const key = `${data.role === Role.Teacher ? 'teacher_' : ''}${data.gender}`;
                    const requiredPointsInFuture = getRequiredPoints(key, projectedYear);
                    const pointsRequirement = result.requirements.find(r => r.label.toLowerCase().includes('pontuação mínima'));

                    if (pointsRequirement && pointsRequirement.requiredValue !== requiredPointsInFuture) {
                        pointsRequirement.required = `${requiredPointsInFuture} pontos (em ${projectedYear})`;
                        pointsRequirement.requiredValue = requiredPointsInFuture;

                        // Recalculate 'missing' based on the new future requirement
                        if (typeof pointsRequirement.currentValue !== 'undefined') {
                            const missingPoints = requiredPointsInFuture - pointsRequirement.currentValue;
                            if (missingPoints > 0) {
                                pointsRequirement.missing = `${missingPoints.toFixed(2)} pontos`;
                            } else {
                                delete pointsRequirement.missing;
                            }
                        }
                    }
                }
            } else {
                result.projectedEligibilityDate = "Projeção superior a 40 anos.";
            }
        }
        return result;
    });

    // Add Compulsory Retirement Rule
    const compulsoryRule = checkCompulsoryRule(data, today, ageInDaysToday, contributionDaysUpToToday);
    if (!compulsoryRule.eligible) {
        const daysTo75 = (MIN_AGE_COMPULSORY * Y) - ageInDaysToday;
        const projectedDate = new Date(today.getTime());
        projectedDate.setDate(projectedDate.getDate() + Math.ceil(daysTo75));
        compulsoryRule.projectedEligibilityDate = projectedDate.toLocaleDateString('pt-BR', { year: 'numeric', month: 'long', day: 'numeric' });
        compulsoryRule.projectedDateObject = projectedDate;
    }
    rules.push(compulsoryRule);


    return {
        calculatedOn: today.toLocaleDateString('pt-BR'),
        rules: rules.sort((a, b) => (a.eligible === b.eligible ? 0 : a.eligible ? -1 : 1)),
    };
};