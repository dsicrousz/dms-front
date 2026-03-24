'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  ClipboardList, Plus, Pencil, Trash2, LogIn, List, LayoutGrid,
  ChevronLeft, ChevronRight, Clock, Activity, ShieldAlert,
  Filter, User,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuditLog {
  id: number;
  action: string;
  entite: string;
  entiteId?: string;
  details?: unknown;
  createdAt: string;
  utilisateur?: { prenom: string; nom: string; email: string };
}

type ViewMode = 'list' | 'timeline';
type ActionFilter = 'ALL' | 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN';

const PER_PAGE = 20;

// ─── Action config ────────────────────────────────────────────────────────────

const actionConfig: Record<string, { variant: 'success' | 'warning' | 'danger' | 'info' | 'default'; icon: React.ElementType; label: string; dot: string; bg: string; border: string }> = {
  CREATE: { variant: 'success', icon: Plus,    label: 'Création',     dot: 'bg-emerald-500',  bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/40' },
  UPDATE: { variant: 'warning', icon: Pencil,  label: 'Modification', dot: 'bg-amber-500',    bg: 'bg-amber-50 dark:bg-amber-950/30',     border: 'border-amber-200 dark:border-amber-800/40' },
  DELETE: { variant: 'danger',  icon: Trash2,  label: 'Suppression',  dot: 'bg-red-500',      bg: 'bg-red-50 dark:bg-red-950/30',         border: 'border-red-200 dark:border-red-800/40' },
  LOGIN:  { variant: 'info',    icon: LogIn,   label: 'Connexion',    dot: 'bg-blue-500',     bg: 'bg-blue-50 dark:bg-blue-950/30',       border: 'border-blue-200 dark:border-blue-800/40' },
};

const defaultActionCfg = { variant: 'default' as const, icon: Activity, label: 'Action', dot: 'bg-gray-400', bg: 'bg-gray-50 dark:bg-gray-950/30', border: 'border-gray-200 dark:border-gray-800/40' };

function getActionCfg(a: string) { return actionConfig[a] ?? defaultActionCfg; }

const filterTabs: { key: ActionFilter; label: string; icon: React.ElementType }[] = [
  { key: 'ALL',    label: 'Tous',          icon: ClipboardList },
  { key: 'CREATE', label: 'Créations',     icon: Plus },
  { key: 'UPDATE', label: 'Modifications', icon: Pencil },
  { key: 'DELETE', label: 'Suppressions',  icon: Trash2 },
  { key: 'LOGIN',  label: 'Connexions',    icon: LogIn },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AuditPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ViewMode>('list');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => { if (window.innerWidth < 1024) setView('timeline'); }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['audit'],
    queryFn: async () => {
      const res = await api.get('/audit?limit=500');
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as AuditLog[];
    },
  });

  if (user?.role !== 'SUPER_ADMIN') return (
    <>
      <Header title="Audit" />
      <div className="flex-1 flex items-center justify-center">
        <ShieldAlert size={40} className="text-[var(--text-faint)] mb-3" />
        <p className="text-[var(--text-muted)] text-sm">Accès réservé au Super Admin.</p>
      </div>
    </>
  );

  const filtered = useMemo(() => {
    let list = data ?? [];
    if (actionFilter !== 'ALL') list = list.filter((l) => l.action === actionFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((l) => `${l.action} ${l.entite} ${l.utilisateur?.prenom ?? ''} ${l.utilisateur?.nom ?? ''} ${l.utilisateur?.email ?? ''}`.toLowerCase().includes(q));
    }
    return list;
  }, [data, actionFilter, search]);

  // Stats
  const stats = useMemo(() => {
    const all = data ?? [];
    return {
      total: all.length,
      creates: all.filter((l) => l.action === 'CREATE').length,
      updates: all.filter((l) => l.action === 'UPDATE').length,
      deletes: all.filter((l) => l.action === 'DELETE').length,
      logins: all.filter((l) => l.action === 'LOGIN').length,
    };
  }, [data]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safeP = Math.min(page, totalPages);
  const paginated = filtered.slice((safeP - 1) * PER_PAGE, safeP * PER_PAGE);

  return (
    <>
      <Header title="Journal d'audit" subtitle="Traçabilité et historique des actions" breadcrumbs={[{ label: 'Admin' }, { label: 'Audit' }]} />
      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Stats ───────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <AuditStatCard label="Total" value={stats.total} icon={ClipboardList} color="blue" />
          <AuditStatCard label="Créations" value={stats.creates} icon={Plus} color="emerald" />
          <AuditStatCard label="Modifications" value={stats.updates} icon={Pencil} color="amber" />
          <AuditStatCard label="Suppressions" value={stats.deletes} icon={Trash2} color="red" />
          <AuditStatCard label="Connexions" value={stats.logins} icon={LogIn} color="violet" />
        </motion.div>

        {/* ── Main card ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                {/* Action filter tabs */}
                <div className="flex items-center gap-1 bg-[var(--card-hover)] rounded-xl p-1 overflow-x-auto">
                  {filterTabs.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      onClick={() => { setActionFilter(key); setPage(1); }}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 whitespace-nowrap',
                        actionFilter === key
                          ? 'bg-[var(--card)] text-[var(--text)] shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                      )}
                    >
                      <Icon size={12} />
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">
                    {filtered.length} événement{filtered.length !== 1 ? 's' : ''}
                  </span>

                  {/* View toggle */}
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    <button onClick={() => setView('list')} className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue tableau"><List size={14} /></button>
                    <button onClick={() => setView('timeline')} className={cn('p-1.5 rounded-md transition-all', view === 'timeline' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue timeline"><Clock size={14} /></button>
                  </div>

                  <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} className="w-60" />
                </div>
              </div>
            </CardHeader>

            <CardBody className="p-0">
              {isLoading ? <PageSpinner /> : filtered.length === 0 ? (
                <div className="text-center py-20 text-[var(--text-muted)]">
                  <ClipboardList size={36} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Aucun événement trouvé</p>
                </div>
              ) : view === 'list' ? (
                /* ── Table view ────────────────────── */
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Date</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Utilisateur</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Action</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Entité</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Détails</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {paginated.map((l, idx) => {
                        const cfg = getActionCfg(l.action);
                        const ActionIcon = cfg.icon;
                        return (
                          <motion.tr key={l.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.012 }} className="hover:bg-[var(--card-hover)] transition-colors">
                            <td className="px-6 py-4 text-sm text-[var(--text-muted)] whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <Clock size={12} className="text-[var(--text-faint)]" />
                                {formatDateTime(l.createdAt)}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              {l.utilisateur ? (
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full gradient-primary flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                                    {l.utilisateur.prenom[0]}{l.utilisateur.nom[0]}
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-[var(--text)]">{l.utilisateur.prenom} {l.utilisateur.nom}</p>
                                    <p className="text-[10px] text-[var(--text-muted)]">{l.utilisateur.email}</p>
                                  </div>
                                </div>
                              ) : <span className="text-[var(--text-faint)] text-sm">Système</span>}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <div className={cn('w-6 h-6 rounded-md flex items-center justify-center', cfg.bg)}>
                                  <ActionIcon size={12} className={cfg.dot.replace('bg-', 'text-')} />
                                </div>
                                <Badge variant={cfg.variant}>{cfg.label}</Badge>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-medium text-[var(--text)]">{l.entite}</span>
                                {l.entiteId && <span className="text-xs text-[var(--text-faint)] font-mono bg-[var(--card-hover)] px-1.5 py-0.5 rounded">#{l.entiteId}</span>}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-xs text-[var(--text-muted)] font-mono max-w-[220px] truncate">
                              {l.details ? JSON.stringify(l.details) : <span className="text-[var(--text-faint)]">—</span>}
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ── Timeline view ─────────────────── */
                <div className="p-6 space-y-0">
                  {paginated.map((l, idx) => {
                    const cfg = getActionCfg(l.action);
                    const ActionIcon = cfg.icon;
                    const isLast = idx === paginated.length - 1;
                    return (
                      <motion.div
                        key={l.id}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.02 }}
                        className="relative flex gap-4 pb-6"
                      >
                        {/* Timeline line */}
                        {!isLast && <div className="absolute left-[15px] top-[32px] bottom-0 w-0.5 bg-[var(--border)]" />}
                        {/* Dot */}
                        <div className={cn('w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border-2 border-[var(--card)]', cfg.bg)}>
                          <ActionIcon size={14} className={cfg.dot.replace('bg-', 'text-')} />
                        </div>
                        {/* Content */}
                        <div className={cn('flex-1 rounded-xl border p-4 transition-all hover:shadow-sm', cfg.border, cfg.bg)}>
                          <div className="flex items-start justify-between gap-3 mb-1.5">
                            <div className="flex items-center gap-2">
                              <Badge variant={cfg.variant}>{cfg.label}</Badge>
                              <span className="text-sm font-medium text-[var(--text)]">{l.entite}</span>
                              {l.entiteId && <span className="text-xs text-[var(--text-faint)] font-mono">#{l.entiteId}</span>}
                            </div>
                            <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">{formatDateTime(l.createdAt)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                            <User size={11} className="text-[var(--text-faint)]" />
                            {l.utilisateur ? `${l.utilisateur.prenom} ${l.utilisateur.nom}` : 'Système'}
                            {l.utilisateur && <span className="text-[var(--text-faint)]">({l.utilisateur.email})</span>}
                          </div>
                          {l.details != null && (
                            <p className="text-[10px] text-[var(--text-faint)] font-mono mt-2 truncate max-w-lg">
                              {JSON.stringify(l.details) as string}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* ── Pagination ──────────────────────── */}
              {filtered.length > PER_PAGE && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">
                    {(safeP - 1) * PER_PAGE + 1}–{Math.min(safeP * PER_PAGE, filtered.length)} sur {filtered.length}
                  </p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(Math.max(1, safeP - 1))} disabled={safeP <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (totalPages <= 7) pn = i + 1;
                      else if (safeP <= 4) pn = i + 1;
                      else if (safeP >= totalPages - 3) pn = totalPages - 6 + i;
                      else pn = safeP - 3 + i;
                      return (
                        <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === safeP ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>
                      );
                    })}
                    <button onClick={() => setPage(Math.min(totalPages, safeP + 1))} disabled={safeP >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function AuditStatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  const gradients: Record<string, string> = {
    blue: 'from-blue-500 to-cyan-600',
    emerald: 'from-emerald-500 to-teal-600',
    amber: 'from-amber-500 to-orange-600',
    red: 'from-red-500 to-rose-600',
    violet: 'from-violet-500 to-purple-600',
  };
  const texts: Record<string, string> = {
    blue: 'text-blue-600 dark:text-blue-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    red: 'text-red-600 dark:text-red-400',
    violet: 'text-violet-600 dark:text-violet-400',
  };
  return (
    <Card>
      <CardBody className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', gradients[color])}>
            <Icon size={18} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p>
            <p className={cn('text-lg font-black', texts[color])}>{value}</p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
