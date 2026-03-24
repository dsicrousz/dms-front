'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  TrendingDown, AlertTriangle, Package, Pill, FileText,
  Hash, StickyNote, Search, X, CheckCircle2, Clock,
} from 'lucide-react';

// ── Constants ─────────────────────────────────────────────────────────────────

const MOTIFS = [
  {
    value: 'PERTE',
    label: 'Perte',
    desc: 'Vol, casse, disparition',
    sel: 'border-red-400 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400',
  },
  {
    value: 'DESTRUCTION',
    label: 'Destruction',
    desc: 'Élimination non conforme',
    sel: 'border-red-600 bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300',
  },
  {
    value: 'PEREMPTION',
    label: 'Péremption',
    desc: 'Date de péremption dépassée',
    sel: 'border-orange-400 bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400',
  },
  {
    value: 'DON_OFFERT',
    label: 'Don offert',
    desc: 'Don à une organisation',
    sel: 'border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400',
  },
  {
    value: 'DOTATION_MEDICALE',
    label: 'Dotation médicale',
    desc: 'Dispensation directe patient',
    sel: 'border-purple-400 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400',
  },
  {
    value: 'RETOUR_FOURNISSEUR',
    label: 'Retour fournisseur',
    desc: 'Marchandise non conforme',
    sel: 'border-cyan-400 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-400',
  },
] as const;

type Motif = typeof MOTIFS[number]['value'];

const MOTIF_BADGE: Record<string, string> = {
  PERTE: 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/40',
  DESTRUCTION: 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-300 dark:border-red-700/40',
  PEREMPTION: 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800/40',
  DON_OFFERT: 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40',
  DOTATION_MEDICALE: 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/40',
  RETOUR_FOURNISSEUR: 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800/40',
  CORRECTION_INVENTAIRE_NEGATIVE: 'bg-slate-50 dark:bg-slate-950/30 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800/40',
  VENTE: 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40',
};

const MOTIF_LABELS: Record<string, string> = {
  PERTE: 'Perte',
  DESTRUCTION: 'Destruction',
  PEREMPTION: 'Péremption',
  DON_OFFERT: 'Don offert',
  DOTATION_MEDICALE: 'Dotation médicale',
  RETOUR_FOURNISSEUR: 'Retour fournisseur',
  CORRECTION_INVENTAIRE_NEGATIVE: 'Correction inventaire',
  VENTE: 'Vente',
};

// ── Types ─────────────────────────────────────────────────────────────────────

