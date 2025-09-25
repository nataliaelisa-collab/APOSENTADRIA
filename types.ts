export enum Gender {
  Male = 'male',
  Female = 'female',
}

export enum Role {
  Administrative = 'administrative',
  Teacher = 'teacher',
}

export enum DisabilityDegree {
  None = 'none',
  Grave = 'grave',
  Moderada = 'moderada',
  Leve = 'leve',
}

export interface UserData {
  gender: Gender;
  role: Role;
  birthDate: string;
  entryDate: string;
  entryDatePre1998: boolean;
  contributionDays_2020: number;
  contributionDays_today: number;
  hasAveragedTime: boolean;
  averagedTimeInDays?: number;
  averagedTimeIncluded?: boolean;
  disabilityDegree: DisabilityDegree;
}

export interface RequirementStatus {
  label: string;
  required: string;
  current: string;
  met: boolean;
  missing?: string;
  currentValue?: number;
  requiredValue?: number;
}

export interface RuleResult {
  ruleName: string;
  eligible: boolean;
  eligibilityDate?: string;
  remuneration: string;
  requirements: RequirementStatus[];
  description: string;
  overallProgress?: number;
  projectedEligibilityDate?: string;
  projectedDateObject?: Date;
}

export interface AnalysisResult {
  userName?: string;
  calculatedOn: string;
  rules: RuleResult[];
}