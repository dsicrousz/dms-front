'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatDateTime, ROLES, STATUTS } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowLeft, UserCheck, ShieldOff, Trash2, ShieldCheck, MailWarning,
  Mail, Phone, Calendar, Clock, CheckCircle2, AlertTriangle,
  Pencil, RotateCcw, UserCog, ShieldAlert, Plus, LogIn,
  Activity, ChevronLeft, ChevronRight, Eye, KeyRound,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserDetail {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string | null;
  role: string | null;
  statut: string;
  createdAt: string;
  updatedAt?: string;
  emailVerifie?: boolean;
}

interface AuditLog {
  id: number;
  action: string;
  entite: string;
  entiteId?: string;
  details?: unknown;
  createdAt: string;
  ipAdresse?: string;
  userAgent?: string;
  utilisateur?: { prenom: string; nom: string; email: string };
}

type ModalMode = 'validate' | 'invalidate' | 'editRole' | 'editInfo' | 'delete' | null;
type ActionFilter = 'ALL' | 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'VALIDATION_COMPTE' | 'INVALIDATION_COMPTE';

const AUDIT_PER_PAGE = 15;

const gradients = [
  'from-blue-500 to-cyan-600', 'from-emerald-500 to-teal-600', 'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600', 'from-amber-500 to-orange-600', 'from-indigo-500 to-blue-600',
];

const roleOptions = [
  { value: 'USER',        label: 'Utilisateur — tableau de bord uniquement' },
  { value: 'ADMIN',       label: 'Admin — accès médical complet' },
  { value: 'PHARMACIEN',  label: 'Pharmacien — accès pharmacie complet' },
  { value: 'VENDEUR',     label: 'Vendeur — saisie des ventes' },
  { value: 'CAISSIER',    label: 'Caissier — encaissement des factures' },
  { value: 'SUPER_ADMIN', label: 'Super Admin — administration + supervision' },
];

