'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
import { formatDate, ROLES, STATUTS } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  UserCheck, ShieldOff, Trash2, ShieldCheck, MailWarning,
  Users, ChevronLeft, ChevronRight, List, LayoutGrid,
  Clock, ShieldAlert, CheckCircle2, AlertTriangle, Mail,
  Calendar, Eye, Pencil, RotateCcw, UserCog, Phone,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Utilisateur {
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

type ViewMode = 'list' | 'card';
type StatusFilter = 'ALL' | 'ACTIF' | 'EN_ATTENTE' | 'INVALIDE';
type ModalMode = 'validate' | 'invalidate' | 'editRole' | 'editInfo' | 'delete' | null;

const PER_PAGE = 12;

const statusTabs: { key: StatusFilter; label: string; icon: React.ElementType; count?: number }[] = [
  { key: 'ALL',        label: 'Tous',       icon: Users },
  { key: 'ACTIF',      label: 'Actifs',     icon: CheckCircle2 },
  { key: 'EN_ATTENTE', label: 'En attente', icon: Clock },
  { key: 'INVALIDE',   label: 'Invalidés',  icon: ShieldOff },
];

const gradients = [
  'from-blue-500 to-cyan-600', 'from-emerald-500 to-teal-600', 'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600', 'from-amber-500 to-orange-600', 'from-indigo-500 to-blue-600',
];

const roleOptions = [
  { value: 'USER',        label: 'Utilisateur — lecture + création' },
  { value: 'ADMIN',       label: 'Admin — accès médical complet' },
  { value: 'PHARMACIEN',  label: 'Pharmacien — gestion stock & catalogue' },
  { value: 'VENDEUR',     label: 'Vendeur — ventes au comptoir' },
  { value: 'CAISSIER',    label: 'Caissier — encaissements' },
  { value: 'SUPER_ADMIN', label: 'Super Admin — accès total' },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UtilisateursPage() {
  const { user: me } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [view, setView] = useState<ViewMode>('list');
  useEffect(() => { if (window.innerWidth < 1024) setView('card'); }, []);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);

  // Modal state
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [target, setTarget] = useState<Utilisateur | null>(null);
  const [selectedRole, setSelectedRole] = useState('ADMIN');
  const [invalidateMotif, setInvalidateMotif] = useState('');
  const [editNom, setEditNom] = useState('');
  const [editPrenom, setEditPrenom] = useState('');
  const [editTelephone, setEditTelephone] = useState('');
  const [error, setError] = useState('');

  // ─── Queries & mutations ─────────────────────────────────────────────────

  const { data, isLoading } = useQuery({
    queryKey: ['utilisateurs'],
    queryFn: async () => {
      const res = await api.get('/utilisateurs?limit=500');
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as Utilisateur[];
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['utilisateurs'] });

  const validerMutation = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) => api.patch(`/utilisateurs/${id}/valider`, { role }),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Compte validé', 'Le compte a été activé avec succès.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const invaliderMutation = useMutation({
    mutationFn: ({ id, motif }: { id: number; motif?: string }) => api.patch(`/utilisateurs/${id}/invalider`, { motif }),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Compte suspendu', 'Le compte a été désactivé.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const modifierMutation = useMutation({
    mutationFn: ({ id, data: d }: { id: number; data: Record<string, string> }) => api.patch(`/utilisateurs/${id}`, d),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Utilisateur modifié', 'Les informations ont été mises à jour.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const supprimerMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/utilisateurs/${id}`),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Utilisateur supprimé', 'Le compte a été supprimé définitivement.'); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  // ─── Modal helpers ────────────────────────────────────────────────────────

  function openModal(mode: ModalMode, user: Utilisateur) {
    setTarget(user);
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

  function closeModal() {
    setModalMode(null);
    setTarget(null);
    setError('');
  }

  const statutVariant = (s: string): 'success' | 'warning' | 'danger' => s === 'ACTIF' ? 'success' : s === 'EN_ATTENTE' ? 'warning' : 'danger';

  // ─── Auth guard ───────────────────────────────────────────────────────────

  if (me?.role !== 'SUPER_ADMIN') return (
    <>
      <Header title="Utilisateurs" />
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <ShieldAlert size={40} className="text-[var(--text-faint)]" />
        <p className="text-[var(--text-muted)] text-sm">Accès réservé au Super Admin.</p>
      </div>
    </>
  );

  // ─── Filtering & pagination ─────────────────────────────────────────────────

  const filtered = useMemo(() => {
    let list = data ?? [];
    if (statusFilter !== 'ALL') list = list.filter((u) => u.statut === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((u) => `${u.nom} ${u.prenom} ${u.email} ${u.role ?? ''}`.toLowerCase().includes(q));
    }
    return list;
  }, [data, statusFilter, search]);

  const stats = useMemo(() => {
    const all = data ?? [];
    return {
      total: all.length,
      actifs: all.filter((u) => u.statut === 'ACTIF').length,
      enAttente: all.filter((u) => u.statut === 'EN_ATTENTE').length,
      invalides: all.filter((u) => u.statut === 'INVALIDE').length,
    };
  }, [data]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safeP = Math.min(page, totalPages);
  const paginated = filtered.slice((safeP - 1) * PER_PAGE, safeP * PER_PAGE);

  // ─── Action buttons factory ─────────────────────────────────────────────────

  function ActionButtons({ u }: { u: Utilisateur }) {
    const isSelf = u.id === me?.id;
    return (
      <div className="flex items-center gap-1.5">
        <button onClick={() => router.push(`/admin/utilisateurs/${u.id}`)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--primary-bg)] hover:text-[var(--primary)] transition-all" title="Voir le profil"><Eye size={14} /></button>
        {!isSelf && (
          <>
            {u.statut === 'EN_ATTENTE' && (
              <button onClick={() => openModal('validate', u)} disabled={u.emailVerifie === false} className="p-1.5 rounded-lg text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-all disabled:opacity-30" title={u.emailVerifie === false ? 'Email non vérifié' : 'Valider le compte'}><UserCheck size={14} /></button>
            )}
            {u.statut === 'ACTIF' && (
              <button onClick={() => openModal('invalidate', u)} className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-all" title="Suspendre le compte"><ShieldOff size={14} /></button>
            )}
            {u.statut === 'INVALIDE' && (
              <button onClick={() => openModal('validate', u)} disabled={u.emailVerifie === false} className="p-1.5 rounded-lg text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-all disabled:opacity-30" title="Réactiver le compte"><RotateCcw size={14} /></button>
            )}
            {u.statut === 'ACTIF' && (
              <button onClick={() => openModal('editRole', u)} className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-all" title="Changer le rôle"><UserCog size={14} /></button>
            )}
            <button onClick={() => openModal('editInfo', u)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-hover)] hover:text-[var(--text)] transition-all" title="Modifier les infos"><Pencil size={14} /></button>
            <button onClick={() => openModal('delete', u)} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all" title="Supprimer"><Trash2 size={14} /></button>
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <Header title="Utilisateurs" subtitle="Gestion complète des comptes et des rôles" breadcrumbs={[{ label: 'Admin' }, { label: 'Utilisateurs' }]} />
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Stats ───────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total" value={stats.total} icon={Users} color="blue" />
          <StatCard label="Actifs" value={stats.actifs} icon={CheckCircle2} color="emerald" />
          <StatCard label="En attente" value={stats.enAttente} icon={Clock} color="amber" />
          <StatCard label="Invalidés" value={stats.invalides} icon={ShieldOff} color="red" />
        </motion.div>

        {/* Pending alert */}
        <AnimatePresence>
          {stats.enAttente > 0 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex items-center gap-3 p-4 bg-[var(--warning-bg)] border border-[var(--warning)]/20 rounded-2xl">
              <div className="w-9 h-9 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shrink-0 shadow-sm"><UserCheck size={16} className="text-white" /></div>
              <div>
                <p className="text-sm text-[var(--warning)] font-semibold">{stats.enAttente} compte{stats.enAttente > 1 ? 's' : ''} en attente de validation</p>
                <p className="text-xs text-[var(--text-muted)]">Cliquez sur un utilisateur pour le valider et lui attribuer un rôle.</p>
              </div>
              <Button size="xs" variant="secondary" className="ml-auto shrink-0" onClick={() => { setStatusFilter('EN_ATTENTE'); setPage(1); }}>Voir</Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main card ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                {/* Status filter tabs */}
                <div className="flex items-center gap-1 bg-[var(--card-hover)] rounded-xl p-1">
                  {statusTabs.map(({ key, label, icon: Icon }) => {
                    const cnt = key === 'ALL' ? stats.total : key === 'ACTIF' ? stats.actifs : key === 'EN_ATTENTE' ? stats.enAttente : stats.invalides;
                    return (
                      <button key={key} onClick={() => { setStatusFilter(key); setPage(1); }} className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200', statusFilter === key ? 'bg-[var(--card)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]')}>
                        <Icon size={12} />{label}
                        <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full', statusFilter === key ? 'bg-[var(--primary-bg)] text-[var(--primary)]' : 'bg-[var(--card)] text-[var(--text-faint)]')}>{cnt}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    <button onClick={() => setView('list')} className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue liste"><List size={14} /></button>
                    <button onClick={() => setView('card')} className={cn('p-1.5 rounded-md transition-all', view === 'card' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')} title="Vue cartes"><LayoutGrid size={14} /></button>
                  </div>
                  <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} className="w-56" />
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? <PageSpinner /> : filtered.length === 0 ? (
                <div className="text-center py-20 text-[var(--text-muted)]"><Users size={36} className="mx-auto mb-3 opacity-30" /><p className="text-sm font-medium">Aucun utilisateur trouvé</p></div>
              ) : view === 'list' ? (
                /* ── Table view ────────────────────── */
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Utilisateur</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Rôle</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Téléphone</th>
                        <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Inscription</th>
                        <th className="text-right px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {paginated.map((u, idx) => (
                        <motion.tr key={u.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }} className="hover:bg-[var(--card-hover)] transition-colors group">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <button onClick={() => router.push(`/admin/utilisateurs/${u.id}`)} className={`w-9 h-9 rounded-full bg-gradient-to-br ${gradients[u.id % gradients.length]} flex items-center justify-center text-white font-semibold text-xs shrink-0 shadow-sm hover:scale-105 transition-transform`}>
                                {u.prenom[0]}{u.nom[0]}
                              </button>
                              <div>
                                <button onClick={() => router.push(`/admin/utilisateurs/${u.id}`)} className="text-sm font-semibold text-[var(--text)] flex items-center gap-1.5 hover:text-[var(--primary)] transition-colors">
                                  {u.prenom} {u.nom}
                                  {u.id === me?.id && <span className="text-[10px] bg-[var(--primary-bg)] text-[var(--primary)] px-1.5 py-0.5 rounded-full font-semibold">moi</span>}
                                </button>
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
                                  {u.emailVerifie === false && (
                                    <span className="flex items-center gap-0.5 text-[10px] text-[var(--warning)] bg-[var(--warning-bg)] px-1.5 py-0.5 rounded-full font-semibold ring-1 ring-[var(--warning)]/20"><MailWarning size={9} /> Non vérifié</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {u.role === 'SUPER_ADMIN' ? (
                              <div className="flex items-center gap-1.5 text-sm text-[var(--primary)] font-semibold"><ShieldCheck size={14} /> Super Admin</div>
                            ) : u.role ? (
                              <Badge variant="primary">{ROLES[u.role] ?? u.role}</Badge>
                            ) : (
                              <span className="text-[var(--text-faint)] text-sm italic">Non assigné</span>
                            )}
                          </td>
                          <td className="px-6 py-4"><Badge variant={statutVariant(u.statut)} dot>{STATUTS[u.statut] ?? u.statut}</Badge></td>
                          <td className="px-6 py-4 text-sm text-[var(--text-muted)] hidden lg:table-cell">
                            {u.telephone ? (
                              <span className="flex items-center gap-1.5"><Phone size={12} className="text-[var(--text-faint)]" />{u.telephone}</span>
                            ) : <span className="text-[var(--text-faint)]">—</span>}
                          </td>
                          <td className="px-6 py-4 text-sm text-[var(--text-muted)] hidden md:table-cell">{formatDate(u.createdAt)}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end">
                              <ActionButtons u={u} />
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ── Card view ─────────────────────── */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
                  {paginated.map((u, idx) => (
                    <UserCard key={u.id} u={u} idx={(safeP - 1) * PER_PAGE + idx} me={me} onNavigate={() => router.push(`/admin/utilisateurs/${u.id}`)} actions={<ActionButtons u={u} />} />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {filtered.length > PER_PAGE && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">{(safeP - 1) * PER_PAGE + 1}–{Math.min(safeP * PER_PAGE, filtered.length)} sur {filtered.length}</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(Math.max(1, safeP - 1))} disabled={safeP <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (totalPages <= 7) pn = i + 1; else if (safeP <= 4) pn = i + 1; else if (safeP >= totalPages - 3) pn = totalPages - 6 + i; else pn = safeP - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === safeP ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage(Math.min(totalPages, safeP + 1))} disabled={safeP >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* MODALS                                                                */}
      {/* ══════════════════════════════════════════════════════════════════════ */}

      {/* ── Validate / Reactivate modal ─────────────────────────────────────── */}
      <Modal open={modalMode === 'validate'} onClose={closeModal} title={target?.statut === 'INVALIDE' ? 'Réactiver le compte' : 'Valider le compte'}>
        <div className="flex items-center gap-3 mb-5">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[(target?.id ?? 0) % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {target?.prenom[0]}{target?.nom[0]}
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">{target?.prenom} {target?.nom}</p>
            <p className="text-xs text-[var(--text-muted)]">{target?.email}</p>
          </div>
        </div>
        {target?.emailVerifie === false && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--warning-bg)] border border-[var(--warning)]/20 rounded-xl text-sm text-[var(--warning)]"><MailWarning size={14} /> Cet utilisateur n'a pas encore vérifié son email.</div>
        )}
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Select label="Rôle à attribuer" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} options={roleOptions} />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button onClick={() => target && validerMutation.mutate({ id: target.id, role: selectedRole })} disabled={target?.emailVerifie === false} loading={validerMutation.isPending}>
            <UserCheck size={15} /> {target?.statut === 'INVALIDE' ? 'Réactiver' : 'Valider'}
          </Button>
        </div>
      </Modal>

      {/* ── Invalidate modal ────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'invalidate'} onClose={closeModal} title="Suspendre le compte">
        <div className="flex items-center gap-3 mb-5">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[(target?.id ?? 0) % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {target?.prenom[0]}{target?.nom[0]}
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">{target?.prenom} {target?.nom}</p>
            <p className="text-xs text-[var(--text-muted)]">{target?.email} — <span className="text-[var(--primary)]">{ROLES[target?.role ?? ''] ?? target?.role}</span></p>
          </div>
        </div>
        <div className="p-3 mb-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">L'utilisateur sera déconnecté et ne pourra plus accéder à la plateforme.</p>
        </div>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Input label="Motif de suspension (optionnel)" value={invalidateMotif} onChange={(e) => setInvalidateMotif(e.target.value)} placeholder="Ex: Poste non disponible..." />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button variant="secondary" onClick={() => target && invaliderMutation.mutate({ id: target.id, motif: invalidateMotif || undefined })} loading={invaliderMutation.isPending}>
            <ShieldOff size={15} /> Suspendre le compte
          </Button>
        </div>
      </Modal>

      {/* ── Change role modal ───────────────────────────────────────────────── */}
      <Modal open={modalMode === 'editRole'} onClose={closeModal} title="Changer le rôle">
        <div className="flex items-center gap-3 mb-5">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[(target?.id ?? 0) % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {target?.prenom[0]}{target?.nom[0]}
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">{target?.prenom} {target?.nom}</p>
            <p className="text-xs text-[var(--text-muted)]">Rôle actuel : <span className="text-[var(--primary)] font-semibold">{ROLES[target?.role ?? ''] ?? target?.role ?? 'Aucun'}</span></p>
          </div>
        </div>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <Select label="Nouveau rôle" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} options={roleOptions} />
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button onClick={() => target && modifierMutation.mutate({ id: target.id, data: { role: selectedRole } })} loading={modifierMutation.isPending} disabled={selectedRole === target?.role}>
            <UserCog size={15} /> Appliquer le rôle
          </Button>
        </div>
      </Modal>

      {/* ── Edit info modal ─────────────────────────────────────────────────── */}
      <Modal open={modalMode === 'editInfo'} onClose={closeModal} title="Modifier les informations">
        <div className="flex items-center gap-3 mb-5">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[(target?.id ?? 0) % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {target?.prenom[0]}{target?.nom[0]}
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">{target?.prenom} {target?.nom}</p>
            <p className="text-xs text-[var(--text-muted)]">{target?.email}</p>
          </div>
        </div>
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
            if (!target) return;
            const d: Record<string, string> = {};
            if (editNom !== target.nom) d.nom = editNom;
            if (editPrenom !== target.prenom) d.prenom = editPrenom;
            if (editTelephone !== (target.telephone ?? '')) d.telephone = editTelephone;
            if (Object.keys(d).length === 0) { closeModal(); return; }
            modifierMutation.mutate({ id: target.id, data: d });
          }} loading={modifierMutation.isPending}>
            <Pencil size={15} /> Enregistrer
          </Button>
        </div>
      </Modal>

      {/* ── Delete confirmation modal ───────────────────────────────────────── */}
      <Modal open={modalMode === 'delete'} onClose={closeModal} title="Supprimer l'utilisateur">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center text-white shadow-md shrink-0"><Trash2 size={18} /></div>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">{target?.prenom} {target?.nom}</p>
            <p className="text-xs text-[var(--text-muted)]">{target?.email}</p>
          </div>
        </div>
        <div className="p-4 mb-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">Cette action est irréversible.</p>
          <p className="text-xs text-red-600 dark:text-red-500 mt-1">Le compte et toutes les données associées seront supprimés définitivement.</p>
        </div>
        {error && <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertTriangle size={14} /> {error}</div>}
        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={closeModal}>Annuler</Button>
          <Button variant="secondary" onClick={() => target && supprimerMutation.mutate(target.id)} loading={supprimerMutation.isPending} className="!text-red-600 dark:!text-red-400 !border-red-200 dark:!border-red-800/40 hover:!bg-red-50 dark:hover:!bg-red-950/20">
            <Trash2 size={15} /> Supprimer définitivement
          </Button>
        </div>
      </Modal>
    </>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  const g: Record<string, string> = { blue: 'from-blue-500 to-cyan-600', emerald: 'from-emerald-500 to-teal-600', amber: 'from-amber-500 to-orange-600', red: 'from-red-500 to-rose-600' };
  const t: Record<string, string> = { blue: 'text-blue-600 dark:text-blue-400', emerald: 'text-emerald-600 dark:text-emerald-400', amber: 'text-amber-600 dark:text-amber-400', red: 'text-red-600 dark:text-red-400' };
  return (
    <Card><CardBody className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', g[color])}><Icon size={18} /></div>
        <div><p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p><p className={cn('text-lg font-black', t[color])}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}

// ─── User card view ──────────────────────────────────────────────────────────

function UserCard({ u, idx, me, onNavigate, actions }: {
  u: Utilisateur; idx: number; me: any; onNavigate: () => void; actions: React.ReactNode;
}) {
  const statutVariant = (s: string): 'success' | 'warning' | 'danger' => s === 'ACTIF' ? 'success' : s === 'EN_ATTENTE' ? 'warning' : 'danger';
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (idx % PER_PAGE) * 0.03 }} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 group">
      <div className={`h-1 bg-gradient-to-r ${gradients[u.id % gradients.length]}`} />
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <button onClick={onNavigate} className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[u.id % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0 hover:scale-105 transition-transform`}>
            {u.prenom[0]}{u.nom[0]}
          </button>
          <div className="flex-1 min-w-0">
            <button onClick={onNavigate} className="text-sm font-bold text-[var(--text)] truncate flex items-center gap-1.5 hover:text-[var(--primary)] transition-colors">
              {u.prenom} {u.nom}
              {u.id === me?.id && <span className="text-[10px] bg-[var(--primary-bg)] text-[var(--primary)] px-1.5 py-0.5 rounded-full font-semibold">moi</span>}
            </button>
            <div className="flex items-center gap-1 mt-0.5">
              <Mail size={10} className="text-[var(--text-faint)]" />
              <p className="text-xs text-[var(--text-muted)] truncate">{u.email}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap mb-3">
          <Badge variant={statutVariant(u.statut)} dot>{STATUTS[u.statut] ?? u.statut}</Badge>
          {u.role === 'SUPER_ADMIN' ? (
            <span className="flex items-center gap-1 text-xs text-[var(--primary)] font-semibold"><ShieldCheck size={12} /> Super Admin</span>
          ) : u.role ? (
            <Badge variant="primary">{ROLES[u.role] ?? u.role}</Badge>
          ) : null}
          {u.emailVerifie === false && <span className="flex items-center gap-0.5 text-[10px] text-[var(--warning)] bg-[var(--warning-bg)] px-1.5 py-0.5 rounded-full font-semibold ring-1 ring-[var(--warning)]/20"><MailWarning size={9} /> Non vérifié</span>}
        </div>

        {u.telephone && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-2">
            <Phone size={11} className="text-[var(--text-faint)]" />{u.telephone}
          </div>
        )}
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-4">
          <Calendar size={11} className="text-[var(--text-faint)]" /> Inscrit le {formatDate(u.createdAt)}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
          {actions}
        </div>
      </div>
    </motion.div>
  );
}
