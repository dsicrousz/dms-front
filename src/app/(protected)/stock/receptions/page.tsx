'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import {
  PackagePlus, ChevronLeft, ChevronRight, Plus, Eye, XCircle,
  Truck, Gift, Calendar, Package, Info, ArrowRight, Hash,
  CheckCircle2, TrendingUp,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Reception {
  id: number;
  type: 'ACHAT' | 'DON_RECU';
  statut: 'VALIDEE' | 'ANNULEE';
  fournisseur?: { id: number; nom: string } | null;
  donateur?: string | null;
  reference?: string | null;
  dateReception: string;
  montantTotal?: number | null;
  notes?: string | null;
  _count: { lots: number };
  createdAt: string;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatCFA(n?: number | null) {
  if (n == null) return '—';
  return n.toLocaleString('fr-FR') + ' FCFA';
}

// ── Empty state ────────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="px-6 py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-100 to-cyan-100 dark:from-blue-950/40 dark:to-cyan-950/40 flex items-center justify-center mx-auto mb-4">
        <PackagePlus size={28} className="text-blue-500" />
      </div>
      <h3 className="text-base font-bold text-[var(--text)] mb-2">Aucune réception enregistrée</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto mb-6 leading-relaxed">
        Commencez par enregistrer votre première livraison fournisseur ou votre premier don de médicaments.
      </p>
      <Link
        href="/stock/receptions/nouvelle"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
      >
        <Plus size={14} /> Enregistrer une réception
      </Link>
      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-3 max-w-md mx-auto text-left">
        <div className="p-3 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
          <div className="flex items-center gap-2 mb-1">
            <Truck size={13} className="text-emerald-500" />
            <span className="text-xs font-semibold text-[var(--text)]">Achat fournisseur</span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">Enregistrez les achats avec N° de facture, fournisseur, et prix d'achat.</p>
        </div>
        <div className="p-3 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
          <div className="flex items-center gap-2 mb-1">
            <Gift size={13} className="text-violet-500" />
            <span className="text-xs font-semibold text-[var(--text)]">Don reçu</span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">Saisissez les dons de médicaments reçus d'organisations ou de particuliers.</p>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ReceptionsPage() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ data: Reception[]; total: number; totalPages: number }>({
    queryKey: ['receptions', page],
    queryFn: async () => {
      const res = await api.get(`/receptions?page=${page}&limit=20`);
      return res.data?.data ?? res.data;
    },
  });

  const annulerMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/receptions/${id}/annuler`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['receptions'] }),
  });

  const receptions = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? 0;

  if (isLoading) return <PageSpinner />;

  const achats = receptions.filter(r => r.type === 'ACHAT' && r.statut === 'VALIDEE');
  const dons = receptions.filter(r => r.type === 'DON_RECU' && r.statut === 'VALIDEE');
  const totalLots = receptions.reduce((s, r) => s + r._count.lots, 0);
  const montantTotal = receptions.reduce((s, r) => s + (r.montantTotal ?? 0), 0);

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Réceptions de stock"
        subtitle="Gérez les entrées de médicaments : achats fournisseurs et dons"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Réceptions' }]}
        actions={
          <Link
            href="/stock/receptions/nouvelle"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
          >
            <Plus size={15} />
            Nouvelle réception
          </Link>
        }
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 space-y-6">

        {/* ── Bannière explicative ─────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30"
        >
          <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200 mb-1">Comment fonctionne une réception ?</p>
            <p className="text-xs text-blue-700/80 dark:text-blue-300/80 leading-relaxed">
              Une réception regroupe <strong>plusieurs lots de médicaments</strong> arrivés en même temps (une seule livraison).
              Vous saisissez une fois les informations communes (fournisseur, N° facture, date) et ajoutez autant de lots que nécessaire.
              Chaque lot rejoint automatiquement le stock et un mouvement d'entrée est créé pour la traçabilité.
            </p>
          </div>
          <Link
            href="/stock/receptions/nouvelle"
            className="shrink-0 flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            Commencer <ArrowRight size={12} />
          </Link>
        </motion.div>

        {/* ── KPI Cards ────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <Card className="group">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/30 flex items-center justify-center">
                  <PackagePlus size={16} className="text-blue-600" />
                </div>
                <TrendingUp size={14} className="text-[var(--text-faint)]" />
              </div>
              <p className="text-2xl font-black text-[var(--text)] tabular-nums">{total}</p>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">Réceptions totales</p>
            </div>
          </Card>

          <Card className="group">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/30 flex items-center justify-center">
                  <Truck size={16} className="text-emerald-600" />
                </div>
              </div>
              <p className="text-2xl font-black text-[var(--text)] tabular-nums">{achats.length}</p>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">Achats fournisseurs</p>
            </div>
          </Card>

          <Card className="group">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950/30 flex items-center justify-center">
                  <Gift size={16} className="text-violet-600" />
                </div>
              </div>
              <p className="text-2xl font-black text-[var(--text)] tabular-nums">{dons.length}</p>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">Dons reçus</p>
            </div>
          </Card>

          <Card className="group">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/30 flex items-center justify-center">
                  <Package size={16} className="text-cyan-600" />
                </div>
              </div>
              <p className="text-2xl font-black text-[var(--text)] tabular-nums">{totalLots}</p>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">Lots réceptionnés</p>
              {montantTotal > 0 && (
                <p className="text-[10px] text-[var(--text-faint)] mt-1">{montantTotal.toLocaleString('fr-FR')} FCFA investis</p>
              )}
            </div>
          </Card>
        </motion.div>

        {/* ── Table ────────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                    <PackagePlus size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Historique des réceptions</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {total} réception{total > 1 ? 's' : ''} · cliquez sur <Eye size={10} className="inline" /> pour voir le détail des lots
                    </p>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {receptions.length === 0 ? (
                <EmptyState />
              ) : (
                <>
                  {/* ── Mobile cards ── */}
                  <div className="lg:hidden divide-y divide-[var(--border)]">
                    {receptions.map((r, i) => (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.015 }}
                        className={cn('px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors', r.statut === 'ANNULEE' && 'opacity-50')}
                      >
                        <div className="flex items-start gap-3">
                          <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5',
                            r.type === 'ACHAT'
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/30'
                              : 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-800/30'
                          )}>
                            {r.type === 'ACHAT'
                              ? <Truck size={16} className="text-emerald-600" />
                              : <Gift size={16} className="text-violet-600" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <p className="text-sm font-semibold text-[var(--text)] truncate">
                                {r.type === 'ACHAT' ? (r.fournisseur?.nom ?? 'Non renseigné') : (r.donateur ?? 'Anonyme')}
                              </p>
                              <span className="text-xs text-[var(--text-faint)] flex items-center gap-1 shrink-0">
                                <Calendar size={10} /> {formatDate(r.dateReception)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                <Package size={10} /> {r._count.lots} lot{r._count.lots > 1 ? 's' : ''}
                              </span>
                              {r.montantTotal != null && r.montantTotal > 0 && (
                                <span className="text-xs text-[var(--text-muted)] font-mono">{formatCFA(r.montantTotal)}</span>
                              )}
                              {r.statut === 'VALIDEE' ? (
                                <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 size={10} /> Validée
                                </span>
                              ) : (
                                <span className="flex items-center gap-1 text-xs text-[var(--text-faint)]">
                                  <XCircle size={10} /> Annulée
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <Link
                                href={`/stock/receptions/${r.id}`}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-semibold"
                              >
                                <Eye size={11} /> Détail
                              </Link>
                              {r.statut === 'VALIDEE' && (
                                <button
                                  onClick={() => { if (confirm(`Annuler la réception #${r.id} ?\nAttention : cela ne retirera pas les lots du stock.`)) annulerMutation.mutate(r.id); }}
                                  disabled={annulerMutation.isPending}
                                  className="px-2.5 py-1 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/30 text-red-500 text-xs font-semibold disabled:opacity-50"
                                >
                                  Annuler
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                  {/* ── Desktop table ── */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Date</th>
                          <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
                          <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Fournisseur / Donateur</th>
                          <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">
                            <span title="N° facture ou bon de commande">Réf. facture</span>
                          </th>
                          <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                            <span title="Nombre de lots de médicaments dans cette réception">Lots</span>
                          </th>
                          <th className="text-right px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Valeur</th>
                          <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                          <th className="px-4 py-3.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {receptions.map((r, i) => (
                          <motion.tr
                            key={r.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.015 }}
                            className={cn(
                              'hover:bg-[var(--card-hover)] transition-colors',
                              r.statut === 'ANNULEE' && 'opacity-50'
                            )}
                          >
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                                <Calendar size={11} className="shrink-0" />
                                <span className="whitespace-nowrap">{formatDate(r.dateReception)}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              {r.type === 'ACHAT'
                                ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold border border-emerald-200 dark:border-emerald-800/30">
                                    <Truck size={10} /> Achat
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-400 text-xs font-semibold border border-violet-200 dark:border-violet-800/30">
                                    <Gift size={10} /> Don
                                  </span>
                                )
                              }
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="text-sm font-semibold text-[var(--text)]">
                                {r.type === 'ACHAT'
                                  ? (r.fournisseur?.nom ?? <span className="italic text-[var(--text-faint)] font-normal">Non renseigné</span>)
                                  : (r.donateur ?? <span className="italic text-[var(--text-faint)] font-normal">Anonyme</span>)
                                }
                              </p>
                            </td>
                            <td className="px-4 py-3.5 hidden md:table-cell">
                              {r.reference
                                ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-mono bg-[var(--card-hover)] px-2 py-0.5 rounded border border-[var(--border)] text-[var(--text-muted)]">
                                    <Hash size={9} />{r.reference}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[var(--text-faint)]">—</span>
                                )
                              }
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className="inline-flex items-center gap-1 text-sm font-bold text-[var(--text)]">
                                <Package size={11} className="text-[var(--text-faint)]" />
                                {r._count.lots}
                                <span className="text-xs font-normal text-[var(--text-faint)]">lot{r._count.lots > 1 ? 's' : ''}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs font-mono text-[var(--text-muted)] hidden lg:table-cell">
                              {formatCFA(r.montantTotal)}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              {r.statut === 'VALIDEE' ? (
                                <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 size={12} /> Validée
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-faint)]">
                                  <XCircle size={12} /> Annulée
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1 justify-end">
                                <Link
                                  href={`/stock/receptions/${r.id}`}
                                  className="flex items-center gap-1 p-1.5 rounded-lg hover:bg-[var(--primary)]/10 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors text-xs"
                                  title="Voir le détail des lots"
                                >
                                  <Eye size={13} />
                                </Link>
                                {r.statut === 'VALIDEE' && (
                                  <button
                                    onClick={() => {
                                      if (confirm(`Annuler la réception #${r.id} ?\nAttention : cela ne retirera pas les lots du stock.`)) {
                                        annulerMutation.mutate(r.id);
                                      }
                                    }}
                                    disabled={annulerMutation.isPending}
                                    className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/30 text-[var(--text-faint)] hover:text-red-500 transition-colors disabled:opacity-50"
                                    title="Annuler cette réception"
                                  >
                                    <XCircle size={13} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                      <p className="text-xs text-[var(--text-muted)]">Page {page} / {totalPages} — {total} réceptions</p>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                        {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                          const pn = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i;
                          return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === page ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                        })}
                        <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