const actionConfig: Record<string, { label: string; color: string; bg: string; border: string; icon: React.ElementType }> = {
  CREATE:               { label: 'Création',     color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/40', icon: Plus },
  UPDATE:               { label: 'Modification', color: 'text-amber-600 dark:text-amber-400',     bg: 'bg-amber-50 dark:bg-amber-950/30',     border: 'border-amber-200 dark:border-amber-800/40',     icon: Pencil },
  DELETE:               { label: 'Suppression',  color: 'text-red-600 dark:text-red-400',         bg: 'bg-red-50 dark:bg-red-950/30',         border: 'border-red-200 dark:border-red-800/40',         icon: Trash2 },
  LOGIN:                { label: 'Connexion',    color: 'text-blue-600 dark:text-blue-400',       bg: 'bg-blue-50 dark:bg-blue-950/30',       border: 'border-blue-200 dark:border-blue-800/40',       icon: LogIn },
  VALIDATION_COMPTE:    { label: 'Validation',   color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/40', icon: UserCheck },
  INVALIDATION_COMPTE:  { label: 'Suspension',   color: 'text-rose-600 dark:text-rose-400',       bg: 'bg-rose-50 dark:bg-rose-950/30',       border: 'border-rose-200 dark:border-rose-800/40',       icon: ShieldOff },
};

const defaultAction = { label: 'Action', color: 'text-gray-600 dark:text-gray-400', bg: 'bg-gray-50 dark:bg-gray-950/30', border: 'border-gray-200 dark:border-gray-800/40', icon: Activity };

const filterTabs: { key: ActionFilter; label: string }[] = [
  { key: 'ALL',                  label: 'Tout' },
  { key: 'LOGIN',                label: 'Connexions' },
  { key: 'CREATE',               label: 'Créations' },
  { key: 'UPDATE',               label: 'Modifications' },
  { key: 'DELETE',               label: 'Suppressions' },
  { key: 'VALIDATION_COMPTE',    label: 'Validations' },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { user: me } = useAuth();

  // Modal state
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedRole, setSelectedRole] = useState('ADMIN');
  const [invalidateMotif, setInvalidateMotif] = useState('');
  const [editNom, setEditNom] = useState('');
  const [editPrenom, setEditPrenom] = useState('');
  const [editTelephone, setEditTelephone] = useState('');
  const [error, setError] = useState('');

  // Audit state
  const [auditSearch, setAuditSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('ALL');
  const [auditPage, setAuditPage] = useState(1);

  // ─── Data fetching ────────────────────────────────────────────────────────

  const { data: user, isLoading } = useQuery({
    queryKey: ['utilisateur', id],
    queryFn: async () => {
      const res = await api.get(`/utilisateurs/${id}`);
      return (res.data?.data ?? res.data) as UserDetail;
    },
  });

  const { data: auditData, isLoading: auditLoading } = useQuery({
    queryKey: ['audit', 'user', id],
    queryFn: async () => {
      const res = await api.get(`/audit?utilisateurId=${id}&limit=500`);
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as AuditLog[];
    },
  });

  // ─── Mutations ──────────────────────────────────────────────────────────────

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['utilisateur', id] });
    qc.invalidateQueries({ queryKey: ['audit', 'user', id] });
    qc.invalidateQueries({ queryKey: ['utilisateurs'] });
  };

  const validerMutation = useMutation({
    mutationFn: ({ uid, role }: { uid: number; role: string }) => api.patch(`/utilisateurs/${uid}/valider`, { role }),
    onSuccess: () => { invalidateAll(); closeModal(); toast.success('Compte validé', 'Le compte a été activé avec succès.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const invaliderMutation = useMutation({
    mutationFn: ({ uid, motif }: { uid: number; motif?: string }) => api.patch(`/utilisateurs/${uid}/invalider`, { motif }),
    onSuccess: () => { invalidateAll(); closeModal(); toast.success('Compte suspendu', 'Le compte a été désactivé.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const modifierMutation = useMutation({
    mutationFn: ({ uid, data: d }: { uid: number; data: Record<string, string> }) => api.patch(`/utilisateurs/${uid}`, d),
    onSuccess: () => { invalidateAll(); closeModal(); toast.success('Utilisateur modifié', 'Les informations ont été mises à jour.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const supprimerMutation = useMutation({
    mutationFn: (uid: number) => api.delete(`/utilisateurs/${uid}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['utilisateurs'] }); toast.success('Utilisateur supprimé', 'Le compte a été supprimé.'); router.push('/admin/utilisateurs'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  // ─── Modal helpers ──────────────────────────────────────────────────────────

  function openModal(mode: ModalMode) {
    if (!user) return;
    setModalMode(mode);
    setError('');
    if (mode === 'validate' || mode === 'editRole') setSelectedRole(user.role ?? 'ADMIN');
    if (mode === 'invalidate') setInvalidateMotif('');
    if (mode === 'editInfo') {
      setEditNom(user.nom);
      setEditPrenom(user.prenom);
      setEditTelephone(user.telephone ?? '');
    }
  }

  function closeModal() { setModalMode(null); setError(''); }

  // ─── Audit filtering ───────────────────────────────────────────────────────

  const filteredAudit = useMemo(() => {
    let list = auditData ?? [];
    if (actionFilter !== 'ALL') list = list.filter((l) => l.action === actionFilter);
    if (auditSearch) {
      const q = auditSearch.toLowerCase();
      list = list.filter((l) => `${l.action} ${l.entite} ${l.entiteId ?? ''}`.toLowerCase().includes(q));
    }
    return list;
  }, [auditData, actionFilter, auditSearch]);

  const auditStats = useMemo(() => {
    const all = auditData ?? [];
    return {
      total: all.length,
      logins: all.filter((l) => l.action === 'LOGIN').length,
      creates: all.filter((l) => l.action === 'CREATE').length,
      updates: all.filter((l) => l.action === 'UPDATE').length,
      deletes: all.filter((l) => l.action === 'DELETE').length,
    };
  }, [auditData]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAudit.length / AUDIT_PER_PAGE));
  const safeAP = Math.min(auditPage, totalAuditPages);
  const paginatedAudit = filteredAudit.slice((safeAP - 1) * AUDIT_PER_PAGE, safeAP * AUDIT_PER_PAGE);

  // ─── Auth guard ─────────────────────────────────────────────────────────────

  if (me?.role !== 'SUPER_ADMIN') return (
    <>
      <Header title="Utilisateur" />
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <ShieldAlert size={40} className="text-[var(--text-faint)]" />
        <p className="text-[var(--text-muted)] text-sm">Accès réservé au Super Admin.</p>
      </div>
    </>
  );

  if (isLoading) return (<><Header title="Utilisateur" /><PageSpinner /></>);

  if (!user) return (
    <>
      <Header title="Utilisateur" />
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <AlertTriangle size={40} className="text-[var(--text-faint)]" />
        <p className="text-[var(--text-muted)] text-sm">Utilisateur introuvable.</p>
        <Button variant="secondary" onClick={() => router.push('/admin/utilisateurs')}><ArrowLeft size={14} /> Retour</Button>
      </div>
    </>
  );

  const isSelf = user.id === me?.id;
  const gradient = gradients[user.id % gradients.length];
  const statutVariant = (s: string): 'success' | 'warning' | 'danger' => s === 'ACTIF' ? 'success' : s === 'EN_ATTENTE' ? 'warning' : 'danger';

  return (
    <>
      <Header
        title={`${user.prenom} ${user.nom}`}
        subtitle="Détail de l'utilisateur"
        breadcrumbs={[
          { label: 'Admin' },
          { label: 'Utilisateurs', href: '/admin/utilisateurs' },
          { label: `${user.prenom} ${user.nom}` },
        ]}
      />
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Profile header ──────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <Card>
            <CardBody className="p-0">
              {/* Gradient banner */}
              <div className={`h-24 bg-gradient-to-r ${gradient} relative rounded-t-2xl`}>
                <div className="absolute -bottom-8 left-6">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-black text-xl shadow-xl border-4 border-[var(--card)]`}>
                    {user.prenom[0]}{user.nom[0]}
                  </div>
                </div>
              </div>

              <div className="pt-12 px-6 pb-6">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-black text-[var(--text)] flex items-center gap-2">
                      {user.prenom} {user.nom}
                      {isSelf && <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2 py-0.5 rounded-full font-semibold">moi</span>}
                    </h2>

                    <div className="flex items-center flex-wrap gap-3 mt-2">
                      <Badge variant={statutVariant(user.statut)} dot>{STATUTS[user.statut] ?? user.statut}</Badge>
                      {user.role === 'SUPER_ADMIN' ? (
                        <span className="flex items-center gap-1 text-xs text-[var(--primary)] font-semibold"><ShieldCheck size={13} /> Super Admin</span>
                      ) : user.role ? (
                        <Badge variant="primary">{ROLES[user.role] ?? user.role}</Badge>
                      ) : (
                        <span className="text-xs text-[var(--text-faint)] italic">Rôle non assigné</span>
                      )}
                      {user.emailVerifie === false && (
                        <span className="flex items-center gap-1 text-[10px] text-[var(--warning)] bg-[var(--warning-bg)] px-2 py-0.5 rounded-full font-semibold ring-1 ring-[var(--warning)]/20">
                          <MailWarning size={10} /> Email non vérifié
                        </span>
                      )}
                    </div>

                    {/* Contact info */}
                    <div className="flex items-center flex-wrap gap-4 mt-4 text-sm text-[var(--text-muted)]">
                      <span className="flex items-center gap-1.5"><Mail size={13} className="text-[var(--text-faint)]" />{user.email}</span>
                      {user.telephone && <span className="flex items-center gap-1.5"><Phone size={13} className="text-[var(--text-faint)]" />{user.telephone}</span>}
                      <span className="flex items-center gap-1.5"><Calendar size={13} className="text-[var(--text-faint)]" />Inscrit le {formatDate(user.createdAt)}</span>
                      {user.updatedAt && <span className="flex items-center gap-1.5"><Clock size={13} className="text-[var(--text-faint)]" />Mis à jour le {formatDate(user.updatedAt)}</span>}
                    </div>
                  </div>

                  {/* Action buttons */}
                  {!isSelf && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {user.statut === 'ACTIF' && (
                        <Button size="sm" onClick={() => router.push(`/admin/utilisateurs/${user.id}/permissions`)}>
                          <KeyRound size={14} /> Gérer les accès
                        </Button>
                      )}
                      {user.statut === 'EN_ATTENTE' && (
                        <Button size="sm" onClick={() => openModal('validate')} disabled={user.emailVerifie === false}>
                          <UserCheck size={14} /> Valider
                        </Button>
                      )}
                      {user.statut === 'INVALIDE' && (
                        <Button size="sm" onClick={() => openModal('validate')} disabled={user.emailVerifie === false}>
                          <RotateCcw size={14} /> Réactiver
                        </Button>
                      )}
                      {user.statut === 'ACTIF' && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => openModal('editRole')}>
                            <UserCog size={14} /> Changer le rôle
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => openModal('invalidate')}>
                            <ShieldOff size={14} /> Suspendre
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => openModal('editInfo')}>
                        <Pencil size={14} /> Modifier
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openModal('delete')}>
                        <Trash2 size={14} className="text-rose-400" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>
        </motion.div>

        {/* ── Activity stats ──────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }} className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <MiniStat label="Total activités" value={auditStats.total} icon={Activity} color="blue" />
          <MiniStat label="Connexions" value={auditStats.logins} icon={LogIn} color="indigo" />
          <MiniStat label="Créations" value={auditStats.creates} icon={Plus} color="emerald" />
          <MiniStat label="Modifications" value={auditStats.updates} icon={Pencil} color="amber" />
          <MiniStat label="Suppressions" value={auditStats.deletes} icon={Trash2} color="red" />
        </motion.div>

        {/* ── Activity log ────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.15 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h3 className="text-base font-bold text-[var(--text)]">Journal d'activité</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Toutes les actions effectuées par cet utilisateur</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 bg-[var(--card-hover)] rounded-xl p-1 overflow-x-auto">
                    {filterTabs.map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => { setActionFilter(key); setAuditPage(1); }}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap',
                          actionFilter === key ? 'bg-[var(--card)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                        )}
                      >{label}</button>
                    ))}
                  </div>
                  <SearchInput value={auditSearch} onChange={(v) => { setAuditSearch(v); setAuditPage(1); }} className="w-48" placeholder="Rechercher..." />
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {auditLoading ? <PageSpinner /> : filteredAudit.length === 0 ? (
                <div className="text-center py-16 text-[var(--text-muted)]">
                  <Activity size={32} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Aucune activité trouvée</p>
                </div>
              ) : (
                <>
                  {/* Timeline */}
                  <div className="divide-y divide-[var(--border)]">
                    {paginatedAudit.map((log, idx) => {
                      const cfg = actionConfig[log.action] ?? defaultAction;
                      const Icon = cfg.icon;
                      return (
                        <motion.div
                          key={log.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.02 }}
                          className="flex items-start gap-4 px-6 py-4 hover:bg-[var(--card-hover)] transition-colors"
                        >
                          <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border', cfg.bg, cfg.border)}>
                            <Icon size={14} className={cfg.color} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn('text-xs font-bold uppercase tracking-wider', cfg.color)}>{cfg.label}</span>
                              <span className="text-xs text-[var(--text-muted)]">sur</span>
                              <span className="text-xs font-semibold text-[var(--text)]">{log.entite}</span>
                              {log.entiteId && <span className="text-[10px] text-[var(--text-faint)] bg-[var(--card-hover)] px-1.5 py-0.5 rounded-md">#{log.entiteId}</span>}
                            </div>
                            {log.details != null && (
                              <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2 font-mono bg-[var(--card-hover)] rounded-lg px-2.5 py-1.5 mt-1.5">
                                {typeof log.details === 'string' ? log.details : JSON.stringify(log.details, null, 0)}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-1.5 text-[10px] text-[var(--text-faint)]">
                              <span className="flex items-center gap-1"><Clock size={9} />{formatDateTime(log.createdAt)}</span>
                              {log.ipAdresse && <span>IP: {log.ipAdresse}</span>}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {filteredAudit.length > AUDIT_PER_PAGE && (
                    <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                      <p className="text-xs text-[var(--text-muted)]">{(safeAP - 1) * AUDIT_PER_PAGE + 1}–{Math.min(safeAP * AUDIT_PER_PAGE, filteredAudit.length)} sur {filteredAudit.length}</p>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setAuditPage(Math.max(1, safeAP - 1))} disabled={safeAP <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                        {Array.from({ length: Math.min(totalAuditPages, 7) }, (_, i) => {
                          let pn: number;
                          if (totalAuditPages <= 7) pn = i + 1;
                          else if (safeAP <= 4) pn = i + 1;
                          else if (safeAP >= totalAuditPages - 3) pn = totalAuditPages - 6 + i;
                          else pn = safeAP - 3 + i;
                          return <button key={pn} onClick={() => setAuditPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === safeAP ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                        })}
                        <button onClick={() => setAuditPage(Math.min(totalAuditPages, safeAP + 1))} disabled={safeAP >= totalAuditPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* MODALS                                                                */}
      {/* ══════════════════════════════════════════════════════════════════════ */}

      {/* ── Validate / Reactivate ─────────────────────────────────────────── */}
      <Modal open={modalMode === 'validate'} onClose={closeModal} title={user.statut === 'INVALIDE' ? 'Réactiver le compte' : 'Valider le compte'}>
        {user.emailVerifie === false && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--warning-bg)] border border-[var(--warning)]/20 rounded-xl text-sm text-[var(--warning)]"><MailWarning size={14} /> Email non vérifié.</div>
        )}
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Select label="Rôle à attribuer" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} options={roleOptions} />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button onClick={() => validerMutation.mutate({ uid: user.id, role: selectedRole })} disabled={user.emailVerifie === false} loading={validerMutation.isPending}>
            <UserCheck size={15} /> {user.statut === 'INVALIDE' ? 'Réactiver' : 'Valider'}
          </Button>
        </div>
      </Modal>

      {/* ── Invalidate ────────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'invalidate'} onClose={closeModal} title="Suspendre le compte">
        <div className="p-3 mb-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">L'utilisateur sera déconnecté et ne pourra plus accéder à la plateforme.</p>
        </div>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Input label="Motif de suspension (optionnel)" value={invalidateMotif} onChange={(e) => setInvalidateMotif(e.target.value)} placeholder="Ex: Poste non disponible..." />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button variant="secondary" onClick={() => invaliderMutation.mutate({ uid: user.id, motif: invalidateMotif || undefined })} loading={invaliderMutation.isPending}>
            <ShieldOff size={15} /> Suspendre
          </Button>
        </div>
      </Modal>

      {/* ── Change role ───────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'editRole'} onClose={closeModal} title="Changer le rôle">
        <p className="text-sm text-[var(--text-muted)] mb-4">Rôle actuel : <span className="text-[var(--primary)] font-semibold">{ROLES[user.role ?? ''] ?? user.role ?? 'Aucun'}</span></p>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Select label="Nouveau rôle" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} options={roleOptions} />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button onClick={() => modifierMutation.mutate({ uid: user.id, data: { role: selectedRole } })} loading={modifierMutation.isPending} disabled={selectedRole === user.role}>
            <UserCog size={15} /> Appliquer
          </Button>
        </div>
      </Modal>

      {/* ── Edit info ─────────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'editInfo'} onClose={closeModal} title="Modifier les informations">
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Prénom" value={editPrenom} onChange={(e) => setEditPrenom(e.target.value)} />
            <Input label="Nom" value={editNom} onChange={(e) => setEditNom(e.target.value)} />
          </div>
          <Input label="Téléphone" value={editTelephone} onChange={(e) => setEditTelephone(e.target.value)} placeholder="+212..." />
        </div>
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button onClick={() => {
            const d: Record<string, string> = {};
            if (editNom !== user.nom) d.nom = editNom;
            if (editPrenom !== user.prenom) d.prenom = editPrenom;
            if (editTelephone !== (user.telephone ?? '')) d.telephone = editTelephone;
            if (Object.keys(d).length === 0) { closeModal(); return; }
            modifierMutation.mutate({ uid: user.id, data: d });
          }} loading={modifierMutation.isPending}>
            <Pencil size={15} /> Enregistrer
          </Button>
        </div>
      </Modal>

      {/* ── Delete ────────────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'delete'} onClose={closeModal} title="Supprimer l'utilisateur">
        <div className="p-4 mb-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">Cette action est irréversible.</p>
          <p className="text-xs text-red-600 dark:text-red-500 mt-1">Le compte de <strong>{user.prenom} {user.nom}</strong> et toutes ses données seront supprimés définitivement.</p>
        </div>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button variant="secondary" onClick={() => supprimerMutation.mutate(user.id)} loading={supprimerMutation.isPending} className="!text-red-600 dark:!text-red-400 !border-red-200 dark:!border-red-800/40 hover:!bg-red-50 dark:hover:!bg-red-950/20">
            <Trash2 size={15} /> Supprimer définitivement
          </Button>
        </div>
      </Modal>
    </>
  );
}

// ─── Mini stat card ──────────────────────────────────────────────────────────

function MiniStat({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  const g: Record<string, string> = { blue: 'from-blue-500 to-cyan-600', indigo: 'from-indigo-500 to-violet-600', emerald: 'from-emerald-500 to-teal-600', amber: 'from-amber-500 to-orange-600', red: 'from-red-500 to-rose-600' };
  const t: Record<string, string> = { blue: 'text-blue-600 dark:text-blue-400', indigo: 'text-indigo-600 dark:text-indigo-400', emerald: 'text-emerald-600 dark:text-emerald-400', amber: 'text-amber-600 dark:text-amber-400', red: 'text-red-600 dark:text-red-400' };
  return (
    <Card><CardBody className="p-3.5">
      <div className="flex items-center gap-2.5">
        <div className={cn('w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', g[color])}><Icon size={14} /></div>
        <div><p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p><p className={cn('text-base font-black', t[color])}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}
