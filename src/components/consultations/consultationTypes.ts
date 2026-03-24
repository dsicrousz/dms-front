import { Stethoscope, SmilePlus, HeartHandshake } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type TypeConsultation = 'MEDICALE' | 'DENTAIRE' | 'PSYCHO_SOCIALE';

export interface ConsultationTypeConfig {
  value: TypeConsultation;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  gradient: string;
  color: string;
  bg: string;
  border: string;
}

export const CONSULTATION_TYPES: ConsultationTypeConfig[] = [
  {
    value: 'MEDICALE',
    label: 'Consultation Médicale',
    shortLabel: 'Médicale',
    description: 'Consultation médicale générale avec examen clinique, signes vitaux et diagnostic.',
    icon: Stethoscope,
    gradient: 'from-blue-500 to-indigo-600',
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-950/20',
    border: 'border-blue-200 dark:border-blue-800/40',
  },
  {
    value: 'DENTAIRE',
    label: 'Consultation Dentaire',
    shortLabel: 'Dentaire',
    description: 'Consultation dentaire avec examen bucco-dentaire, soins et traitements dentaires.',
    icon: SmilePlus,
    gradient: 'from-emerald-500 to-teal-600',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/20',
    border: 'border-emerald-200 dark:border-emerald-800/40',
  },
  {
    value: 'PSYCHO_SOCIALE',
    label: 'Consultation Psycho-sociale',
    shortLabel: 'Psycho-sociale',
    description: 'Accompagnement psycho-social, évaluation du bien-être et orientation.',
    icon: HeartHandshake,
    gradient: 'from-violet-500 to-purple-600',
    color: 'text-violet-600 dark:text-violet-400',
    bg: 'bg-violet-50 dark:bg-violet-950/20',
    border: 'border-violet-200 dark:border-violet-800/40',
  },
];

export function getTypeConfig(type: TypeConsultation | string): ConsultationTypeConfig {
  return CONSULTATION_TYPES.find(ct => ct.value === type) ?? CONSULTATION_TYPES[0];
}
