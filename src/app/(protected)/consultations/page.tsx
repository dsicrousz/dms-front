'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { Stethoscope, LayoutGrid, ChevronRight, Calendar } from 'lucide-react';
import { CONSULTATION_TYPES, getTypeConfig, type TypeConsultation } from '@/components/consultations/consultationTypes';

interface Consultation {
  id: number;
  type?: TypeConsultation;
  date: string;
  plaintes?: string;
  diagnostic?: string;
  dossier?: {
    id: number;
    ncs?: string;
    patient?: { nom: string; prenom: string };
  };
}

const TYPE_TABS: { label: string; value: TypeConsultation | 'ALL' }[] = [
  { label: 'Toutes', value: 'ALL' },
  ...CONSULTATION_TYPES.map((ct) => ({ label: ct.shortLabel, value: ct.value })),
];

export default function ConsultationsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeConsultation | 'ALL'>('ALL');

  const { data, isLoading } = useQuery({
    queryKey: ['consultations'],
    queryFn: async () => {
      const res = await api.get('/consultations?limit=200');
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as Consultation[];
    },
  });

  const filtered = data?.filter((c) => {
    if (typeFilter !== 'ALL' && c.type !== typeFilter) return false;
    return `${(c.plaintes ?? '').replace(/<[^>]*>/g, '')} ${(c.diagnostic ?? '').replace(/<[^>]*>/g, '')} ${c.dossier?.ncs ?? ''} ${c.dossier?.patient?.nom ?? ''} ${c.dossier?.patient?.prenom ?? ''}`
      .toLowerCase().includes(search.toLowerCase());
  }) ?? [];

  return (
    <>
      <Header title="Consultations" subtitle="Historique" breadcrumbs={[{ label: 'Consultations' }]} />
      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <CardTitle>Consultations</CardTitle>
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">
                    {filtered.length}
                  </span>
                </div>
                <SearchInput value={search} onChange={setSearch} className="w-72" />
              </div>

              {/* Type filter tabs */}
              <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                <LayoutGrid size={13} className="text-[var(--text-faint)] mr-1" />
                {TYPE_TABS.map((tab) => {
                  const isActive = typeFilter === tab.value;
                  const tc = tab.value !== 'ALL' ? getTypeConfig(tab.value) : null;
                  return (
                    <button
                      key={tab.value}
                      onClick={() => setTypeFilter(tab.value)}
                      className={cn(
                        'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 border',
                        isActive
                          ? tc
                            ? `${tc.bg} ${tc.border} ${tc.color}`
                            : 'bg-[var(--primary-bg)] border-[var(--primary-border)] text-[var(--primary)]'
                          : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--card-hover)]',
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? <PageSpinner /> : filtered.length === 0 ? (
                <div className="text-center py-16 text-[var(--text-muted)]">
                  <Stethoscope size={32} className="mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Aucune consultation</p>
                </div>
              ) : (
                <>
                  {/* ── Mobile card list ── */}
                  <div className="lg:hidden divide-y divide-[var(--border)]">
                    {filtered.map((c, idx) => {
                      const tc = getTypeConfig(c.type ?? 'MEDICALE');
                      const TIcon = tc.icon;
                      const patient = c.dossier?.patient
                        ? `${c.dossier.patient.prenom} ${c.dossier.patient.nom}`
                        : c.dossier?.ncs ? `NCS: ${c.dossier.ncs}` : null;
                      return (
                        <motion.div
                          key={c.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          onClick={() => router.push(`/consultations/${c.id}`)}
                          className="px-4 py-3.5 hover:bg-[var(--card-hover)] active:bg-[var(--card-hover)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-start gap-3">
                            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5', tc.bg, tc.border)}>
                              <TIcon size={16} className={tc.color} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                {patient && <p className="text-sm font-semibold text-[var(--text)] truncate">{patient}</p>}
                                <span className="text-xs text-[var(--text-faint)] flex items-center gap-1 shrink-0">
                                  <Calendar size={10} /> {formatDateTime(c.date)}
                                </span>
                              </div>
                              {c.plaintes && (
                                <p className="text-xs text-[var(--text-muted)] truncate">{c.plaintes.replace(/<[^>]*>/g, '')}</p>
                              )}
                              {c.diagnostic && (
                                <p className="text-xs text-[var(--text-faint)] truncate mt-0.5">{c.diagnostic.replace(/<[^>]*>/g, '')}</p>
                              )}
                            </div>
                            <ChevronRight size={15} className="text-[var(--text-faint)] shrink-0 mt-1" />
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                  {/* ── Desktop table ── */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Date</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Plaintes</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Patient</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Diagnostic</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {filtered.map((c, idx) => {
                          const tc = getTypeConfig(c.type ?? 'MEDICALE');
                          const TIcon = tc.icon;
                          return (
                            <motion.tr
                              key={c.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: idx * 0.02 }}
                              className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
                              onClick={() => router.push(`/consultations/${c.id}`)}
                            >
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)] whitespace-nowrap">{formatDateTime(c.date)}</td>
                              <td className="px-6 py-4">
                                <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border', tc.bg, tc.border, tc.color)}>
                                  <TIcon size={10} /> {tc.shortLabel}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <p className="text-sm font-medium text-[var(--text)] max-w-xs truncate">{c.plaintes ? c.plaintes.replace(/<[^>]*>/g, '') || '—' : '—'}</p>
                              </td>
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)]">
                                {c.dossier?.patient
                                  ? `${c.dossier.patient.prenom} ${c.dossier.patient.nom}`
                                  : c.dossier?.ncs ? <span className="font-mono text-xs">NCS: {c.dossier.ncs}</span> : '—'}
                              </td>
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)] max-w-xs truncate">{c.diagnostic ? c.diagnostic.replace(/<[^>]*>/g, '') : <span className="opacity-30">—</span>}</td>
                              <td className="px-6 py-4 text-right">
                                <Button size="xs" variant="ghost" onClick={(e: React.MouseEvent) => { e.stopPropagation(); router.push(`/consultations/${c.id}`); }}>
                                  Détail →
                                </Button>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </>
  );
}
