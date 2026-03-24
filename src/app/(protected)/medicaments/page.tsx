'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  FlaskConical, Plus, Pencil, Trash2, ChevronLeft, ChevronRight, Filter,
  Package, AlertTriangle, Pill, ClipboardList, ShieldCheck, Eye,
  LayoutGrid, List, Tag, DollarSign, Layers, FileText,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

const FORMES = [
  'COMPRIME', 'GELULE', 'CAPSULE', 'INJECTABLE', 'SIROP', 'SUSPENSION',
  'POMMADE', 'CREME', 'COLLYRE', 'SPRAY', 'SACHET', 'FLACON',
  'AMPOULE', 'PERFUSION', 'GOUTTES', 'POUDRE', 'SUPPOSITOIRE', 'PATCH', 'GEL', 'AUTRE',
] as const;

type Forme = typeof FORMES[number];

interface Medicament {
  id: number;
  dci: string;
  nomCommercial?: string;
  dosage?: string;
  forme: Forme;
  categorieTherapeutique: string;
  description?: string;
  voieAdministration?: string;
  conditionnement?: string;
  stockMaximal?: number;
  estStupefiant: boolean;
  estFrigorigene: boolean;
  niveauCase: boolean;
  niveauPoste: boolean;
  niveauCentre: boolean;
  niveauCHR: boolean;
  niveauCHN: boolean;
  prixVente?: number;
  stockActuel: number;
  stockMinimal: number;
  stockSecurite: number;
  isPrescriptionRequired: boolean;
  actif: boolean;
}

