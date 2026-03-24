'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import {
  ChevronLeft, ChevronRight, Activity, Filter,
  ArrowUpCircle, ArrowDownCircle, AlertTriangle, Calendar,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Mouvement {
  id: number;
  motif: string;
  quantite: number;
  prixUnitaire?: number;
  montantTotal?: number;
  reference?: string;
  date: string;
  notes?: string;
  medicament: { id: number; dci: string; nomCommercial?: string };
  lot: { id: number; numeroLot?: string; datePeremption?: string };
}

interface Medicament { id: number; dci: string }

// ── Config motifs ──────────────────────────────────────────────────────────────

const MOTIF_CONFIG: Record<string, { label: string; variant: 'success' | 'danger' | 'warning' | 'info' | 'default'; dir: '+' | '−' }> = {
  INVENTAIRE_INITIAL:              { label: 'Inventaire initial',   variant: 'info',    dir: '+' },
  ACHAT:                           { label: 'Achat',                variant: 'success', dir: '+' },
  DON_RECU:                        { label: 'Don reçu',             variant: 'success', dir: '+' },
  RETOUR_FOURNISSEUR:              { label: 'Retour fournisseur',   variant: 'info',    dir: '+' },
  CORRECTION_INVENTAIRE_POSITIVE:  { label: 'Correction (+)',       variant: 'success', dir: '+' },
  VENTE:                           { label: 'Vente',                variant: 'default', dir: '−' },
  PERTE:                           { label: 'Perte',                variant: 'danger',  dir: '−' },
  DESTRUCTION:                     { label: 'Destruction',          variant: 'danger',  dir: '−' },
  PEREMPTION:                      { label: 'Péremption',           variant: 'warning', dir: '−' },
  DON_OFFERT:                      { label: 'Don offert',           variant: 'info',    dir: '−' },
  DOTATION_MEDICALE:               { label: 'Dotation médicale',    variant: 'info',    dir: '−' },
  CORRECTION_INVENTAIRE_NEGATIVE:  { label: 'Correction (−)',       variant: 'warning', dir: '−' },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCFA(n?: number) {
  if (n == null) return '—';
  return n.toLocaleString('fr-FR') + ' FCFA';
}

const selectCls = 'pl-8 pr-6 py-2 text-xs bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 hover:border-[var(--border-hover)] transition-all appearance-none cursor-pointer';

// ── Page ──────────────────────────────────────────────────────────────────────

export default function MouvementsPage() {
  const [page, setPage] = useState(1);
  const [medicamentFilter, setMedicamentFilter] = useState<number | undefined>();
  const [motifFilter, setMotifFilter] = useState<string>('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');

  const { data, isLoading } = useQuery<{ data: Mouvement[]; total: number; totalPages: number }>({
    queryKey: ['stock-mouvements', page, medicamentFilter, motifFilter, dateDebut, dateFin],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '30' });
      if (medicamentFilter) params.set('medicamentId', String(medicamentFilter));
      if (motifFilter) params.set('motif', motifFilter);
      if (dateDebut) params.set('dateDebut', dateDebut);
      if (dateFin) params.set('dateFin', dateFin);
      const res = await api.get(`/stock/mouvements?${params}`);
      return res.data.data ?? res.data;
    },
  });

  const { data: medicaments } = useQuery<Medicament[]>({
    queryKey: ['medicaments-list-mv'],
    queryFn: async () => {
      const res = await api.get('/medicaments?limit=200&actif=true');
      const d = res.data.data ?? res.data;
      return Array.isArray(d) ? d : d.data ?? [];
    },
  });

  const mouvements = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const medList = medicaments ?? [];
  const filtered = mouvements; // filtering is now server-side

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Historique des mouvements"
        subtitle="Toutes les entrées et sorties de stock"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Mouvements' }]}
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 space-y-6">

        {/* ── Filtres ────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex gap-3 flex-wrap items-center"
        >
          {/* Filtre médicament */}
          <div className="relative">
            <Filter size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <select
              value={medicamentFilter ?? ''}
              onChange={e => { setMedicamentFilter(e.target.value ? Number(e.target.value) : undefined); setPage(1); }}
              className={cn(selectCls, 'min-w-[200px]')}
            >
              <option value="">Tous les médicaments</option>
              {medList.map(m => <option key={m.id} value={m.id}>{m.dci}</option>)}
            </select>
          </div>

          {/* Filtre motif */}
          <div className="relative">
            <Activity size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <select
              value={motifFilter}
              onChange={e => setMotifFilter(e.target.value)}
              className={cn(selectCls, 'min-w-[180px]')}
            >
              <option value="">Tous les motifs</option>
              <optgroup label="Entrées">
                {(['INVENTAIRE_INITIAL', 'ACHAT', 'DON_RECU', 'RETOUR_FOURNISSEUR', 'CORRECTION_INVENTAIRE_POSITIVE'] as const).map(k => (
                  <option key={k} value={k}>{MOTIF_CONFIG[k].label}</option>
                ))}
              </optgroup>
              <optgroup label="Sorties">
                {(['VENTE', 'PERTE', 'DESTRUCTION', 'PEREMPTION', 'DON_OFFERT', 'DOTATION_MEDICALE', 'CORRECTION_INVENTAIRE_NEGATIVE'] as const).map(k => (
                  <option key={k} value={k}>{MOTIF_CONFIG[k].label}</option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Date début */}
          <div className="relative">
            <Calendar size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <input
              type="date"
              value={dateDebut}
              onChange={e => { setDateDebut(e.target.value); setPage(1); }}
              className={cn(selectCls, 'pl-8 min-w-[160px]')}
              placeholder="Date début"
              title="Date début"
            />
          </div>

          {/* Date fin */}
          <div className="relative">
            <Calendar size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <input
              type="date"
              value={dateFin}
              onChange={e => { setDateFin(e.target.value); setPage(1); }}
              className={cn(selectCls, 'pl-8 min-w-[160px]')}
              placeholder="Date fin"
              title="Date fin"
            />
          </div>

          {(medicamentFilter || motifFilter || dateDebut || dateFin) && (
            <button
              onClick={() => { setMedicamentFilter(undefined); setMotifFilter(''); setDateDebut(''); setDateFin(''); setPage(1); }}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--danger)] transition-colors"
            >
              Réinitialiser
            </button>
          )}

          <span className="ml-auto text-xs text-[var(--text-faint)]">
            {data?.total ?? 0} mouvement{(data?.total ?? 0) > 1 ? 's' : ''} au total
          </span>
        </motion.div>

        {/* ── Table ──────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Activity size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Journal des mouvements</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {filtered.length} mouvement{filtered.length > 1 ? 's' : ''} affichés
                    {motifFilter ? ` · filtre: ${MOTIF_CONFIG[motifFilter]?.label}` : ''}
                    {medicamentFilter ? ` · médicament filtré` : ''}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {/* ── Mobile cards ── */}
              <div className="lg:hidden divide-y divide-[var(--border)]">
                {filtered.map((m, i) => {
                  const config = MOTIF_CONFIG[m.motif] ?? { label: m.motif, variant: 'default' as const, dir: '−' as const };
                  const isEntree = config.dir === '+';
                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.012 }}
                      className="px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                          isEntree ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'bg-red-50 dark:bg-red-950/30'
                        )}>
                          {isEntree
                            ? <ArrowUpCircle size={16} className="text-emerald-500" />
                            : <ArrowDownCircle size={16} className="text-red-500" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="text-sm font-semibold text-[var(--text)] truncate">{m.medicament.dci}</p>
                            <span className={cn('text-sm font-black tabular-nums shrink-0', isEntree ? 'text-emerald-500' : 'text-red-500')}>
                              {config.dir}{m.quantite}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={config.variant}>{config.label}</Badge>
                            {m.medicament.nomCommercial && (
                              <span className="text-xs text-[var(--text-faint)]">{m.medicament.nomCommercial}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-xs text-[var(--text-faint)] flex items-center gap-1">
                              <Calendar size={10} /> {formatDate(m.date)}
                            </span>
                            {m.montantTotal != null && (
                              <span className="text-xs text-[var(--text-muted)] font-mono">{formatCFA(m.montantTotal)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {filtered.length === 0 && (
                  <div className="px-4 py-16 text-center">
                    <Activity size={32} className="mx-auto mb-2 opacity-20" />
                    <p className="text-sm text-[var(--text-muted)]">Aucun mouvement trouvé</p>
                  </div>
                )}
              </div>
              {/* ── Desktop table ── */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                      <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Date</th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Motif</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Quantité</th>
                      <th className="text-right px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Montant</th>
                      <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Lot / Réf.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filtered.map((m, i) => {
                      const config = MOTIF_CONFIG[m.motif] ?? { label: m.motif, variant: 'default' as const, dir: '−' as const };
                      const isEntree = config.dir === '+';
                      return (
                        <motion.tr
                          key={m.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.012 }}
                          className="hover:bg-[var(--card-hover)] transition-colors"
                        >
                          <td className="px-6 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                            {formatDate(m.date)}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-[var(--text)] text-sm">{m.medicament.dci}</p>
                            {m.medicament.nomCommercial && (
                              <p className="text-xs text-[var(--text-faint)]">{m.medicament.nomCommercial}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {isEntree
                                ? <ArrowUpCircle size={13} className="text-emerald-500 shrink-0" />
                                : <ArrowDownCircle size={13} className="text-red-500 shrink-0" />
                              }
                              <Badge variant={config.variant}>{config.label}</Badge>
                              {m.motif === 'PEREMPTION' && (
                                <AlertTriangle size={12} className="text-amber-500" />
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className={cn(
                              'text-base font-black tabular-nums',
                              isEntree ? 'text-emerald-500' : 'text-red-500'
                            )}>
                              {config.dir}{m.quantite}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs text-[var(--text-muted)] hidden md:table-cell">
                            {formatCFA(m.montantTotal)}
                          </td>
                          <td className="px-6 py-3.5 hidden lg:table-cell">
                            <p className="text-xs text-[var(--text)] font-mono">
                              {m.lot.numeroLot ? (
                                <span className="bg-[var(--card-hover)] px-1.5 py-0.5 rounded">{m.lot.numeroLot}</span>
                              ) : (
                                <span className="text-[var(--text-faint)]">Lot #{m.lot.id}</span>
                              )}
                            </p>
                            {m.reference && (
                              <p className="text-xs text-[var(--text-faint)] mt-0.5">{m.reference}</p>
                            )}
                          </td>
                        </motion.tr>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-16 text-center">
                          <Activity size={32} className="mx-auto mb-2 opacity-20" />
                          <p className="text-sm text-[var(--text-muted)]">Aucun mouvement trouvé</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {page} / {totalPages} — {data?.total} mouvements</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (totalPages <= 7) pn = i + 1; else if (page <= 4) pn = i + 1; else if (page >= totalPages - 3) pn = totalPages - 6 + i; else pn = page - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === page ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
