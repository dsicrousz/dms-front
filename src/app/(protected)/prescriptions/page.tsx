'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { formatDate, STATUT_PRESCRIPTION } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { Pill, AlertTriangle, ShoppingCart, RefreshCw, ChevronRight, Calendar, Eye } from 'lucide-react';

const PHARMA_ROLES = ['SUPER_ADMIN', 'ADMIN', 'PHARMACIEN', 'VENDEUR', 'CAISSIER'];

interface LignePrescription {
  id: number;
  medicament: string;
  dosage?: string | null;
  posologie?: string | null;
  duree?: number | null;
  quantite?: number | null;
  instructions?: string | null;
}

interface Prescription {
  id: number;
  numero: string;
  datePrescription: string;
  statut: string;
  estUrgente: boolean;
  aRenouveler: boolean;
  notes?: string | null;
  lignes?: LignePrescription[];
  consultation?: {
    dossier?: {
      ncs?: string;
      prenomEtudiant?: string | null;
      nomEtudiant?: string | null;
      patient?: { nom: string; prenom: string };
    };
  };
}

export default function PrescriptionsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [actionError, setActionError] = useState('');
  const [viewId, setViewId] = useState<number | null>(null);
  const canEdit = user?.role !== 'USER';
  const canVendre = PHARMA_ROLES.includes(user?.role ?? '');
  const canView = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: async () => {
      const res = await api.get('/prescriptions?limit=200');
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as Prescription[];
    },
  });

  const delivreeMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/prescriptions/${id}/delivree`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const annulerMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/prescriptions/${id}/annuler`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const renouvelerMutation = useMutation({
    mutationFn: (id: number) => api.post(`/prescriptions/${id}/renouveler`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const filtered = data?.filter((p) =>
    `${p.numero} ${p.consultation?.dossier?.ncs ?? ''}`
      .toLowerCase().includes(search.toLowerCase()),
  ) ?? [];

  const { data: viewData, isLoading: viewLoading } = useQuery<Prescription>({
    queryKey: ['prescription-detail', viewId],
    queryFn: () => api.get(`/prescriptions/${viewId}`).then(r => r.data?.data ?? r.data),
    enabled: viewId !== null,
  });

  const patientName = (p?: Prescription) => {
    const d = p?.consultation?.dossier;
    if (!d) return '—';
    if (d.patient) return `${d.patient.prenom} ${d.patient.nom}`;
    if (d.prenomEtudiant || d.nomEtudiant) return `${d.prenomEtudiant ?? ''} ${d.nomEtudiant ?? ''}`.trim();
    if (d.ncs) return `NCS : ${d.ncs}`;
    return '—';
  };

  return (
    <>
      <Header title="Prescriptions" subtitle="Ordonnances" breadcrumbs={[{ label: 'Prescriptions' }]} />
      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {actionError && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex gap-2 p-4 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-2xl text-sm text-[var(--danger)]"
          >
            <span>⚠</span>{actionError}
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <CardTitle>Toutes les prescriptions</CardTitle>
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">
                    {filtered.length}
                  </span>
                </div>
                <SearchInput value={search} onChange={setSearch} className="w-72" />
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? <PageSpinner /> : filtered.length === 0 ? (
                <div className="text-center py-16 text-[var(--text-muted)]">
                  <Pill size={32} className="mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Aucune prescription</p>
                </div>
              ) : (
                <>
                  {/* ── Mobile card list ── */}
                  <div className="lg:hidden divide-y divide-[var(--border)]">
                    {filtered.map((p, idx) => {
                      const statutInfo = STATUT_PRESCRIPTION[p.statut];
                      const patient = p.consultation?.dossier?.patient
                        ? `${p.consultation.dossier.patient.prenom} ${p.consultation.dossier.patient.nom}`
                        : p.consultation?.dossier?.ncs ? `NCS: ${p.consultation.dossier.ncs}` : null;
                      return (
                        <motion.div
                          key={p.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className="px-4 py-3.5 hover:bg-[var(--card-hover)] transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[var(--primary-bg)] border border-[var(--primary-border)] flex items-center justify-center shrink-0 mt-0.5">
                              <Pill size={16} className="text-[var(--primary)]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <span className="font-mono text-sm font-semibold text-[var(--text)]">{p.numero}</span>
                                {p.estUrgente && (
                                  <span className="flex items-center gap-1 text-[10px] text-[var(--danger)] bg-[var(--danger-bg)] px-1.5 py-0.5 rounded-full font-semibold ring-1 ring-[var(--danger)]/20">
                                    <AlertTriangle size={9} /> Urgente
                                  </span>
                                )}
                                {p.aRenouveler && (
                                  <span className="text-[10px] text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 px-1.5 py-0.5 rounded-full font-semibold ring-1 ring-blue-200 dark:ring-blue-800/30">
                                    ↺ Renouveler
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {patient && <span className="text-xs text-[var(--text-muted)]">{patient}</span>}
                                <span className="text-xs text-[var(--text-faint)] flex items-center gap-1">
                                  <Calendar size={10} /> {formatDate(p.datePrescription)}
                                </span>
                                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ring-1 ring-inset', statutInfo?.color ?? 'bg-gray-100 text-gray-600')}>
                                  {statutInfo?.label ?? p.statut}
                                </span>
                              </div>
                                  {canView && (
                                <div className="mt-2">
                                  <Button size="xs" variant="outline" onClick={() => setViewId(p.id)} className="gap-1 h-7 text-xs">
                                    <Eye size={10} /> Voir
                                  </Button>
                                </div>
                              )}
                              {canEdit && p.statut === 'EN_ATTENTE' && (
                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                  {canVendre && (
                                    <Button size="xs" onClick={() => router.push(`/stock/ventes?from=${p.id}`)} className="gap-1 h-7 text-xs">
                                      <ShoppingCart size={10} /> Vente
                                    </Button>
                                  )}
                                  <Button size="xs" variant="outline" onClick={() => delivreeMutation.mutate(p.id)} className="h-7 text-xs">Délivrée</Button>
                                  <Button size="xs" variant="ghost" onClick={() => annulerMutation.mutate(p.id)} className="h-7 text-xs">
                                    <span className="text-rose-400">Annuler</span>
                                  </Button>
                                </div>
                              )}
                              {canEdit && p.aRenouveler && p.statut !== 'ANNULEE' && p.statut !== 'EN_ATTENTE' && (
                                <div className="mt-2">
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    onClick={() => { if (confirm(`Renouveler la prescription ${p.numero} ?`)) renouvelerMutation.mutate(p.id); }}
                                    className="gap-1 h-7 text-xs text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/30"
                                  >
                                    <RefreshCw size={10} /> Renouveler
                                  </Button>
                                </div>
                              )}
                            </div>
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
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Numéro</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Patient</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Émise le</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                          {(canEdit || canView) && <th></th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {filtered.map((p, idx) => {
                          const statutInfo = STATUT_PRESCRIPTION[p.statut];
                          return (
                            <motion.tr
                              key={p.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: idx * 0.02 }}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-sm font-semibold text-[var(--text)]">{p.numero}</span>
                                  {p.estUrgente && (
                                    <span className="flex items-center gap-1 text-xs text-[var(--danger)] bg-[var(--danger-bg)] px-2 py-0.5 rounded-full font-semibold ring-1 ring-[var(--danger)]/20">
                                      <AlertTriangle size={10} /> Urgente
                                    </span>
                                  )}
                                  {p.aRenouveler && (
                                    <span className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-full font-semibold ring-1 ring-blue-200 dark:ring-blue-800/30">
                                      ↺ À renouveler
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)]">
                                {p.consultation?.dossier?.patient
                                  ? `${p.consultation.dossier.patient.prenom} ${p.consultation.dossier.patient.nom}`
                                  : p.consultation?.dossier?.ncs
                                    ? <span className="font-mono text-xs">NCS: {p.consultation.dossier.ncs}</span>
                                    : '—'}
                              </td>
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{formatDate(p.datePrescription)}</td>
                              <td className="px-6 py-4">
                                <span className={cn('inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset', statutInfo?.color ?? 'bg-gray-100 text-gray-600')}>
                                  {statutInfo?.label ?? p.statut}
                                </span>
                              </td>
                              {(canEdit || canView) && (
                                <td className="px-6 py-4">
                                  <div className="flex items-center justify-end gap-2 flex-wrap">
                                    {canView && (
                                      <Button size="xs" variant="outline" onClick={() => setViewId(p.id)} className="gap-1">
                                        <Eye size={11} /> Voir
                                      </Button>
                                    )}
                                    {p.statut === 'EN_ATTENTE' && canVendre && (
                                      <Button size="xs" onClick={() => router.push(`/stock/ventes?from=${p.id}`)} className="gap-1">
                                        <ShoppingCart size={11} /> Vente
                                      </Button>
                                    )}
                                    {p.statut === 'EN_ATTENTE' && (
                                      <Button size="xs" variant="outline" onClick={() => delivreeMutation.mutate(p.id)}>
                                        Délivrée
                                      </Button>
                                    )}
                                    {p.aRenouveler && p.statut !== 'ANNULEE' && (
                                      <Button
                                        size="xs"
                                        variant="outline"
                                        onClick={() => { if (confirm(`Renouveler la prescription ${p.numero} ?`)) renouvelerMutation.mutate(p.id); }}
                                        className="gap-1 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/30 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                      >
                                        <RefreshCw size={10} /> Renouveler
                                      </Button>
                                    )}
                                    {p.statut === 'EN_ATTENTE' && (
                                      <Button size="xs" variant="ghost" onClick={() => annulerMutation.mutate(p.id)}>
                                        <span className="text-rose-400">Annuler</span>
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              )}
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

      {/* ── Modal Voir prescription ── */}
      <Modal open={viewId !== null} onClose={() => setViewId(null)} title={viewData ? `Ordonnance ${viewData.numero}` : 'Prescription'} size="lg">
        {viewLoading || !viewData ? (
          <div className="flex justify-center py-10"><PageSpinner /></div>
        ) : (
          <div className="space-y-5">
            {/* Meta */}
            <div className="flex flex-wrap gap-4 text-sm">
              <div>
                <p className="text-xs text-[var(--text-muted)] uppercase tracking-wide mb-0.5">Patient</p>
                <p className="font-semibold text-[var(--text)]">{patientName(viewData)}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)] uppercase tracking-wide mb-0.5">Émise le</p>
                <p className="font-semibold text-[var(--text)]">{formatDate(viewData.datePrescription)}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)] uppercase tracking-wide mb-0.5">Statut</p>
                <span className={cn('inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset', STATUT_PRESCRIPTION[viewData.statut]?.color ?? 'bg-gray-100 text-gray-600')}>
                  {STATUT_PRESCRIPTION[viewData.statut]?.label ?? viewData.statut}
                </span>
              </div>
              {viewData.estUrgente && (
                <div className="flex items-end">
                  <span className="flex items-center gap-1 text-xs text-[var(--danger)] bg-[var(--danger-bg)] px-2.5 py-1 rounded-full font-semibold ring-1 ring-[var(--danger)]/20">
                    <AlertTriangle size={11} /> Urgente
                  </span>
                </div>
              )}
            </div>

            {/* Lignes */}
            <div>
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-3 border-b border-[var(--border)] pb-2">
                Médicaments prescrits ({viewData.lignes?.length ?? 0})
              </p>
              {!viewData.lignes?.length ? (
                <p className="text-sm text-[var(--text-muted)] text-center py-4">Aucun médicament</p>
              ) : (
                <div className="space-y-3">
                  {viewData.lignes.map((l, i) => (
                    <div key={l.id} className="flex gap-3 p-3 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                      <div className="w-6 h-6 rounded-full bg-[var(--primary)] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[var(--text)] text-sm">
                          {l.medicament}
                          {l.dosage && <span className="font-normal text-[var(--text-muted)] ml-1.5">{l.dosage}</span>}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-[var(--text-muted)]">
                          {l.posologie && <span>Posologie : <strong className="text-[var(--text)]">{l.posologie}</strong></span>}
                          {l.duree    && <span>Durée : <strong className="text-[var(--text)]">{l.duree} j</strong></span>}
                          {l.quantite && <span>Qté : <strong className="text-[var(--text)]">{l.quantite}</strong></span>}
                        </div>
                        {l.instructions && (
                          <p className="text-xs text-[var(--text-muted)] italic mt-1">↳ {l.instructions}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes */}
            {viewData.notes && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-1">Notes</p>
                <p className="text-sm text-amber-800 dark:text-amber-300">{viewData.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