interface PaginatedResult {
  data: Medicament[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

type FormValues = Omit<Medicament, 'id' | 'stockActuel' | 'actif'>;
type ViewMode = 'list' | 'card';

// ── Helpers ────────────────────────────────────────────────────────────────────

const FORME_LABELS: Record<Forme, string> = {
  COMPRIME: 'Comprimé', GELULE: 'Gélule', CAPSULE: 'Capsule',
  INJECTABLE: 'Injectable', SIROP: 'Sirop', SUSPENSION: 'Suspension',
  POMMADE: 'Pommade', CREME: 'Crème', COLLYRE: 'Collyre',
  SPRAY: 'Spray', SACHET: 'Sachet', FLACON: 'Flacon',
  AMPOULE: 'Ampoule', PERFUSION: 'Perfusion', GOUTTES: 'Gouttes',
  POUDRE: 'Poudre', SUPPOSITOIRE: 'Suppositoire', PATCH: 'Patch',
  GEL: 'Gel', AUTRE: 'Autre',
};

const NIVEAU_LABELS = [
  { key: 'niveauCase', label: 'Case' },
  { key: 'niveauPoste', label: 'Poste' },
  { key: 'niveauCentre', label: 'Centre' },
  { key: 'niveauCHR', label: 'CHR' },
  { key: 'niveauCHN', label: 'CHN' },
] as const;

const FORME_COLORS: Record<string, string> = {
  COMPRIME: 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40',
  GELULE: 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/40',
  INJECTABLE: 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/40',
  SIROP: 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40',
  POMMADE: 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40',
};

const defaultFormeColor = 'bg-gray-50 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-800/40';

function StockIndicator({ actuel, minimal, securite }: { actuel: number; minimal: number; securite: number }) {
  const max = Math.max(actuel, minimal * 2, 1);
  const pct = Math.min((actuel / max) * 100, 100);
  const color = actuel === 0 ? 'bg-red-500' : actuel <= securite ? 'bg-red-400' : actuel <= minimal ? 'bg-amber-400' : 'bg-emerald-400';
  const textColor = actuel === 0 ? 'text-red-500' : actuel <= securite ? 'text-red-400' : actuel <= minimal ? 'text-amber-500' : 'text-emerald-500';
  return (
    <div className="flex items-center gap-2">
      <span className={cn('text-sm font-bold tabular-nums', textColor)}>{actuel}</span>
      <div className="w-16 h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ── Form Modal ─────────────────────────────────────────────────────────────────

function MedicamentModal({
  med,
  categories,
  onClose,
}: {
  med?: Medicament | null;
  categories: string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const isEdit = !!med;

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    defaultValues: med
      ? {
          dci: med.dci,
          nomCommercial: med.nomCommercial ?? '',
          dosage: med.dosage ?? '',
          forme: med.forme,
          categorieTherapeutique: med.categorieTherapeutique,
          description: med.description ?? '',
          voieAdministration: med.voieAdministration ?? '',
          conditionnement: med.conditionnement ?? '',
          stockMaximal: med.stockMaximal,
          estStupefiant: med.estStupefiant,
          estFrigorigene: med.estFrigorigene,
          niveauCase: med.niveauCase,
          niveauPoste: med.niveauPoste,
          niveauCentre: med.niveauCentre,
          niveauCHR: med.niveauCHR,
          niveauCHN: med.niveauCHN,
          prixVente: med.prixVente,
          stockMinimal: med.stockMinimal,
          stockSecurite: med.stockSecurite,
          isPrescriptionRequired: med.isPrescriptionRequired,
        }
      : {
          forme: 'COMPRIME',
          estStupefiant: false, estFrigorigene: false,
          niveauCase: false, niveauPoste: true, niveauCentre: true, niveauCHR: true, niveauCHN: true,
          stockMinimal: 10, stockSecurite: 5,
          isPrescriptionRequired: true,
        },
  });

  const mutation = useMutation({
    mutationFn: (data: Partial<FormValues>) =>
      isEdit
        ? api.patch(`/medicaments/${med!.id}`, data)
        : api.post('/medicaments', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicaments'] });
      qc.invalidateQueries({ queryKey: ['medicament-categories'] });
      toast.success(isEdit ? 'Médicament modifié' : 'Médicament ajouté', isEdit ? 'Les modifications ont été enregistrées.' : 'Le médicament a été ajouté au catalogue.');
      onClose();
    },
  });

  function onSubmit(data: FormValues) {
    const payload = {
      ...data,
      prixVente: data.prixVente ? Number(data.prixVente) : undefined,
      stockMinimal: Number(data.stockMinimal),
      stockSecurite: Number(data.stockSecurite),
      stockMaximal: data.stockMaximal ? Number(data.stockMaximal) : undefined,
    };
    mutation.mutate(payload);
  }

  const inputCls = 'w-full px-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

  return (
    <Modal open onClose={onClose} title={isEdit ? 'Modifier le médicament' : 'Ajouter un médicament'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {mutation.error && (
          <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
            <AlertTriangle size={14} />{getErrorMessage(mutation.error)}
          </div>
        )}

        {/* Section: Identification */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Pill size={12} /> Identification</p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="col-span-2 md:col-span-1">
              <label className={labelCls}>DCI *</label>
              <input {...register('dci', { required: 'Requis' })} className={cn(inputCls, errors.dci && 'border-[var(--danger)]')} placeholder="Ex: Amoxicilline" />
              {errors.dci && <p className="text-xs text-[var(--danger)] mt-1">{errors.dci.message}</p>}
            </div>
            <div className="col-span-2 md:col-span-1">
              <label className={labelCls}>Nom commercial</label>
              <input {...register('nomCommercial')} className={inputCls} placeholder="Ex: Clamoxyl" />
            </div>
            <div>
              <label className={labelCls}>Dosage</label>
              <input {...register('dosage')} className={inputCls} placeholder="Ex: 500mg" />
            </div>
            <div>
              <label className={labelCls}>Forme *</label>
              <select {...register('forme', { required: true })} className={inputCls}>
                {FORMES.map((f) => <option key={f} value={f}>{FORME_LABELS[f]}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Section: Classification */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Tag size={12} /> Classification</p>
          <div className="pt-2 space-y-4">
            <div>
              <label className={labelCls}>Catégorie thérapeutique *</label>
              <input {...register('categorieTherapeutique', { required: 'Requis' })} list="categories-list" className={cn(inputCls, errors.categorieTherapeutique && 'border-[var(--danger)]')} placeholder="Ex: Anti-infectieux - Antibactérien" />
              <datalist id="categories-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              {errors.categorieTherapeutique && <p className="text-xs text-[var(--danger)] mt-1">{errors.categorieTherapeutique.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <input {...register('description')} className={inputCls} placeholder="Notes / indication" />
            </div>
          </div>
        </div>

        {/* Section: Galénique & Conditionnement */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><FileText size={12} /> Galénique & Conditionnement</p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className={labelCls}>Voie d&apos;administration</label>
              <input {...register('voieAdministration')} className={inputCls} placeholder="Ex: Orale, IV, IM…" />
            </div>
            <div>
              <label className={labelCls}>Conditionnement</label>
              <input {...register('conditionnement')} className={inputCls} placeholder="Ex: Boîte de 24 cp" />
            </div>
          </div>
        </div>

        {/* Section: Niveaux LNMPE */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Layers size={12} /> Niveaux de soins (LNMPE)</p>
          <div className="flex gap-2 flex-wrap pt-2">
            {NIVEAU_LABELS.map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] cursor-pointer hover:border-[var(--primary)]/40 transition-colors text-sm text-[var(--text)]">
                <input type="checkbox" {...register(key)} className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]/20" />
                {label}
              </label>
            ))}
          </div>
        </div>

        {/* Section: Stock & Prix */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><DollarSign size={12} /> Stock & Prix</p>
          <div className="grid grid-cols-4 gap-4 pt-2">
            <div>
              <label className={labelCls}>Prix vente (FCFA)</label>
              <input type="number" {...register('prixVente')} className={inputCls} placeholder="0" min="0" />
            </div>
            <div>
              <label className={labelCls}>Stock minimal</label>
              <input type="number" {...register('stockMinimal')} className={inputCls} min="0" />
            </div>
            <div>
              <label className={labelCls}>Stock sécurité</label>
              <input type="number" {...register('stockSecurite')} className={inputCls} min="0" />
            </div>
            <div>
              <label className={labelCls}>Stock maximal</label>
              <input type="number" {...register('stockMaximal')} className={inputCls} placeholder="—" min="0" />
            </div>
          </div>
        </div>

        {/* Flags: Ordonnance, Stupéfiant, Frigorigène */}
        <div className="space-y-2">
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] cursor-pointer hover:border-[var(--primary)]/40 transition-colors">
            <input type="checkbox" {...register('isPrescriptionRequired')} className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]/20" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Ordonnance requise</p>
              <p className="text-xs text-[var(--text-muted)]">Ce médicament nécessite une prescription médicale</p>
            </div>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] cursor-pointer hover:border-amber-400/40 transition-colors">
            <input type="checkbox" {...register('estStupefiant')} className="rounded border-[var(--border)] text-amber-500 focus:ring-amber-400/20" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Stupéfiant / psychotrope</p>
              <p className="text-xs text-[var(--text-muted)]">Soumis à réglementation spéciale (carnet à souches)</p>
            </div>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] cursor-pointer hover:border-blue-400/40 transition-colors">
            <input type="checkbox" {...register('estFrigorigene')} className="rounded border-[var(--border)] text-blue-500 focus:ring-blue-400/20" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Médicament frigorigène</p>
              <p className="text-xs text-[var(--text-muted)]">Nécessite une chaîne du froid (2–8 °C)</p>
            </div>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? <><Pencil size={14} /> Modifier</> : <><Plus size={14} /> Ajouter</>}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Delete confirmation modal ────────────────────────────────────────────────

function DeleteMedModal({ med, onClose }: { med: Medicament; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: () => api.delete(`/medicaments/${med.id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['medicaments'] }); toast.success('Médicament supprimé'); onClose(); },
  });
  return (
    <Modal open onClose={onClose} title="Supprimer le médicament" size="sm">
      <div className="p-4 mb-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl">
        <p className="text-sm font-semibold text-red-700 dark:text-red-400">Cette action est irréversible.</p>
        <p className="text-xs text-red-600 dark:text-red-500 mt-1">Le médicament <strong>{med.dci}</strong> sera supprimé du catalogue.</p>
      </div>
      {mutation.error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} />{getErrorMessage(mutation.error)}</div>}
      <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button variant="secondary" onClick={() => mutation.mutate()} loading={mutation.isPending} className="!text-red-600 dark:!text-red-400 !border-red-200 dark:!border-red-800/40 hover:!bg-red-50 dark:hover:!bg-red-950/20">
          <Trash2 size={14} /> Supprimer
        </Button>
      </div>
    </Modal>
  );
}

// ── Detail Drawer ────────────────────────────────────────────────────────────

function MedDetailDrawer({ med, onClose, onEdit, canManage }: { med: Medicament; onClose: () => void; onEdit: () => void; canManage: boolean }) {
  const niveaux = NIVEAU_LABELS.filter(({ key }) => med[key]).map(({ label }) => label);
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={onClose} />
      <motion.div
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed right-0 top-0 h-full w-full max-w-md bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gradient */}
        <div className="h-20 bg-gradient-to-r from-blue-500 to-cyan-600 relative shrink-0">
          <div className="absolute -bottom-6 left-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-xl border-4 border-[var(--card)]">
              <FlaskConical size={20} />
            </div>
          </div>
          <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors">
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="pt-10 px-6 pb-4 border-b border-[var(--border)]">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-black text-[var(--text)]">{med.dci}</h2>
              {med.nomCommercial && <p className="text-sm text-[var(--text-muted)]">{med.nomCommercial}</p>}
            </div>
            {canManage && (
              <button onClick={onEdit} className="p-2 rounded-lg hover:bg-[var(--primary-bg)] text-[var(--text-muted)] hover:text-[var(--primary)] transition-all">
                <Pencil size={15} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-3">
            <span className={cn('px-2.5 py-1 rounded-lg text-xs font-semibold border', FORME_COLORS[med.forme] ?? defaultFormeColor)}>
              {FORME_LABELS[med.forme]}
            </span>
            {med.dosage && <Badge variant="default">{med.dosage}</Badge>}
            {med.isPrescriptionRequired && <Badge variant="warning">Ordonnance</Badge>}
            {med.estStupefiant && <Badge variant="warning">Stupéfiant</Badge>}
            {med.estFrigorigene && <Badge variant="info">Frigorigène</Badge>}
            {!med.actif && <Badge variant="danger">Inactif</Badge>}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Stock section */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card-hover)] p-4">
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-3">Stock</p>
            <div className={cn('grid gap-3', med.stockMaximal ? 'grid-cols-4' : 'grid-cols-3')}>
              <div className="text-center">
                <p className={cn('text-2xl font-black', med.stockActuel === 0 ? 'text-red-500' : med.stockActuel <= med.stockSecurite ? 'text-red-400' : med.stockActuel <= med.stockMinimal ? 'text-amber-500' : 'text-emerald-500')}>
                  {med.stockActuel}
                </p>
                <p className="text-[10px] text-[var(--text-faint)] uppercase">Actuel</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black text-[var(--text-muted)]">{med.stockMinimal}</p>
                <p className="text-[10px] text-[var(--text-faint)] uppercase">Minimal</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black text-[var(--text-muted)]">{med.stockSecurite}</p>
                <p className="text-[10px] text-[var(--text-faint)] uppercase">Sécurité</p>
              </div>
              {med.stockMaximal && (
                <div className="text-center">
                  <p className="text-2xl font-black text-[var(--text-muted)]">{med.stockMaximal}</p>
                  <p className="text-[10px] text-[var(--text-faint)] uppercase">Maximal</p>
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Informations</p>
            <div className="space-y-2">
              <InfoRow label="Catégorie" value={med.categorieTherapeutique} />
              {med.description && <InfoRow label="Description" value={med.description} />}
              {med.voieAdministration && <InfoRow label="Voie admin." value={med.voieAdministration} />}
              {med.conditionnement && <InfoRow label="Conditionnement" value={med.conditionnement} />}
              {med.prixVente && <InfoRow label="Prix de vente" value={`${med.prixVente.toLocaleString('fr-FR')} FCFA`} />}
            </div>
          </div>

          {/* Niveaux */}
          {niveaux.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Niveaux de soins (LNMPE)</p>
              <div className="flex gap-2 flex-wrap">
                {niveaux.map((n) => (
                  <span key={n} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--primary-border)]">{n}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-xs text-[var(--text-faint)] w-24 shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-[var(--text)]">{value}</span>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50;

export default function MedicamentsPage() {
  const { user } = useAuth();
  const canManage = user?.role !== 'USER';

  const [search, setSearch] = useState('');
  const [selectedCategorie, setSelectedCategorie] = useState('');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewMode>('list');
  useEffect(() => { if (window.innerWidth < 1024) setView('card'); }, []);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicament | null>(null);
  const [deleting, setDeleting] = useState<Medicament | null>(null);
  const [viewing, setViewing] = useState<Medicament | null>(null);

  // Debounce search
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useState<ReturnType<typeof setTimeout> | null>(null);
  function handleSearch(v: string) {
    setSearch(v);
    if (debounceRef[0]) clearTimeout(debounceRef[0]);
    debounceRef[1](setTimeout(() => { setDebouncedSearch(v); setPage(1); }, 400));
  }

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(selectedCategorie && { categorie: selectedCategorie }),
  });

  const { data, isLoading } = useQuery<PaginatedResult>({
    queryKey: ['medicaments', page, debouncedSearch, selectedCategorie],
    queryFn: () => api.get(`/medicaments?${queryParams}`).then((r) => r.data?.data ?? r.data),
  });

  const { data: categories } = useQuery<string[]>({
    queryKey: ['medicament-categories'],
    queryFn: () => api.get('/medicaments/categories').then((r) => r.data?.data ?? r.data ?? []),
    staleTime: 60_000,
  });

  const meds = data?.data ?? [];
  const meta = data?.meta;

  // Stats from current data
  const stats = useMemo(() => {
    return {
      total: meta?.total ?? 0,
      ordonnance: meds.filter(m => m.isPrescriptionRequired).length,
      lowStock: meds.filter(m => m.stockActuel <= m.stockMinimal && m.stockActuel > 0).length,
      rupture: meds.filter(m => m.stockActuel === 0).length,
    };
  }, [meds, meta]);

  return (
    <>
      <Header
        title="Catalogue des médicaments"
        subtitle={meta ? `${meta.total} médicaments` : 'LNMPE Sénégal 2022'}
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Médicaments' }]}
      />

      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Stats ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total catalogue" value={stats.total} icon={FlaskConical} gradient="from-blue-500 to-cyan-600" textColor="text-blue-600 dark:text-blue-400" />
          <StatCard label="Ordonnance requise" value={stats.ordonnance} icon={ClipboardList} gradient="from-amber-500 to-orange-600" textColor="text-amber-600 dark:text-amber-400" />
          <StatCard label="Stock bas" value={stats.lowStock} icon={AlertTriangle} gradient="from-orange-500 to-red-600" textColor="text-orange-600 dark:text-orange-400" />
          <StatCard label="En rupture" value={stats.rupture} icon={Package} gradient="from-red-500 to-rose-600" textColor="text-red-600 dark:text-red-400" />
        </motion.div>

        {/* ── Main card ───────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                    <FlaskConical size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Médicaments</h3>
                    <p className="text-xs text-[var(--text-muted)]">{meta?.total ?? 0} enregistrements</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Category filter */}
                  <div className="relative">
                    <Filter size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
                    <select
                      value={selectedCategorie}
                      onChange={(e) => { setSelectedCategorie(e.target.value); setPage(1); }}
                      className="pl-8 pr-6 py-2 text-xs bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 hover:border-[var(--border-hover)] transition-all min-w-[180px] appearance-none"
                    >
                      <option value="">Toutes les catégories</option>
                      {(categories ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    <button onClick={() => setView('list')} className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue liste"><List size={14} /></button>
                    <button onClick={() => setView('card')} className={cn('p-1.5 rounded-md transition-all', view === 'card' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue cartes"><LayoutGrid size={14} /></button>
                  </div>
                  <SearchInput value={search} onChange={handleSearch} placeholder="DCI ou nom commercial..." className="w-56" />
                  {canManage && (
                    <Button size="sm" onClick={() => { setEditing(null); setModalOpen(true); }}>
                      <Plus size={14} /> Ajouter
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardBody className="p-0">
              {isLoading ? (
                <div className="py-20"><PageSpinner /></div>
              ) : meds.length === 0 ? (
                <div className="py-20 text-center text-[var(--text-muted)]">
                  <FlaskConical size={36} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Aucun médicament trouvé</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Essayez de modifier vos filtres</p>
                </div>
              ) : view === 'list' ? (
                /* ── Table view ────────────────────── */
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">DCI / Nom</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Forme</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Catégorie</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Niveaux</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Stock</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Prix</th>
                        <th className="text-right px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {meds.map((m, i) => (
                        <motion.tr key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }} className={cn('hover:bg-[var(--card-hover)] transition-colors group', !m.actif && 'opacity-50')}>
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border', FORME_COLORS[m.forme] ?? defaultFormeColor)}>
                                <Pill size={13} />
                              </div>
                              <div className="min-w-0">
                                <button onClick={() => setViewing(m)} className="text-sm font-semibold text-[var(--text)] hover:text-[var(--primary)] transition-colors truncate block">{m.dci}</button>
                                <div className="flex items-center gap-2">
                                  {m.nomCommercial && <p className="text-xs text-[var(--text-muted)] truncate">{m.nomCommercial}</p>}
                                  {m.dosage && <span className="text-[10px] text-[var(--text-faint)] bg-[var(--card-hover)] px-1.5 py-0.5 rounded-md">{m.dosage}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-semibold border', FORME_COLORS[m.forme] ?? defaultFormeColor)}>
                              {FORME_LABELS[m.forme]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] max-w-[160px] truncate hidden lg:table-cell" title={m.categorieTherapeutique}>
                            {m.categorieTherapeutique}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex gap-0.5 flex-wrap">
                              {NIVEAU_LABELS.filter(({ key }) => m[key]).map(({ label }) => (
                                <span key={label} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--primary-bg)] text-[var(--primary)]">{label}</span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <StockIndicator actuel={m.stockActuel} minimal={m.stockMinimal} securite={m.stockSecurite} />
                          </td>
                          <td className="px-4 py-3.5 hidden md:table-cell">
                            {m.prixVente ? (
                              <span className="text-sm font-semibold text-[var(--text)]">{m.prixVente.toLocaleString('fr-FR')} <span className="text-[var(--text-faint)] text-xs">F</span></span>
                            ) : <span className="text-[var(--text-faint)]">—</span>}
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => setViewing(m)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--primary-bg)] hover:text-[var(--primary)] transition-all" title="Voir"><Eye size={14} /></button>
                              {canManage && (
                                <>
                                  <button onClick={() => { setEditing(m); setModalOpen(true); }} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-blue-50 dark:hover:bg-blue-950/20 hover:text-blue-500 transition-all" title="Modifier"><Pencil size={14} /></button>
                                  <button onClick={() => setDeleting(m)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-400 transition-all" title="Supprimer"><Trash2 size={14} /></button>
                                </>
                              )}
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ── Card view ─────────────────────── */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-5">
                  {meds.map((m, i) => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className={cn('rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 cursor-pointer group', !m.actif && 'opacity-50')}
                      onClick={() => setViewing(m)}
                    >
                      <div className="h-1 bg-gradient-to-r from-blue-500 to-cyan-600" />
                      <div className="p-4">
                        <div className="flex items-start gap-3 mb-3">
                          <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border', FORME_COLORS[m.forme] ?? defaultFormeColor)}>
                            <Pill size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-[var(--text)] truncate group-hover:text-[var(--primary)] transition-colors">{m.dci}</p>
                            {m.nomCommercial && <p className="text-xs text-[var(--text-muted)] truncate">{m.nomCommercial}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-3">
                          <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-semibold border', FORME_COLORS[m.forme] ?? defaultFormeColor)}>{FORME_LABELS[m.forme]}</span>
                          {m.dosage && <Badge variant="default" className="text-[10px]">{m.dosage}</Badge>}
                          {m.isPrescriptionRequired && <Badge variant="warning" className="text-[10px]">Ordo</Badge>}
                          {m.estStupefiant && <Badge variant="warning" className="text-[10px]">Stup.</Badge>}
                          {m.estFrigorigene && <Badge variant="info" className="text-[10px]">Frigo</Badge>}
                        </div>
                        <div className="flex items-center justify-between">
                          <StockIndicator actuel={m.stockActuel} minimal={m.stockMinimal} securite={m.stockSecurite} />
                          {m.prixVente ? (
                            <span className="text-xs font-semibold text-[var(--text)]">{m.prixVente.toLocaleString('fr-FR')} F</span>
                          ) : null}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {meta.page}/{meta.totalPages} — {meta.total} médicaments</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage((p) => p - 1)} disabled={meta.page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(meta.totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (meta.totalPages <= 7) pn = i + 1; else if (meta.page <= 4) pn = i + 1; else if (meta.page >= meta.totalPages - 3) pn = meta.totalPages - 6 + i; else pn = meta.page - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === meta.page ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage((p) => p + 1)} disabled={meta.page >= meta.totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* ── Modals / Drawers ──────────────────────────────────── */}
      <AnimatePresence>
        {modalOpen && (
          <MedicamentModal med={editing} categories={categories ?? []} onClose={() => { setModalOpen(false); setEditing(null); }} />
        )}
        {deleting && (
          <DeleteMedModal med={deleting} onClose={() => setDeleting(null)} />
        )}
        {viewing && (
          <MedDetailDrawer med={viewing} canManage={canManage} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setModalOpen(true); setViewing(null); }} />
        )}
      </AnimatePresence>
    </>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon: Icon, gradient, textColor }: { label: string; value: number; icon: React.ElementType; gradient: string; textColor: string }) {
  return (
    <Card><CardBody className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', gradient)}><Icon size={18} /></div>
        <div><p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p><p className={cn('text-lg font-black', textColor)}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}
