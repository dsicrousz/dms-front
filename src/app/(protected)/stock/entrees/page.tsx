'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  PackagePlus, X, ChevronLeft, ChevronRight, Calendar, Package,
  Filter, AlertTriangle, Pill, Truck, CheckCircle2, XCircle, Clock,
  Trash2,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

const TYPE_ENTREE = ['INVENTAIRE_INITIAL', 'ACHAT', 'DON_RECU', 'CORRECTION_INVENTAIRE', 'RETOUR_FOURNISSEUR'] as const;

type ExpiryFilter = 'all' | 'actif' | 'expiring30' | 'expiring90' | 'expired';

interface Lot {
  id: number;
  medicamentId: number;
  medicament: { id: number; dci: string; nomCommercial?: string; forme: string };
  fournisseur?: { id: number; nom: string };
  donateur?: string;
  numeroLot?: string;
  typeEntree: string;
  quantiteInitiale: number;
  quantiteActuelle: number;
  dateReception: string;
  datePeremption?: string;
  prixAchatUnitaire?: number;
  reference?: string;
  actif: boolean;
}

interface Medicament {
  id: number;
  dci: string;
  nomCommercial?: string;
  forme: string;
  stockActuel: number;
}

interface Fournisseur {
  id: number;
  nom: string;
}

