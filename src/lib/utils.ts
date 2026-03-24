import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date));
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export const ROLES: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  PHARMACIEN: 'Pharmacien',
  VENDEUR: 'Vendeur',
  CAISSIER: 'Caissier',
  USER: 'Utilisateur',
};

export const STATUTS: Record<string, string> = {
  EN_ATTENTE: 'En attente',
  ACTIF: 'Actif',
  INVALIDE: 'Invalide',
};

export const STATUT_PRESCRIPTION: Record<string, { label: string; color: string }> = {
  EN_ATTENTE: { label: 'En attente', color: 'bg-[var(--warning-bg)] text-[var(--warning)] ring-1 ring-inset ring-[var(--warning)]/20' },
  DELIVREE: { label: 'Délivrée', color: 'bg-[var(--success-bg)] text-[var(--success)] ring-1 ring-inset ring-[var(--success)]/20' },
  ANNULEE: { label: 'Annulée', color: 'bg-[var(--danger-bg)] text-[var(--danger)] ring-1 ring-inset ring-[var(--danger)]/20' },
};