interface Medicament { id: number; dci: string; nomCommercial?: string; stockActuel: number }
interface Mouvement {
  id: number; date: string; motif: string; quantite: number; notes?: string;
  medicament: { id: number; dci: string; nomCommercial?: string };
  lot?: { id: number; numeroLot?: string };
}
interface SortieForm {
  motif: Motif;
  quantite: number;
  prixUnitaire?: number;
  reference?: string;
  destinataire?: string;
  notes?: string;
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SortiesPage() {
  const qc = useQueryClient();

  // Combobox state
  const [selectedMed, setSelectedMed] = useState<Medicament | null>(null);
  const [medSearch, setMedSearch] = useState('');
  const [comboOpen, setComboOpen] = useState(false);
  const [medError, setMedError] = useState(false);
  const comboRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const inputCls = 'w-full px-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

  const { data: medicaments } = useQuery<Medicament[]>({
    queryKey: ['medicaments-vente'],
    queryFn: async () => {
      const res = await api.get('/medicaments?limit=500&actif=true');
      const d = res.data.data ?? res.data;
      return Array.isArray(d) ? d : d.data;
    },
  });

  const { data: mouvementsData, refetch: refetchMouvements } = useQuery({
    queryKey: ['sorties-recentes'],
    queryFn: async () => {
      const res = await api.get('/stock/mouvements?limit=30');
      return res.data;
    },
  });

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<SortieForm>();
  const motifWatch = watch('motif');
  const showPrix = motifWatch === 'PERTE' || motifWatch === 'DOTATION_MEDICALE';
  const showDestinataire = motifWatch === 'DOTATION_MEDICALE' || motifWatch === 'DON_OFFERT';

  // Filtered meds for combobox dropdown
  const medList = useMemo(() => medicaments ?? [], [medicaments]);
  const filteredMeds = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return medList.slice(0, 12);
    return medList
      .filter(m => m.dci.toLowerCase().includes(q) || m.nomCommercial?.toLowerCase().includes(q))
      .slice(0, 12);
  }, [medList, medSearch]);

  // Close combobox on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setComboOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectMed = (m: Medicament) => {
    setSelectedMed(m);
    setMedError(false);
    setMedSearch('');
    setComboOpen(false);
  };

  const clearMed = () => {
    setSelectedMed(null);
    setMedSearch('');
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  const mutation = useMutation({
    mutationFn: (d: SortieForm & { medicamentId: number }) =>
      api.post('/stock/sorties', {
        ...d,
        medicamentId: Number(d.medicamentId),
        quantite: Number(d.quantite),
        prixUnitaire: d.prixUnitaire ? Number(d.prixUnitaire) : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock-etat'] });
      refetchMouvements();
      reset();
      setSelectedMed(null);
      setMedSearch('');
    },
  });

  const onSubmit = (d: SortieForm) => {
    if (!selectedMed) { setMedError(true); return; }
    setMedError(false);
    mutation.mutate({ ...d, medicamentId: selectedMed.id });
  };

  const handleReset = () => {
    reset();
    setSelectedMed(null);
    setMedSearch('');
    setMedError(false);
  };

  const raw = mouvementsData?.data ?? mouvementsData;
  const allMouvements: Mouvement[] = Array.isArray(raw) ? raw : [];
  const SORTIE_MOTIFS = new Set(['PERTE', 'DESTRUCTION', 'PEREMPTION', 'DON_OFFERT', 'DOTATION_MEDICALE', 'RETOUR_FOURNISSEUR', 'CORRECTION_INVENTAIRE_NEGATIVE', 'VENTE']);
  const sorties = allMouvements.filter(m => SORTIE_MOTIFS.has(m.motif));

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Sorties directes"
        subtitle="Pertes, destructions, péremptions, dons, retours fournisseur"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Sorties directes' }]}
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="max-w-7xl mx-auto space-y-5">

          {/* Warning banner */}
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40"
          >
            <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700/90 dark:text-amber-300/90 leading-relaxed">
              <strong>Sorties hors vente</strong> — Pour les ventes aux patients, utilisez le module{' '}
              <strong>Ventes</strong>. Les corrections d&apos;écart se gèrent via{' '}
              <strong>Inventaires</strong>. Cette page couvre uniquement les sorties directes (casse,
              péremption, dotation, dons, retours fournisseur).
            </p>
          </motion.div>

          {/* 2-col grid: form + history */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">

            {/* ── Form card ───────────────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 }}
              className="lg:col-span-2 lg:sticky lg:top-0"
              style={{ overflow: 'visible' }}
            >
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-visible">
                {/* top accent */}
                <div className="h-1 bg-gradient-to-r from-red-500 to-rose-600 rounded-t-2xl" />

                {/* card header */}
                <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border)]">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center text-white shadow-sm shrink-0">
                    <TrendingDown size={16} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text)]">Nouvelle sortie</h2>
                    <p className="text-xs text-[var(--text-muted)]">Enregistrement d&apos;une sortie directe</p>
                  </div>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-5">

                  {/* Error / success banners */}
                  <AnimatePresence mode="wait">
                    {mutation.isError && (
                      <motion.div key="err"
                        initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="flex items-start gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-xs text-[var(--danger)]"
                      >
                        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                        {getErrorMessage(mutation.error)}
                      </motion.div>
                    )}
                    {mutation.isSuccess && (
                      <motion.div key="ok"
                        initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-400"
                      >
                        <CheckCircle2 size={13} />
                        Sortie enregistrée avec succès
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ── Médicament combobox ── */}
                  <div>
                    <label className={labelCls}>
                      <Pill size={11} className="inline mr-1" />
                      Médicament *
                    </label>
                    <div ref={comboRef} className="relative" style={{ overflow: 'visible' }}>

                      {selectedMed ? (
                        /* Selected state */
                        <div className={cn(
                          'flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 transition-colors',
                          'border-[var(--primary)]/40 bg-[var(--primary)]/5'
                        )}>
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shrink-0 shadow-sm">
                            <Pill size={13} className="text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[var(--text)] truncate">{selectedMed.dci}</p>
                            {selectedMed.nomCommercial && (
                              <p className="text-xs text-[var(--text-muted)] truncate">{selectedMed.nomCommercial}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={cn(
                              'text-xs font-bold px-2.5 py-1 rounded-full',
                              selectedMed.stockActuel === 0
                                ? 'bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                                : selectedMed.stockActuel < 10
                                  ? 'bg-orange-100 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400'
                                  : 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                            )}>
                              {selectedMed.stockActuel} u.
                            </span>
                            <button
                              type="button" onClick={clearMed}
                              className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Search state */
                        <div className="relative">
                          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                          <input
                            ref={searchRef}
                            type="text"
                            value={medSearch}
                            onChange={e => { setMedSearch(e.target.value); setComboOpen(true); }}
                            onFocus={() => setComboOpen(true)}
                            placeholder="Rechercher DCI ou nom commercial…"
                            className={cn(inputCls, 'pl-9', medError && 'border-[var(--danger)] ring-2 ring-[var(--danger)]/20')}
                          />
                        </div>
                      )}

                      {/* Dropdown */}
                      <AnimatePresence>
                        {comboOpen && !selectedMed && (
                          <motion.div
                            initial={{ opacity: 0, y: -4, scaleY: 0.95 }}
                            animate={{ opacity: 1, y: 0, scaleY: 1 }}
                            exit={{ opacity: 0, y: -4, scaleY: 0.95 }}
                            transition={{ duration: 0.12 }}
                            style={{ transformOrigin: 'top', position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, zIndex: 100 }}
                            className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto"
                          >
                            {filteredMeds.length === 0 ? (
                              <div className="px-4 py-8 text-center">
                                <Package size={22} className="mx-auto mb-2 opacity-20 text-[var(--text-muted)]" />
                                <p className="text-xs text-[var(--text-muted)]">Aucun médicament trouvé</p>
                              </div>
                            ) : filteredMeds.map(m => (
                              <button
                                key={m.id} type="button"
                                onClick={() => selectMed(m)}
                                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-[var(--card-hover)] transition-colors text-left border-b border-[var(--border)] last:border-0"
                              >
                                <div className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 flex items-center justify-center shrink-0">
                                  <Pill size={12} className="text-red-500" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-[var(--text)] truncate">{m.dci}</p>
                                  {m.nomCommercial && (
                                    <p className="text-xs text-[var(--text-muted)] truncate">{m.nomCommercial}</p>
                                  )}
                                </div>
                                <span className={cn(
                                  'text-xs font-bold px-2 py-0.5 rounded-full shrink-0',
                                  m.stockActuel === 0
                                    ? 'bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                                    : m.stockActuel < 10
                                      ? 'bg-orange-100 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400'
                                      : 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                                )}>
                                  {m.stockActuel}
                                </span>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {medError && (
                      <p className="text-xs text-[var(--danger)] mt-1.5">Sélectionnez un médicament</p>
                    )}
                    {selectedMed?.stockActuel === 0 && (
                      <p className="text-xs text-red-600 dark:text-red-400 mt-1.5 flex items-center gap-1">
                        <AlertTriangle size={11} />
                        Ce médicament est en rupture de stock
                      </p>
                    )}
                  </div>

                  {/* ── Motif grid ── */}
                  <div>
                    <label className={labelCls}>
                      <FileText size={11} className="inline mr-1" />
                      Motif de sortie *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {MOTIFS.map(m => {
                        const selected = motifWatch === m.value;
                        return (
                          <label key={m.value} className={cn(
                            'flex items-start gap-2.5 p-3 rounded-xl border-2 cursor-pointer transition-all select-none',
                            selected
                              ? m.sel
                              : 'border-[var(--border)] hover:border-[var(--border-hover)] bg-[var(--card-hover)]'
                          )}>
                            <input
                              type="radio" value={m.value}
                              {...register('motif', { required: true })}
                              className="accent-[var(--primary)] mt-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold leading-tight">{m.label}</p>
                              <p className="text-[10px] opacity-60 leading-snug mt-0.5">{m.desc}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    {errors.motif && (
                      <p className="text-xs text-[var(--danger)] mt-1.5">Sélectionnez un motif</p>
                    )}
                  </div>

                  {/* ── Conditional fields (shown once motif is picked) ── */}
                  <AnimatePresence>
                    {motifWatch && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="space-y-4"
                      >
                        {/* Quantité + Prix */}
                        <div className={cn('grid gap-3', showPrix ? 'grid-cols-2' : 'grid-cols-1')}>
                          <div>
                            <label className={labelCls}>
                              <Hash size={11} className="inline mr-1" />
                              Quantité *
                            </label>
                            <input
                              type="number" min={1}
                              {...register('quantite', { required: true, min: 1 })}
                              className={cn(inputCls, errors.quantite && 'border-[var(--danger)]')}
                              placeholder="1"
                            />
                            {errors.quantite && (
                              <p className="text-xs text-[var(--danger)] mt-1">Minimum 1</p>
                            )}
                          </div>
                          {showPrix && (
                            <div>
                              <label className={labelCls}>Valeur unit. (FCFA)</label>
                              <input
                                type="number" min={0} step="1"
                                {...register('prixUnitaire')}
                                className={inputCls}
                                placeholder="0"
                              />
                            </div>
                          )}
                        </div>

                        {/* Référence + Destinataire */}
                        <div className={cn('grid gap-3', showDestinataire ? 'grid-cols-2' : 'grid-cols-1')}>
                          <div>
                            <label className={labelCls}>Référence / N° doc.</label>
                            <input
                              type="text"
                              {...register('reference')}
                              className={inputCls}
                              placeholder="PV-2025-001"
                            />
                          </div>
                          {showDestinataire && (
                            <div>
                              <label className={labelCls}>Destinataire</label>
                              <input
                                type="text"
                                {...register('destinataire')}
                                className={inputCls}
                                placeholder="Service, patient…"
                              />
                            </div>
                          )}
                        </div>

                        {/* Notes */}
                        <div>
                          <label className={labelCls}>
                            <StickyNote size={11} className="inline mr-1" />
                            Notes
                          </label>
                          <textarea
                            {...register('notes')} rows={2}
                            className={cn(inputCls, 'resize-none')}
                            placeholder="Détails contextuels, circonstances…"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2.5 pt-2 border-t border-[var(--border)]">
                          <button
                            type="button" onClick={handleReset}
                            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                          >
                            Réinitialiser
                          </button>
                          <Button type="submit" className="flex-1 gap-2" loading={mutation.isPending}>
                            <TrendingDown size={14} />
                            Enregistrer
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!motifWatch && (
                    <p className="text-xs text-center text-[var(--text-faint)] py-1">
                      Sélectionnez un médicament et un motif pour continuer
                    </p>
                  )}
                </form>
              </div>
            </motion.div>

            {/* ── History card ──────────────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-3"
            >
              <Card>
                <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border)]">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center text-white shadow-sm shrink-0">
                    <Clock size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Historique des sorties</h3>
                    <p className="text-xs text-[var(--text-muted)]">{sorties.length} mouvement(s) récent(s)</p>
                  </div>
                </div>

                <CardBody className="p-0">
                  {/* ── Mobile cards ── */}
                  <div className="lg:hidden divide-y divide-[var(--border)]">
                    {sorties.map((m, i) => (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.015 }}
                        className="px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 flex items-center justify-center shrink-0 mt-0.5">
                            <Pill size={16} className="text-red-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <p className="text-sm font-semibold text-[var(--text)] truncate">{m.medicament.dci}</p>
                              <span className="text-sm font-bold text-red-600 dark:text-red-400 tabular-nums shrink-0">−{m.quantite}</span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn('inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border', MOTIF_BADGE[m.motif] ?? 'bg-gray-50 dark:bg-gray-950/30 text-gray-500 border-gray-200 dark:border-gray-800/40')}>
                                {MOTIF_LABELS[m.motif] ?? m.motif}
                              </span>
                              {m.medicament.nomCommercial && (
                                <span className="text-xs text-[var(--text-faint)]">{m.medicament.nomCommercial}</span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-faint)] mt-1">{fmtDate(m.date)}</p>
                            {m.notes && <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">{m.notes}</p>}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {sorties.length === 0 && (
                      <div className="px-4 py-16 text-center">
                        <Package size={32} className="mx-auto mb-2 text-[var(--text-muted)] opacity-20" />
                        <p className="text-sm text-[var(--text-muted)]">Aucune sortie enregistrée</p>
                      </div>
                    )}
                  </div>
                  {/* ── Desktop table ── */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                          <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                          <th className="text-center px-3 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Motif</th>
                          <th className="text-center px-3 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Qté</th>
                          <th className="text-left px-3 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Date</th>
                          <th className="text-left px-3 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden xl:table-cell">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {sorties.map((m, i) => (
                          <motion.tr
                            key={m.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.015 }}
                            className="hover:bg-[var(--card-hover)] transition-colors"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 flex items-center justify-center shrink-0">
                                  <Pill size={12} className="text-red-500" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[var(--text)] truncate">{m.medicament.dci}</p>
                                  {m.medicament.nomCommercial && (
                                    <p className="text-xs text-[var(--text-muted)] truncate">{m.medicament.nomCommercial}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span className={cn(
                                'inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border',
                                MOTIF_BADGE[m.motif] ?? 'bg-gray-50 dark:bg-gray-950/30 text-gray-500 border-gray-200 dark:border-gray-800/40'
                              )}>
                                {MOTIF_LABELS[m.motif] ?? m.motif}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span className="text-sm font-bold text-red-600 dark:text-red-400 tabular-nums">
                                −{m.quantite}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-xs text-[var(--text-muted)] hidden lg:table-cell whitespace-nowrap">
                              {fmtDate(m.date)}
                            </td>
                            <td className="px-3 py-3 text-xs text-[var(--text-muted)] hidden xl:table-cell max-w-xs truncate">
                              {m.notes ?? '—'}
                            </td>
                          </motion.tr>
                        ))}
                        {sorties.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-16 text-center">
                              <Package size={32} className="mx-auto mb-2 text-[var(--text-muted)] opacity-20" />
                              <p className="text-sm text-[var(--text-muted)]">Aucune sortie enregistrée</p>
                              <p className="text-xs text-[var(--text-faint)] mt-1">
                                Les sorties apparaîtront ici après enregistrement
                              </p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardBody>
              </Card>
            </motion.div>

          </div>
        </div>
      </div>
    </div>
  );
}