interface CreateLotForm {
  medicamentId: number;
  fournisseurId?: number;
  typeEntree: string;
  donateur?: string;
  numeroLot?: string;
  quantiteInitiale: number;
  dateReception?: string;
  dateFabrication?: string;
  datePeremption?: string;
  prixAchatUnitaire?: number;
  reference?: string;
  notes?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysUntilExpiry(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

const ENTREE_LABELS: Record<string, string> = {
  INVENTAIRE_INITIAL: 'Inventaire initial',
  ACHAT: 'Achat',
  DON_RECU: 'Don reçu',
  CORRECTION_INVENTAIRE: 'Correction',
  RETOUR_FOURNISSEUR: 'Retour fournisseur',
};

const ENTREE_COLORS: Record<string, string> = {
  INVENTAIRE_INITIAL: 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40',
  ACHAT: 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40',
  DON_RECU: 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/40',
  CORRECTION_INVENTAIRE: 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40',
  RETOUR_FOURNISSEUR: 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800/40',
};

const EXPIRY_TABS: { key: ExpiryFilter; label: string; color?: string }[] = [
  { key: 'all',        label: 'Tous' },
  { key: 'actif',      label: 'Actifs' },
  { key: 'expiring30', label: '< 30j',   color: 'text-red-500' },
  { key: 'expiring90', label: '< 90j',   color: 'text-amber-500' },
  { key: 'expired',    label: 'Périmés', color: 'text-red-600' },
];

const ITEMS_PER_PAGE = 20;

// ── Page ──────────────────────────────────────────────────────────────────────

export default function EntreesStockPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [medicamentFilter, setMedicamentFilter] = useState<number | undefined>();
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('all');
  const [confirmPeremption, setConfirmPeremption] = useState<Lot | null>(null);

  const { data: lots, isLoading } = useQuery<Lot[]>({
    queryKey: ['stock-lots', medicamentFilter],
    queryFn: async () => {
      const params = medicamentFilter ? `?medicamentId=${medicamentFilter}` : '';
      const res = await api.get(`/stock/lots${params}`);
      return res.data.data ?? res.data;
    },
  });

  const { data: medicaments } = useQuery<{ data: Medicament[] }>({
    queryKey: ['medicaments-list'],
    queryFn: async () => {
      const res = await api.get('/medicaments?limit=200&actif=true');
      return res.data.data ?? res.data;
    },
  });

  const { data: fournisseurs } = useQuery<{ data: Fournisseur[] }>({
    queryKey: ['fournisseurs-list'],
    queryFn: async () => {
      const res = await api.get('/fournisseurs?limit=100&actif=true');
      return res.data.data ?? res.data;
    },
  });

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<CreateLotForm>();
  const typeEntree = watch('typeEntree');

  const createMutation = useMutation({
    mutationFn: (data: CreateLotForm) => api.post('/stock/lots', {
      ...data,
      medicamentId: Number(data.medicamentId),
      fournisseurId: data.fournisseurId ? Number(data.fournisseurId) : undefined,
      quantiteInitiale: Number(data.quantiteInitiale),
      prixAchatUnitaire: data.prixAchatUnitaire ? Number(data.prixAchatUnitaire) : undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock-lots'] });
      qc.invalidateQueries({ queryKey: ['stock-etat'] });
      qc.invalidateQueries({ queryKey: ['medicaments-list'] });
      toast.success('Lot enregistré', 'L\'entrée de stock a été ajoutée avec succès.');
      setShowForm(false);
      reset();
    },
  });

  // ── Mutation péremption ──────────────────────────────────────────────────────
  const peremptionMutation = useMutation({
    mutationFn: (lot: Lot) => api.post('/stock/sorties', {
      medicamentId: lot.medicamentId,
      motif: 'PEREMPTION',
      quantite: lot.quantiteActuelle,
      notes: `Traitement péremption — lot ${lot.numeroLot ?? `#${lot.id}`} — périmé le ${fmtDate(lot.datePeremption)}`,
    }),
    onSuccess: (_, lot) => {
      qc.invalidateQueries({ queryKey: ['stock-lots'] });
      qc.invalidateQueries({ queryKey: ['stock-etat'] });
      qc.invalidateQueries({ queryKey: ['stock-mouvements'] });
      toast.success('Péremption enregistrée', `${lot.quantiteActuelle} unités sorties du stock.`);
      setConfirmPeremption(null);
    },
    onError: (e) => {
      toast.error('Erreur', getErrorMessage(e));
    },
  });

  // ── Données filtrées ─────────────────────────────────────────────────────────
  const allLots = lots ?? [];
  const filtered = useMemo(() => {
    let result = allLots;
    const now = Date.now();

    // Filtre texte
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(l =>
        l.medicament.dci.toLowerCase().includes(q) ||
        l.medicament.nomCommercial?.toLowerCase().includes(q) ||
        l.numeroLot?.toLowerCase().includes(q) ||
        l.fournisseur?.nom.toLowerCase().includes(q)
      );
    }

    // Filtre péremption
    if (expiryFilter === 'expired') {
      result = result.filter(l => l.datePeremption && new Date(l.datePeremption).getTime() < now);
    } else if (expiryFilter === 'expiring30') {
      result = result.filter(l => l.datePeremption && new Date(l.datePeremption).getTime() >= now && new Date(l.datePeremption).getTime() - now < 30 * 86400000);
    } else if (expiryFilter === 'expiring90') {
      result = result.filter(l => l.datePeremption && new Date(l.datePeremption).getTime() >= now && new Date(l.datePeremption).getTime() - now < 90 * 86400000);
    } else if (expiryFilter === 'actif') {
      result = result.filter(l => l.actif && (!l.datePeremption || new Date(l.datePeremption).getTime() >= now));
    }

    return result;
  }, [allLots, search, expiryFilter]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const pageLots = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const medList = Array.isArray(medicaments) ? medicaments : (medicaments as any)?.data ?? [];
  const fourList = Array.isArray(fournisseurs) ? fournisseurs : (fournisseurs as any)?.data ?? [];

  // Stats
  const now = Date.now();
  const stats = useMemo(() => ({
    total: allLots.length,
    actifs: allLots.filter(l => l.actif && (!l.datePeremption || new Date(l.datePeremption).getTime() >= now)).length,
    expiring30: allLots.filter(l => l.datePeremption && l.actif && new Date(l.datePeremption).getTime() >= now && new Date(l.datePeremption).getTime() - now < 30 * 86400000).length,
    expired: allLots.filter(l => l.datePeremption && new Date(l.datePeremption).getTime() < now && l.quantiteActuelle > 0).length,
    epuises: allLots.filter(l => !l.actif && (!l.datePeremption || new Date(l.datePeremption).getTime() >= now)).length,
  }), [allLots]);

  const inputCls = 'w-full px-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Entrées de stock"
        subtitle="Réceptions, achats et corrections d'inventaire"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Entrées' }]}
        actions={
          <Button size="sm" onClick={() => setShowForm(true)}>
            <PackagePlus size={14} className="mr-1.5" /> Nouvelle entrée
          </Button>
        }
      />

      <div className="flex-1 overflow-auto p-6 lg:p-8 space-y-6">

        {/* ── Stats ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <EStatCard label="Total lots" value={stats.total} icon={Package} gradient="from-blue-500 to-cyan-600" textColor="text-blue-600 dark:text-blue-400" onClick={() => { setExpiryFilter('all'); setPage(1); }} />
          <EStatCard label="Lots actifs" value={stats.actifs} icon={CheckCircle2} gradient="from-emerald-500 to-teal-600" textColor="text-emerald-600 dark:text-emerald-400" onClick={() => { setExpiryFilter('actif'); setPage(1); }} />
          <EStatCard label="< 30 jours" value={stats.expiring30} icon={Clock} gradient="from-orange-500 to-red-500" textColor="text-orange-600 dark:text-orange-400" pulse={stats.expiring30 > 0} onClick={() => { setExpiryFilter('expiring30'); setPage(1); }} />
          <EStatCard label="Périmés (stock > 0)" value={stats.expired} icon={AlertTriangle} gradient="from-red-500 to-rose-600" textColor="text-red-600 dark:text-red-400" pulse={stats.expired > 0} onClick={() => { setExpiryFilter('expired'); setPage(1); }} />
          <EStatCard label="Lots épuisés" value={stats.epuises} icon={XCircle} gradient="from-gray-500 to-slate-600" textColor="text-gray-600 dark:text-gray-400" onClick={() => { setExpiryFilter('all'); setPage(1); }} />
        </motion.div>

        {/* ── Bannière alerte périmés ────────────────────────────── */}
        <AnimatePresence>
          {stats.expired > 0 && expiryFilter !== 'expired' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-3 px-4 py-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl"
            >
              <AlertTriangle size={16} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-700 dark:text-red-400 font-medium flex-1">
                <span className="font-bold">{stats.expired} lot{stats.expired > 1 ? 's' : ''} périmé{stats.expired > 1 ? 's' : ''}</span> avec du stock restant — traitement requis.
              </p>
              <button
                onClick={() => { setExpiryFilter('expired'); setPage(1); }}
                className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap"
              >
                Voir les lots →
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main card ───────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
                    <PackagePlus size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Lots en stock</h3>
                    <p className="text-xs text-[var(--text-muted)]">{filtered.length} lot{filtered.length > 1 ? 's' : ''} affichés</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Tabs péremption */}
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    {EXPIRY_TABS.map(({ key, label, color }) => {
                      const count = key === 'all' ? allLots.length
                        : key === 'actif' ? stats.actifs
                        : key === 'expiring30' ? stats.expiring30
                        : key === 'expiring90' ? allLots.filter(l => l.datePeremption && new Date(l.datePeremption).getTime() >= now && new Date(l.datePeremption).getTime() - now < 90 * 86400000).length
                        : stats.expired;
                      return (
                        <button
                          key={key}
                          onClick={() => { setExpiryFilter(key); setPage(1); }}
                          className={cn(
                            'px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1',
                            expiryFilter === key ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]',
                            expiryFilter !== key && color
                          )}
                        >
                          {label}
                          {(key === 'expiring30' || key === 'expired') && count > 0 && (
                            <span className={cn('text-[10px] font-bold px-1 rounded-full', key === 'expired' ? 'bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400' : 'bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400')}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Filtre médicament */}
                  <div className="relative">
                    <Filter size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
                    <select
                      value={medicamentFilter ?? ''}
                      onChange={(e) => { setMedicamentFilter(e.target.value ? Number(e.target.value) : undefined); setPage(1); }}
                      className="pl-8 pr-6 py-2 text-xs bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 hover:border-[var(--border-hover)] transition-all min-w-[180px] appearance-none cursor-pointer"
                    >
                      <option value="">Tous les médicaments</option>
                      {medList.map((m: Medicament) => <option key={m.id} value={m.id}>{m.dci}</option>)}
                    </select>
                  </div>
                  <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Lot, médicament, fournisseur..." className="w-52" />
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                      <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">N° Lot</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Qté</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Réception</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Péremption</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Fournisseur</th>
                      <th className="text-center px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {pageLots.map((lot, i) => {
                      const days = daysUntilExpiry(lot.datePeremption);
                      const expired = days !== null && days < 0;
                      const soon30 = days !== null && days >= 0 && days < 30;
                      const soon90 = days !== null && days >= 0 && days < 90;
                      const canTraiter = expired && lot.quantiteActuelle > 0;
                      const usedPct = lot.quantiteInitiale > 0 ? ((lot.quantiteInitiale - lot.quantiteActuelle) / lot.quantiteInitiale) * 100 : 0;

                      return (
                        <motion.tr
                          key={lot.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.015 }}
                          className={cn(
                            'hover:bg-[var(--card-hover)] transition-colors',
                            expired && lot.quantiteActuelle > 0 && 'bg-red-50/30 dark:bg-red-950/10'
                          )}
                        >
                          {/* Médicament */}
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border',
                                expired ? 'bg-red-50 dark:bg-red-950/30 text-red-500 border-red-200 dark:border-red-800/40' :
                                soon30 ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-500 border-orange-200 dark:border-orange-800/40' :
                                'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 border-emerald-200 dark:border-emerald-800/40'
                              )}>
                                <Pill size={13} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[var(--text)] truncate">{lot.medicament.dci}</p>
                                {lot.medicament.nomCommercial && <p className="text-xs text-[var(--text-muted)] truncate">{lot.medicament.nomCommercial}</p>}
                              </div>
                            </div>
                          </td>

                          {/* N° Lot */}
                          <td className="px-4 py-3.5">
                            {lot.numeroLot
                              ? <span className="font-mono text-xs text-[var(--text)] bg-[var(--card-hover)] px-2 py-0.5 rounded-md">{lot.numeroLot}</span>
                              : <span className="text-[var(--text-faint)] text-xs">—</span>
                            }
                          </td>

                          {/* Type */}
                          <td className="px-4 py-3.5 text-center">
                            <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-semibold border', ENTREE_COLORS[lot.typeEntree] ?? 'bg-gray-50 dark:bg-gray-950/30 text-gray-500 border-gray-200 dark:border-gray-800/40')}>
                              {ENTREE_LABELS[lot.typeEntree] ?? lot.typeEntree}
                            </span>
                          </td>

                          {/* Quantité */}
                          <td className="px-4 py-3.5 text-center">
                            <div className="flex flex-col items-center">
                              <span className={cn('text-sm font-bold tabular-nums', expired && lot.quantiteActuelle > 0 ? 'text-red-500' : 'text-[var(--text)]')}>
                                {lot.quantiteActuelle}
                              </span>
                              <div className="w-12 h-1 bg-[var(--border)] rounded-full overflow-hidden mt-1">
                                <div className={cn('h-full rounded-full transition-all', expired ? 'bg-red-400' : 'bg-emerald-400')} style={{ width: `${100 - usedPct}%` }} />
                              </div>
                              <span className="text-[9px] text-[var(--text-faint)]">/{lot.quantiteInitiale}</span>
                            </div>
                          </td>

                          {/* Réception */}
                          <td className="px-4 py-3.5 text-center text-xs text-[var(--text-muted)] hidden md:table-cell">
                            {fmtDate(lot.dateReception)}
                          </td>

                          {/* Péremption */}
                          <td className="px-4 py-3.5 text-center">
                            {lot.datePeremption ? (
                              <div>
                                <span className={cn(
                                  'text-xs font-medium',
                                  expired ? 'text-red-500 font-bold' :
                                  soon30 ? 'text-orange-500 font-semibold' :
                                  soon90 ? 'text-amber-500' : 'text-[var(--text-muted)]'
                                )}>
                                  {fmtDate(lot.datePeremption)}
                                </span>
                                {days !== null && (
                                  <p className={cn('text-[10px] mt-0.5', expired ? 'text-red-400' : 'text-[var(--text-faint)]')}>
                                    {expired ? `expiré il y a ${Math.abs(days)}j` : `dans ${days}j`}
                                  </p>
                                )}
                              </div>
                            ) : <span className="text-[var(--text-faint)]">—</span>}
                          </td>

                          {/* Fournisseur */}
                          <td className="px-4 py-3.5 text-center hidden lg:table-cell">
                            {lot.fournisseur ? (
                              <span className="flex items-center gap-1 justify-center text-xs text-[var(--text-muted)]">
                                <Truck size={11} className="text-[var(--text-faint)]" />{lot.fournisseur.nom}
                              </span>
                            ) : lot.donateur ? (
                              <span className="text-xs text-purple-600 dark:text-purple-400">🤝 {lot.donateur}</span>
                            ) : <span className="text-[var(--text-faint)]">—</span>}
                          </td>

                          {/* Statut / Action */}
                          <td className="px-6 py-3.5 text-center">
                            {canTraiter ? (
                              <button
                                onClick={() => setConfirmPeremption(lot)}
                                className="flex items-center gap-1.5 mx-auto px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 text-xs font-semibold hover:bg-red-200 dark:hover:bg-red-950/50 transition-all"
                              >
                                <Trash2 size={11} /> Traiter
                              </button>
                            ) : expired ? (
                              <Badge variant="default">Périmé · épuisé</Badge>
                            ) : !lot.actif ? (
                              <Badge variant="default">Épuisé</Badge>
                            ) : (
                              <Badge variant="success" dot>Actif</Badge>
                            )}
                          </td>
                        </motion.tr>
                      );
                    })}
                    {pageLots.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-16 text-center">
                          <Package size={32} className="mx-auto mb-2 opacity-20" />
                          <p className="text-sm text-[var(--text-muted)]">
                            {expiryFilter === 'expired' ? 'Aucun lot périmé avec du stock restant' :
                             expiryFilter === 'expiring30' ? 'Aucun lot expirant dans les 30 prochains jours' :
                             expiryFilter === 'expiring90' ? 'Aucun lot expirant dans les 90 prochains jours' :
                             'Aucun lot enregistré'}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {page}/{totalPages} — {filtered.length} lots</p>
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

      {/* ── Modal confirmation péremption ──────────────────────────────────────── */}
      <AnimatePresence>
        {confirmPeremption && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" onClick={() => setConfirmPeremption(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
            >
              <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-2xl w-full max-w-md pointer-events-auto">
                {/* Header danger */}
                <div className="h-1.5 bg-gradient-to-r from-red-500 to-rose-600 rounded-t-2xl" />
                <div className="p-6">
                  <div className="flex items-start gap-4 mb-5">
                    <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center text-red-500 shrink-0">
                      <Trash2 size={22} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[var(--text)]">Traiter la péremption</h3>
                      <p className="text-sm text-[var(--text-muted)] mt-0.5">
                        Cette action sortira définitivement les unités périmées du stock.
                      </p>
                    </div>
                  </div>

                  {/* Détails du lot */}
                  <div className="rounded-xl bg-[var(--card-hover)] border border-[var(--border)] p-4 space-y-2 mb-5">
                    <div className="flex justify-between text-sm">
                      <span className="text-[var(--text-muted)]">Médicament</span>
                      <span className="font-semibold text-[var(--text)]">{confirmPeremption.medicament.dci}</span>
                    </div>
                    {confirmPeremption.numeroLot && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[var(--text-muted)]">N° lot</span>
                        <span className="font-mono text-[var(--text)]">{confirmPeremption.numeroLot}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-[var(--text-muted)]">Date péremption</span>
                      <span className="font-semibold text-red-500">{fmtDate(confirmPeremption.datePeremption)}</span>
                    </div>
                    <div className="flex justify-between text-sm pt-2 border-t border-[var(--border)]">
                      <span className="text-[var(--text-muted)]">Quantité à sortir</span>
                      <span className="font-black text-red-500 text-base">{confirmPeremption.quantiteActuelle} unités</span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button variant="secondary" className="flex-1" onClick={() => setConfirmPeremption(null)}>
                      Annuler
                    </Button>
                    <Button
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0"
                      loading={peremptionMutation.isPending}
                      onClick={() => peremptionMutation.mutate(confirmPeremption)}
                    >
                      <Trash2 size={14} /> Confirmer la sortie
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Drawer: nouvelle entrée ────────────────────────────────────────────── */}
      <AnimatePresence>
        {showForm && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={() => { setShowForm(false); reset(); }} />
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 h-full w-full max-w-lg bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden"
            >
              <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-600 shrink-0" />
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm"><PackagePlus size={16} /></div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text)]">Nouvelle entrée de stock</h2>
                    <p className="text-xs text-[var(--text-muted)]">Enregistrer un lot</p>
                  </div>
                </div>
                <button onClick={() => { setShowForm(false); reset(); }} className="w-8 h-8 rounded-lg hover:bg-[var(--card-hover)] flex items-center justify-center text-[var(--text-muted)] transition-colors"><X size={16} /></button>
              </div>

              <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="flex-1 overflow-y-auto p-6 space-y-5">
                {createMutation.isError && (
                  <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
                    <AlertTriangle size={14} />{getErrorMessage(createMutation.error)}
                  </div>
                )}

                {/* Médicament */}
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Pill size={12} /> Médicament</p>
                  <div className="pt-2">
                    <label className={labelCls}>Médicament *</label>
                    <select {...register('medicamentId', { required: true })} className={cn(inputCls, errors.medicamentId && 'border-[var(--danger)]')}>
                      <option value="">Sélectionner...</option>
                      {medList.map((m: Medicament) => <option key={m.id} value={m.id}>{m.dci}{m.nomCommercial ? ` — ${m.nomCommercial}` : ''} (stock: {m.stockActuel})</option>)}
                    </select>
                  </div>
                </div>

                {/* Type d'entrée */}
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><PackagePlus size={12} /> Type d'entrée</p>
                  <div className="pt-2">
                    <div className="grid grid-cols-1 gap-2">
                      {TYPE_ENTREE.map(t => {
                        const colors: Record<string, string> = {
                          ACHAT: 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400',
                          DON_RECU: 'border-purple-400 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400',
                          INVENTAIRE_INITIAL: 'border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400',
                          CORRECTION_INVENTAIRE: 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400',
                          RETOUR_FOURNISSEUR: 'border-orange-400 bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400',
                        };
                        const descs: Record<string, string> = {
                          ACHAT: 'Réception suite à une commande fournisseur',
                          DON_RECU: 'Médicaments reçus en don (ONG, partenaires...)',
                          INVENTAIRE_INITIAL: 'Saisie du stock initial lors de l\'ouverture',
                          CORRECTION_INVENTAIRE: 'Rectification après inventaire physique',
                          RETOUR_FOURNISSEUR: 'Retour de marchandise envoyée au fournisseur',
                        };
                        const selected = typeEntree === t;
                        return (
                          <label key={t} className={cn('flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all', selected ? colors[t] : 'border-[var(--border)] hover:border-[var(--border-hover)] bg-[var(--card-hover)]')}>
                            <input type="radio" value={t} {...register('typeEntree', { required: true })} className="accent-[var(--primary)]" />
                            <div>
                              <p className="text-sm font-semibold">{ENTREE_LABELS[t]}</p>
                              <p className="text-xs opacity-70">{descs[t]}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    {errors.typeEntree && <p className="text-xs text-[var(--danger)] mt-1">Sélectionner un type d'entrée</p>}
                  </div>
                </div>

                {/* Quantité & lot */}
                {typeEntree && (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><PackagePlus size={12} /> Quantité & lot</p>
                    <div className="pt-2">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Quantité reçue *</label>
                          <input type="number" min={1} {...register('quantiteInitiale', { required: true, min: 1 })} className={cn(inputCls, errors.quantiteInitiale && 'border-[var(--danger)]')} />
                        </div>
                        <div>
                          <label className={labelCls}>N° lot fabricant</label>
                          <input type="text" {...register('numeroLot')} className={inputCls} placeholder="BN2025-001" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Dates */}
                {typeEntree && (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Calendar size={12} /> Dates</p>
                    <div className="pt-2 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Date réception</label>
                          <input type="date" {...register('dateReception')} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>Date fabrication</label>
                          <input type="date" {...register('dateFabrication')} className={inputCls} />
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20">
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-1.5">
                          <Calendar size={12} /> Date de péremption <span className="normal-case font-normal">(FEFO)</span>
                        </label>
                        <input type="date" {...register('datePeremption')} className={inputCls} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Contextuel fournisseur/don */}
                {(typeEntree === 'ACHAT' || typeEntree === 'RETOUR_FOURNISSEUR') ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Truck size={12} /> Fournisseur & financier</p>
                    <div className="pt-2 space-y-3">
                      <div>
                        <label className={labelCls}>Fournisseur {typeEntree === 'ACHAT' ? '*' : ''}</label>
                        <select {...register('fournisseurId', { required: typeEntree === 'ACHAT' })} className={cn(inputCls, errors.fournisseurId && 'border-[var(--danger)]')}>
                          <option value="">Sélectionner un fournisseur...</option>
                          {fourList.map((f: Fournisseur) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                        </select>
                        {errors.fournisseurId && <p className="text-xs text-[var(--danger)] mt-1">Fournisseur requis pour un achat</p>}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Prix achat unitaire (FCFA)</label>
                          <input type="number" min={0} step="0.01" {...register('prixAchatUnitaire')} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>N° facture / bon de livraison</label>
                          <input type="text" {...register('reference')} className={inputCls} placeholder="FAC-2025-001" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : typeEntree === 'DON_RECU' ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Truck size={12} /> Informations du don</p>
                    <div className="pt-2 space-y-3">
                      <div>
                        <label className={labelCls}>Nom du donateur *</label>
                        <input type="text" {...register('donateur', { required: true })} className={cn(inputCls, errors.donateur && 'border-[var(--danger)]')} placeholder="ONG Santé Pour Tous..." />
                        {errors.donateur && <p className="text-xs text-[var(--danger)] mt-1">Nom du donateur requis</p>}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Valeur estimée (FCFA)</label>
                          <input type="number" min={0} step="0.01" {...register('prixAchatUnitaire')} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>Référence</label>
                          <input type="text" {...register('reference')} className={inputCls} placeholder="DON-2025-001" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (typeEntree === 'INVENTAIRE_INITIAL' || typeEntree === 'CORRECTION_INVENTAIRE') ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Truck size={12} /> Informations complémentaires</p>
                    <div className="pt-2">
                      <label className={labelCls}>Référence interne</label>
                      <input type="text" {...register('reference')} className={inputCls} placeholder="INV-2025-001" />
                    </div>
                  </div>
                ) : null}

                <div>
                  <label className={labelCls}>Notes</label>
                  <textarea {...register('notes')} rows={2} className={cn(inputCls, 'resize-none')} />
                </div>

                <div className="flex gap-3 pt-3 border-t border-[var(--border)]">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => { setShowForm(false); reset(); }}>Annuler</Button>
                  <Button type="submit" className="flex-1" loading={createMutation.isPending}>
                    <PackagePlus size={14} /> Enregistrer
                  </Button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────

function EStatCard({
  label, value, icon: Icon, gradient, textColor, pulse, onClick,
}: {
  label: string; value: number; icon: React.ElementType;
  gradient: string; textColor: string; pulse?: boolean; onClick?: () => void;
}) {
  return (
    <Card>
      <CardBody className="p-4">
        <button className="flex items-center gap-3 w-full text-left" onClick={onClick}>
          <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0 relative', gradient)}>
            <Icon size={18} />
            {pulse && value > 0 && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-[var(--card)] animate-pulse" />}
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p>
            <p className={cn('text-lg font-black', textColor)}>{value}</p>
          </div>
        </button>
      </CardBody>
    </Card>
  );
}
