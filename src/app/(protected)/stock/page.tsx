'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import {
  Package, AlertTriangle, ShoppingCart, PackagePlus,
  TrendingDown, Clock, XCircle, Pill, Filter,
  ChevronLeft, ChevronRight, BarChart3, ExternalLink,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface EtatStockMedicament {
  id: number;
  dci: string;
  nomCommercial?: string;
  forme: string;
  categorieTherapeutique: string;
  stockActuel: number;
  stockMinimal: number;
  stockSecurite: number;
  alerteStock: boolean;
  alerteSecurite: boolean;
  lotsEnAlerte: number;
  lotsExpires: number;
  prochaineDatePeremption: string | null;
}

interface EtatStock {
  stats: {
    total: number;
    enRupture: number;
    alerteStock: number;
    alerteSecurite: number;
    avecLotsEnAlerte: number;
  };
  medicaments: EtatStockMedicament[];
}

type StockFilter = 'all' | 'rupture' | 'alerte' | 'ok';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysUntil(d: string | null): number | null {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
}

function StockBar({ actuel, minimal, securite }: { actuel: number; minimal: number; securite: number }) {
  const max = Math.max(actuel, minimal * 2, 1);
  const pct = Math.min((actuel / max) * 100, 100);
  const color = actuel === 0 ? 'bg-red-500' : actuel <= securite ? 'bg-red-400' : actuel <= minimal ? 'bg-amber-400' : 'bg-emerald-400';
  return (
    <div className="w-20 h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
      <div className={cn('h-full rounded-full transition-all duration-500', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

const FILTERS: { key: StockFilter; label: string; icon: React.ElementType }[] = [
  { key: 'all', label: 'Tous', icon: Package },
  { key: 'rupture', label: 'Rupture', icon: XCircle },
  { key: 'alerte', label: 'Alerte', icon: AlertTriangle },
  { key: 'ok', label: 'OK', icon: BarChart3 },
];

const PER_PAGE = 25;

// ── Page ──────────────────────────────────────────────────────────────────────

export default function StockDashboardPage() {
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery<EtatStock>({
    queryKey: ['stock-etat'],
    queryFn: async () => {
      const res = await api.get('/stock/etat');
      return res.data.data ?? res.data;
    },
    refetchInterval: 60_000,
  });

  const filtered = useMemo(() => {
    let meds = data?.medicaments ?? [];
    if (search) {
      const q = search.toLowerCase();
      meds = meds.filter(m => m.dci.toLowerCase().includes(q) || m.nomCommercial?.toLowerCase().includes(q) || m.categorieTherapeutique.toLowerCase().includes(q));
    }
    if (filter === 'rupture') meds = meds.filter(m => m.stockActuel === 0);
    else if (filter === 'alerte') meds = meds.filter(m => (m.alerteStock || m.alerteSecurite) && m.stockActuel > 0);
    else if (filter === 'ok') meds = meds.filter(m => !m.alerteStock && !m.alerteSecurite && m.stockActuel > 0);
    return meds;
  }, [data, filter, search]);

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const pageMeds = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Stock Pharmacie"
        subtitle="État du stock en temps réel"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }]}
        actions={
          <div className="flex gap-2">
            <Link href="/stock/entrees">
              <Button size="sm" variant="outline"><PackagePlus size={14} className="mr-1.5" /> Entrées</Button>
            </Link>
            <Link href="/stock/ventes">
              <Button size="sm"><ShoppingCart size={14} className="mr-1.5" /> Ventes</Button>
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {error && (
          <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
            <AlertTriangle size={14} />{getErrorMessage(error)}
          </div>
        )}

        {/* ── KPIs ─────────────────────────────────────────────────── */}
        {data && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard label="Total médicaments" value={data.stats.total} icon={Package} gradient="from-blue-500 to-cyan-600" textColor="text-blue-600 dark:text-blue-400" />
            <KPICard label="En rupture" value={data.stats.enRupture} icon={XCircle} gradient="from-red-500 to-rose-600" textColor="text-red-600 dark:text-red-400" pulse={data.stats.enRupture > 0} />
            <KPICard label="Alerte stock" value={data.stats.alerteStock} icon={TrendingDown} gradient="from-amber-500 to-orange-600" textColor="text-amber-600 dark:text-amber-400" />
            <Link href="/stock/entrees?expiry=expiring90">
              <KPICard
                label="Lots bientôt périmés"
                value={data.stats.avecLotsEnAlerte}
                icon={Clock}
                gradient="from-orange-500 to-red-500"
                textColor="text-orange-600 dark:text-orange-400"
                pulse={data.stats.avecLotsEnAlerte > 0}
                clickable
              />
            </Link>
          </motion.div>
        )}

        {/* ── Bannière alertes péremption ──────────────────────────── */}
        {data && data.stats.avecLotsEnAlerte > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            className="flex items-center gap-3 px-4 py-3 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/40 rounded-xl"
          >
            <Clock size={16} className="text-orange-500 shrink-0" />
            <p className="text-sm text-orange-700 dark:text-orange-400 font-medium flex-1">
              <span className="font-bold">{data.stats.avecLotsEnAlerte} médicament{data.stats.avecLotsEnAlerte > 1 ? 's' : ''}</span> avec des lots expirant dans les 90 prochains jours.
            </p>
            <Link href="/stock/entrees" className="flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap">
              Gérer les lots <ExternalLink size={11} />
            </Link>
          </motion.div>
        )}

        {/* ── Main table ──────────────────────────────────────────── */}
        {data && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                      <Package size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text)]">État du stock par médicament</h3>
                      <p className="text-xs text-[var(--text-muted)]">{filtered.length} médicament{filtered.length > 1 ? 's' : ''} affichés</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Status filter tabs */}
                    <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                      {FILTERS.map(({ key, label }) => (
                        <button
                          key={key}
                          onClick={() => { setFilter(key); setPage(1); }}
                          className={cn('px-3 py-1.5 text-xs font-semibold rounded-md transition-all', filter === key ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}
                        >{label}</button>
                      ))}
                    </div>
                    <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Rechercher un médicament..." className="w-56" />
                  </div>
                </div>
              </CardHeader>
              <CardBody className="p-0">
                {/* ── Mobile cards ── */}
                <div className="lg:hidden divide-y divide-[var(--border)]">
                  {pageMeds.map((med, i) => {
                    const days = daysUntil(med.prochaineDatePeremption);
                    return (
                      <motion.div
                        key={med.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.015 }}
                        className="px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5',
                            med.stockActuel === 0 ? 'bg-red-50 dark:bg-red-950/30 text-red-500 border-red-200 dark:border-red-800/40' :
                            med.alerteStock ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-500 border-amber-200 dark:border-amber-800/40' :
                            'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 border-emerald-200 dark:border-emerald-800/40'
                          )}>
                            <Pill size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <p className="text-sm font-semibold text-[var(--text)] truncate">{med.dci}</p>
                              <span className={cn(
                                'text-lg font-black tabular-nums shrink-0',
                                med.stockActuel === 0 ? 'text-red-500' : med.alerteSecurite ? 'text-red-400' : med.alerteStock ? 'text-amber-500' : 'text-emerald-500'
                              )}>
                                {med.stockActuel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {med.stockActuel === 0 ? (
                                <Badge variant="danger">Rupture</Badge>
                              ) : med.alerteSecurite ? (
                                <Badge variant="danger">Critique</Badge>
                              ) : med.alerteStock ? (
                                <Badge variant="warning">Alerte</Badge>
                              ) : (
                                <Badge variant="success">OK</Badge>
                              )}
                              {med.lotsExpires > 0 && <Badge variant="danger" className="text-[10px]">{med.lotsExpires} expiré(s)</Badge>}
                              {med.nomCommercial && <span className="text-xs text-[var(--text-faint)]">{med.nomCommercial}</span>}
                            </div>
                            {med.prochaineDatePeremption && (
                              <p className={cn('text-xs mt-1', days !== null && days < 30 ? 'text-red-400' : days !== null && days < 90 ? 'text-amber-500' : 'text-[var(--text-faint)]')}>
                                Péremption: {fmtDate(med.prochaineDatePeremption)}{days !== null && days < 90 ? ` (${days < 0 ? `expiré` : `dans ${days}j`})` : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                  {pageMeds.length === 0 && (
                    <div className="px-4 py-16 text-center">
                      <Package size={32} className="mx-auto mb-2 opacity-20" />
                      <p className="text-sm text-[var(--text-muted)]">Aucun médicament trouvé</p>
                    </div>
                  )}
                </div>
                {/* ── Desktop table ── */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                        <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Stock</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider min-w-[100px]">Niveau</th>
                        <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Péremption</th>
                        <th className="text-center px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {pageMeds.map((med, i) => {
                        const days = daysUntil(med.prochaineDatePeremption);
                        return (
                          <motion.tr
                            key={med.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.015 }}
                            className="hover:bg-[var(--card-hover)] transition-colors"
                          >
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border',
                                  med.stockActuel === 0 ? 'bg-red-50 dark:bg-red-950/30 text-red-500 border-red-200 dark:border-red-800/40' :
                                  med.alerteStock ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-500 border-amber-200 dark:border-amber-800/40' :
                                  'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 border-emerald-200 dark:border-emerald-800/40'
                                )}>
                                  <Pill size={13} />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[var(--text)] truncate">{med.dci}</p>
                                  <div className="flex items-center gap-2">
                                    {med.nomCommercial && <p className="text-xs text-[var(--text-muted)] truncate">{med.nomCommercial}</p>}
                                    <span className="text-[10px] text-[var(--text-faint)] bg-[var(--card-hover)] px-1.5 py-0.5 rounded-md hidden lg:inline">{med.categorieTherapeutique}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={cn(
                                'text-lg font-black tabular-nums',
                                med.stockActuel === 0 ? 'text-red-500' :
                                med.alerteSecurite ? 'text-red-400' :
                                med.alerteStock ? 'text-amber-500' : 'text-emerald-500'
                              )}>
                                {med.stockActuel}
                              </span>
                              <p className="text-[10px] text-[var(--text-faint)]">min: {med.stockMinimal}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <StockBar actuel={med.stockActuel} minimal={med.stockMinimal} securite={med.stockSecurite} />
                            </td>
                            <td className="px-4 py-3.5 text-center hidden md:table-cell">
                              {med.prochaineDatePeremption ? (
                                <div>
                                  <p className={cn(
                                    'text-xs font-medium',
                                    days !== null && days < 0 ? 'text-red-500' :
                                    days !== null && days < 30 ? 'text-red-400' :
                                    days !== null && days < 90 ? 'text-amber-500' : 'text-[var(--text-muted)]'
                                  )}>
                                    {fmtDate(med.prochaineDatePeremption)}
                                  </p>
                                  {days !== null && (
                                    <p className="text-[10px] text-[var(--text-faint)]">
                                      {days < 0 ? `expiré il y a ${Math.abs(days)}j` : `dans ${days}j`}
                                    </p>
                                  )}
                                </div>
                              ) : <span className="text-[var(--text-faint)]">—</span>}
                            </td>
                            <td className="px-6 py-3.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                {med.stockActuel === 0 ? (
                                  <Badge variant="danger">Rupture</Badge>
                                ) : med.alerteSecurite ? (
                                  <Badge variant="danger">Critique</Badge>
                                ) : med.alerteStock ? (
                                  <Badge variant="warning">Alerte</Badge>
                                ) : (
                                  <Badge variant="success">OK</Badge>
                                )}
                                {med.lotsExpires > 0 && <Badge variant="danger" className="text-[10px]">{med.lotsExpires} expiré(s)</Badge>}
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                      {pageMeds.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-16 text-center">
                            <Package size={32} className="mx-auto mb-2 opacity-20" />
                            <p className="text-sm text-[var(--text-muted)]">Aucun médicament trouvé</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                    <p className="text-xs text-[var(--text-muted)]">Page {page}/{totalPages} — {filtered.length} médicaments</p>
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
        )}
      </div>
    </div>
  );
}

// ── KPI card ────────────────────────────────────────────────────────────────

function KPICard({ label, value, icon: Icon, gradient, textColor, pulse, clickable }: { label: string; value: number; icon: React.ElementType; gradient: string; textColor: string; pulse?: boolean; clickable?: boolean }) {
  return (
    <Card className={clickable ? 'hover:border-[var(--primary)]/40 transition-colors cursor-pointer' : ''}>
      <CardBody className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0 relative', gradient)}>
            <Icon size={18} />
            {pulse && value > 0 && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-[var(--card)] animate-pulse" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p>
            <p className={cn('text-xl font-black', textColor)}>{value}</p>
          </div>
          {clickable && <ExternalLink size={13} className="text-[var(--text-faint)] shrink-0" />}
        </div>
      </CardBody>
    </Card>
  );
}
