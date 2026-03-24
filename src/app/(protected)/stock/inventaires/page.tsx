'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import {
  ClipboardList, ChevronLeft, ChevronRight, Plus, Eye,
  XCircle, CheckCircle2, Clock, AlertCircle, ChevronDown,
  Info, ArrowRight, Lightbulb, BarChart3, Calendar,
  Layers, RefreshCw, Filter, Milestone,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

type TypeInventaire = 'INITIAL' | 'PERIODIQUE' | 'PARTIEL' | 'FIN_DE_GESTION';
type StatutInventaire = 'EN_COURS' | 'VALIDE' | 'APPLIQUE' | 'ANNULE';

interface Inventaire {
  id: number;
  type: TypeInventaire;
  statut: StatutInventaire;
  reference?: string | null;
  notes?: string | null;
  dateDebut: string;
  dateFin?: string | null;
  _count: { lignes: number };
}

const TYPE_INFO: Record<TypeInventaire, {
  label: string; desc: string; icon: React.ElementType;
  color: string; bg: string; border: string;
}> = {
  INITIAL: {
    label: 'Inventaire initial',
    desc: 'À réaliser lors de l\'ouverture de la pharmacie. Photographie l\'état de départ du stock.',
    icon: Milestone,
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-950/30',
    border: 'border-blue-200 dark:border-blue-800/30',
  },
  PERIODIQUE: {
    label: 'Inventaire périodique',
    desc: 'Contrôle régulier (mensuel, trimestriel…). Permet de détecter les écarts au fur et à mesure.',
    icon: RefreshCw,
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    border: 'border-emerald-200 dark:border-emerald-800/30',
  },
  PARTIEL: {
    label: 'Inventaire partiel',
    desc: 'Ne concerne qu\'une partie du stock. Utile après un incident ciblé ou pour une catégorie spécifique.',
    icon: Filter,
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-amber-200 dark:border-amber-800/30',
  },
  FIN_DE_GESTION: {
    label: 'Fin de gestion',
    desc: 'Inventaire de clôture d\'exercice. Requis pour les bilans annuels et la remise de service.',
    icon: BarChart3,
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-950/30',
    border: 'border-purple-200 dark:border-purple-800/30',
  },
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

const selectCls = 'w-full px-3 py-2.5 text-sm bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 transition-all appearance-none cursor-pointer';
const inputCls = 'w-full px-3 py-2.5 text-sm bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 transition-all';
const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

// ── Create modal ───────────────────────────────────────────────────────────────

function CreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: number) => void }) {
  const [type, setType] = useState<TypeInventaire>('PERIODIQUE');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: object) => api.post('/inventaires', payload),
    onSuccess: (res) => {
      const id = res.data?.data?.id ?? res.data?.id;
      onCreated(id);
    },
    onError: (err: any) => setError(err?.response?.data?.message ?? 'Erreur'),
  });

  const info = TYPE_INFO[type];
  const TypeIcon = info.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
      >
        {/* Accent top */}
        <div className="h-1.5 bg-gradient-to-r from-teal-500 to-cyan-500" />

        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Démarrer un inventaire</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              L'inventaire sera créé immédiatement avec toutes les quantités virtuelles actuelles.
              Vous pourrez ensuite saisir les quantités physiques comptées.
            </p>
          </div>

          {/* Type selector */}
          <div>
            <label className={labelCls}>Type d'inventaire *</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(TYPE_INFO) as [TypeInventaire, typeof TYPE_INFO[TypeInventaire]][]).map(([k, v]) => {
                const Icon = v.icon;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setType(k)}
                    className={cn(
                      'flex items-start gap-2 p-3 rounded-xl border-2 text-left transition-all',
                      type === k ? `${v.border} ${v.bg}` : 'border-[var(--border)] hover:border-[var(--border-hover)]'
                    )}
                  >
                    <Icon size={14} className={cn('shrink-0 mt-0.5', type === k ? v.color : 'text-[var(--text-muted)]')} />
                    <div>
                      <p className={cn('text-xs font-bold', type === k ? v.color : 'text-[var(--text-muted)]')}>{v.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            {/* Description du type sélectionné */}
            <div className={cn('mt-3 flex items-start gap-2 p-3 rounded-xl border', info.bg, info.border)}>
              <Info size={12} className={cn('shrink-0 mt-0.5', info.color)} />
              <p className={cn('text-xs leading-relaxed', info.color)}>{info.desc}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Référence</label>
              <input type="text" value={reference} onChange={e => setReference(e.target.value)} placeholder="INV-2024-Q1" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Notes</label>
              <input type="text" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Contexte…" className={inputCls} />
            </div>
          </div>

          {/* Avertissement */}
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
            <Lightbulb size={12} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 dark:text-amber-300/80">
              Un seul inventaire peut être en cours à la fois. Les quantités virtuelles affichées représentent l'état du stock <strong>au moment de la création</strong>.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-700 dark:text-red-400">
              <AlertCircle size={12} className="shrink-0 mt-0.5" />
              <p className="text-xs">{error}</p>
            </div>
          )}

          <div className="flex gap-3 justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors">
              Annuler
            </button>
            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate({ type, reference: reference || undefined, notes: notes || undefined })}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              <ClipboardList size={14} />
              {createMutation.isPending ? 'Création…' : 'Démarrer l\'inventaire'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function InventairesPage() {
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data, isLoading } = useQuery<{ data: Inventaire[]; total: number; totalPages: number }>({
    queryKey: ['inventaires', page],
    queryFn: async () => {
      const res = await api.get(`/inventaires?page=${page}&limit=20`);
      return res.data?.data ?? res.data;
    },
  });

  const inventaires = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? 0;
  const enCours = inventaires.find(i => i.statut === 'EN_COURS' || i.statut === 'VALIDE');

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Inventaires physiques"
        subtitle="Réconciliez les quantités virtuelles avec les quantités réelles"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Inventaires' }]}
        actions={
          <button
            onClick={() => setShowCreate(true)}
            disabled={!!enCours}
            title={enCours ? 'Un inventaire est déjà en cours — terminez-le avant d\'en créer un nouveau' : ''}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm"
          >
            <Plus size={15} />
            Nouvel inventaire
          </button>
        }
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 space-y-6">

        {/* ── Bannière explicative ────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/30"
        >
          <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-teal-600 dark:text-teal-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-teal-800 dark:text-teal-200 mb-1">Comment fonctionne un inventaire ?</p>
            <p className="text-xs text-teal-700/80 dark:text-teal-300/80 leading-relaxed">
              L'inventaire compare ce que le système pense avoir (quantité <strong>virtuelle</strong>) avec ce que vous comptez physiquement (quantité <strong>réelle</strong>).
              Les écarts sont corrigés automatiquement selon la méthode FEFO : les sorties s'imputent sur les lots les plus proches de péremption en premier.
              Aucune correction manuelle n'est nécessaire — validez simplement l'inventaire.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            disabled={!!enCours}
            className="shrink-0 flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-800 transition-colors disabled:opacity-40"
          >
            {enCours ? 'En cours' : 'Démarrer'} <ArrowRight size={12} />
          </button>
        </motion.div>

        {/* ── Bannière "En cours" ─────────────────────────────────────── */}
        <AnimatePresence>
          {enCours && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="flex items-center justify-between p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border-2 border-amber-300 dark:border-amber-700/50 shadow-sm shadow-amber-100 dark:shadow-amber-950/20"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                  <Clock size={18} className="text-amber-600 animate-pulse" />
                </div>
                <div>
                  <p className="text-sm font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
                    Inventaire en cours
                    <span className="text-xs font-normal bg-amber-200 dark:bg-amber-800/50 px-2 py-0.5 rounded-full">#{enCours.id}</span>
                  </p>
                  <p className="text-xs text-amber-700/70 dark:text-amber-400/70 mt-0.5">
                    {TYPE_INFO[enCours.type].label} · Démarré le {formatDate(enCours.dateDebut)} · {enCours._count.lignes} médicaments à contrôler
                  </p>
                </div>
              </div>
              <Link
                href={`/stock/inventaires/${enCours.id}`}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors shadow-sm"
              >
                <Eye size={14} /> Reprendre l'inventaire
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Types d'inventaire (si aucun historique) ────────────────── */}
        {inventaires.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {(Object.entries(TYPE_INFO) as [TypeInventaire, typeof TYPE_INFO[TypeInventaire]][]).map(([k, v]) => {
              const Icon = v.icon;
              return (
                <div key={k} className={cn('flex items-start gap-3 p-4 rounded-2xl border', v.bg, v.border)}>
                  <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', v.bg)}>
                    <Icon size={16} className={v.color} />
                  </div>
                  <div>
                    <p className={cn('text-sm font-bold', v.color)}>{v.label}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">{v.desc}</p>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}

        {/* ── Stats ──────────────────────────────────────────────────── */}
        {total > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total inventaires', value: total, color: 'blue', icon: ClipboardList },
              { label: 'En cours / Validés', value: inventaires.filter(i => i.statut === 'EN_COURS' || i.statut === 'VALIDE').length, color: 'amber', icon: Clock },
              { label: 'Appliqués', value: inventaires.filter(i => i.statut === 'APPLIQUE').length, color: 'emerald', icon: CheckCircle2 },
              { label: 'Annulés', value: inventaires.filter(i => i.statut === 'ANNULE').length, color: 'red', icon: XCircle },
            ].map(({ label, value, color, icon: Icon }) => (
              <Card key={label}>
                <div className="p-4 flex items-center gap-3">
                  <div className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                    color === 'blue' && 'bg-blue-100 dark:bg-blue-950/30 text-blue-600',
                    color === 'amber' && 'bg-amber-100 dark:bg-amber-950/30 text-amber-600',
                    color === 'emerald' && 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-600',
                    color === 'red' && 'bg-red-100 dark:bg-red-950/30 text-red-500',
                  )}>
                    <Icon size={18} />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[var(--text)] tabular-nums">{value}</p>
                    <p className="text-xs text-[var(--text-muted)]">{label}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* ── Table ──────────────────────────────────────────────────── */}
        {total > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Layers size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Historique des inventaires</h3>
                  <p className="text-xs text-[var(--text-muted)]">{total} inventaire{total > 1 ? 's' : ''} · cliquez sur <Eye size={10} className="inline" /> pour consulter ou reprendre</p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {/* ── Mobile cards ── */}
              <div className="lg:hidden divide-y divide-[var(--border)]">
                {inventaires.map((inv, i) => {
                  const info = TYPE_INFO[inv.type];
                  const Icon = info.icon;
                  return (
                    <motion.div
                      key={inv.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.015 }}
                      className={cn('px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors', (inv.statut === 'EN_COURS' || inv.statut === 'VALIDE') && 'bg-amber-50/40 dark:bg-amber-950/10')}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5', info.bg, info.border)}>
                          <Icon size={16} className={info.color} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className={cn('text-sm font-semibold truncate', info.color)}>{info.label}</p>
                            <span className="text-xs text-[var(--text-faint)] flex items-center gap-1 shrink-0">
                              <Calendar size={10} /> {formatDate(inv.dateDebut)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs text-[var(--text-muted)]">{inv._count.lignes} médicament{inv._count.lignes > 1 ? 's' : ''}</span>
                            {inv.reference && <span className="text-xs font-mono text-[var(--text-faint)]">{inv.reference}</span>}
                            {inv.statut === 'EN_COURS' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-100 dark:bg-amber-950/30 px-2 py-0.5 rounded-full">
                                <Clock size={10} className="animate-pulse" /> En cours
                              </span>
                            ) : inv.statut === 'VALIDE' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-100 dark:bg-blue-950/30 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10} /> Validé
                              </span>
                            ) : inv.statut === 'APPLIQUE' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-100 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10} /> Appliqué
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-faint)] px-2 py-0.5 rounded-full">
                                <XCircle size={10} /> Annulé
                              </span>
                            )}
                          </div>
                          <div className="mt-2">
                            <Link
                              href={`/stock/inventaires/${inv.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-semibold"
                            >
                              <Eye size={11} /> {inv.statut === 'EN_COURS' ? 'Reprendre' : inv.statut === 'VALIDE' ? 'Appliquer' : 'Voir'}
                            </Link>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              {/* ── Desktop table ── */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                      <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">#</th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Référence</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider" title="Nombre de médicaments contrôlés">Médicaments</th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                        <div className="flex items-center gap-1"><Calendar size={10} /> Début</div>
                      </th>
                      <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Fin</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                      <th className="px-4 py-3.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {inventaires.map((inv, i) => {
                      const info = TYPE_INFO[inv.type];
                      const Icon = info.icon;
                      return (
                        <motion.tr
                          key={inv.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.015 }}
                          className={cn('hover:bg-[var(--card-hover)] transition-colors', (inv.statut === 'EN_COURS' || inv.statut === 'VALIDE') && 'bg-amber-50/40 dark:bg-amber-950/10')}
                        >
                          <td className="px-6 py-3.5">
                            <span className="text-xs font-mono text-[var(--text-muted)]">#{inv.id}</span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border', info.bg, info.border, info.color)}>
                              <Icon size={10} />
                              {info.label}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] font-mono hidden md:table-cell">
                            {inv.reference ?? <span className="text-[var(--text-faint)]">—</span>}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className="text-sm font-bold text-[var(--text)]">{inv._count.lignes}</span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                            {formatDate(inv.dateDebut)}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap hidden lg:table-cell">
                            {inv.dateFin ? formatDate(inv.dateFin) : <span className="text-[var(--text-faint)]">—</span>}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {inv.statut === 'EN_COURS' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-100 dark:bg-amber-950/30 px-2 py-0.5 rounded-full">
                                <Clock size={10} className="animate-pulse" /> En cours
                              </span>
                            ) : inv.statut === 'VALIDE' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-100 dark:bg-blue-950/30 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10} /> Validé
                              </span>
                            ) : inv.statut === 'APPLIQUE' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-100 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10} /> Appliqué
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-faint)] px-2 py-0.5 rounded-full">
                                <XCircle size={10} /> Annulé
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              href={`/stock/inventaires/${inv.id}`}
                              className="inline-flex items-center gap-1 p-1.5 rounded-lg hover:bg-[var(--primary)]/10 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors text-xs"
                              title={inv.statut === 'EN_COURS' ? 'Reprendre la saisie' : inv.statut === 'VALIDE' ? 'Appliquer au stock' : 'Voir le résultat'}
                            >
                              <Eye size={13} />
                            </Link>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {page} / {totalPages}</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      const pn = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold', pn === page ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        )}

      </div>

      <AnimatePresence>
        {showCreate && (
          <CreateModal
            onClose={() => setShowCreate(false)}
            onCreated={(id) => {
              queryClient.invalidateQueries({ queryKey: ['inventaires'] });
              router.push(`/stock/inventaires/${id}`);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
