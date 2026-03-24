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
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { useToast } from '@/components/ui/Toast';
import { cn, formatDate } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  Truck, Plus, X, Pencil, Trash2, ChevronLeft, ChevronRight,
  Phone, Mail, MapPin, Building2, History, TrendingUp,
  PackageCheck, ShoppingCart, AlertCircle, Eye, LayoutGrid, List,
  Globe, FileText, AlertTriangle, CheckCircle2, XCircle,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

const TYPE_FOURNISSEUR = ['GROSSISTE', 'IMPORTATEUR', 'FABRICANT_LOCAL', 'DISTRIBUTEUR', 'AUTRE'] as const;
type TypeFournisseur = typeof TYPE_FOURNISSEUR[number];

const TYPE_FOURNISSEUR_LABELS: Record<TypeFournisseur, string> = {
  GROSSISTE: 'Grossiste', IMPORTATEUR: 'Importateur',
  FABRICANT_LOCAL: 'Fabricant local', DISTRIBUTEUR: 'Distributeur', AUTRE: 'Autre',
};

const TYPE_ACTIVITE = ['COMMANDE', 'LIVRAISON', 'PAIEMENT', 'CONTACT', 'INCIDENT', 'RETOUR', 'AUTRE'] as const;
type TypeActivite = typeof TYPE_ACTIVITE[number];

const TYPE_ACTIVITE_LABELS: Record<TypeActivite, string> = {
  COMMANDE: 'Commande', LIVRAISON: 'Livraison', PAIEMENT: 'Paiement',
  CONTACT: 'Contact', INCIDENT: 'Incident', RETOUR: 'Retour', AUTRE: 'Autre',
};

const ACTIVITE_ICONS: Record<TypeActivite, React.ElementType> = {
  COMMANDE: ShoppingCart, LIVRAISON: PackageCheck, PAIEMENT: TrendingUp,
  CONTACT: Phone, INCIDENT: AlertCircle, RETOUR: ChevronLeft, AUTRE: History,
};

const ACTIVITE_COLORS: Record<TypeActivite, string> = {
  COMMANDE: 'text-blue-500 bg-blue-500/10',
  LIVRAISON: 'text-green-500 bg-green-500/10',
  PAIEMENT: 'text-emerald-500 bg-emerald-500/10',
  CONTACT: 'text-purple-500 bg-purple-500/10',
  INCIDENT: 'text-red-500 bg-red-500/10',
  RETOUR: 'text-orange-500 bg-orange-500/10',
  AUTRE: 'text-gray-500 bg-gray-500/10',
};

interface Fournisseur {
  id: number;
  nom: string;
  responsable?: string;
  telephone?: string;
  email?: string;
  adresse?: string;
  ville?: string;
  pays: string;
  ninea?: string;
  type: TypeFournisseur;
  notes?: string;
  actif: boolean;
  createdAt: string;
  _count?: { activites: number };
}

interface Activite {
  id: number;
  fournisseurId: number;
  type: TypeActivite;
  description: string;
  montant?: number;
  date: string;
  utilisateurId?: number;
}

interface Stats {
  totalActivites: number;
  totalCommandes: number;
  totalLivraisons: number;
  montantTotal: number;
}

type FournisseurFormValues = Omit<Fournisseur, 'id' | 'createdAt' | '_count'>;
type ActiviteFormValues = Pick<Activite, 'type' | 'description' | 'montant'> & { date: string };

const TYPE_COLORS: Record<TypeFournisseur, string> = {
  GROSSISTE: 'from-blue-500 to-cyan-600',
  IMPORTATEUR: 'from-violet-500 to-purple-600',
  FABRICANT_LOCAL: 'from-emerald-500 to-teal-600',
  DISTRIBUTEUR: 'from-amber-500 to-orange-600',
  AUTRE: 'from-gray-500 to-slate-600',
};

// ── Fournisseur Form Modal ─────────────────────────────────────────────────────

function FournisseurModal({ f, onClose }: { f?: Fournisseur | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const isEdit = !!f;

  const { register, handleSubmit, formState: { errors } } = useForm<FournisseurFormValues>({
    defaultValues: f ?? { pays: 'Sénégal', type: 'GROSSISTE', actif: true },
  });

  const mutation = useMutation({
    mutationFn: (data: Partial<FournisseurFormValues>) =>
      isEdit ? api.patch(`/fournisseurs/${f!.id}`, data) : api.post('/fournisseurs', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fournisseurs'] });
      toast.success(isEdit ? 'Fournisseur modifié' : 'Fournisseur créé');
      onClose();
    },
  });

  const inputCls = 'w-full px-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

  return (
    <Modal open onClose={onClose} title={isEdit ? 'Modifier le fournisseur' : 'Nouveau fournisseur'} size="lg">
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
        {mutation.error && (
          <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
            <AlertTriangle size={14} />{getErrorMessage(mutation.error)}
          </div>
        )}

        {/* Section: Identity */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Building2 size={12} /> Identité</p>
          <div className="pt-2 space-y-4">
            <div>
              <label className={labelCls}>Nom / Raison sociale *</label>
              <input {...register('nom', { required: 'Requis' })} className={cn(inputCls, errors.nom && 'border-[var(--danger)]')} placeholder="Ex: PNA - Pharmacie Nationale d'Approvisionnement" />
              {errors.nom && <p className="text-xs text-[var(--danger)] mt-1">{errors.nom.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Type</label>
                <select {...register('type')} className={inputCls}>
                  {TYPE_FOURNISSEUR.map((t) => <option key={t} value={t}>{TYPE_FOURNISSEUR_LABELS[t]}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Responsable</label>
                <input {...register('responsable')} className={inputCls} placeholder="Nom du contact" />
              </div>
            </div>
            <div>
              <label className={labelCls}>NINEA <span className="normal-case font-normal text-[var(--text-faint)]">(identifiant fiscal)</span></label>
              <input {...register('ninea')} className={inputCls} placeholder="Ex: 000000000 0000 A1" />
            </div>
          </div>
        </div>

        {/* Section: Contact */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Phone size={12} /> Contact</p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className={labelCls}>Téléphone</label>
              <input {...register('telephone')} className={inputCls} placeholder="+221 77 000 00 00" />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input {...register('email')} className={inputCls} placeholder="contact@exemple.sn" />
            </div>
          </div>
        </div>

        {/* Section: Location */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><MapPin size={12} /> Localisation</p>
          <div className="pt-2 space-y-4">
            <div>
              <label className={labelCls}>Adresse</label>
              <input {...register('adresse')} className={inputCls} placeholder="Adresse complète" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Ville</label>
                <input {...register('ville')} className={inputCls} placeholder="Dakar" />
              </div>
              <div>
                <label className={labelCls}>Pays</label>
                <input {...register('pays')} className={inputCls} />
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className={labelCls}>Notes</label>
          <textarea {...register('notes')} className={cn(inputCls, 'resize-none')} rows={2} placeholder="Informations complémentaires..." />
        </div>

        {isEdit && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] cursor-pointer hover:border-[var(--primary)]/40 transition-colors">
            <input type="checkbox" {...register('actif')} className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]/20" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Fournisseur actif</p>
              <p className="text-xs text-[var(--text-muted)]">Désactiver pour masquer ce fournisseur</p>
            </div>
          </label>
        )}

        <div className="flex justify-end gap-3 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? <><Pencil size={14} /> Modifier</> : <><Plus size={14} /> Créer</>}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Activité Form ─────────────────────────────────────────────────────────────

function ActiviteForm({ fournisseurId, onDone }: { fournisseurId: number; onDone: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ActiviteFormValues>({
    defaultValues: { type: 'CONTACT', date: new Date().toISOString().slice(0, 10) },
  });

  const mutation = useMutation({
    mutationFn: (data: ActiviteFormValues) =>
      api.post(`/fournisseurs/${fournisseurId}/activites`, {
        ...data,
        montant: data.montant ? Number(data.montant) : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fournisseur', fournisseurId] });
      qc.invalidateQueries({ queryKey: ['fournisseur-stats', fournisseurId] });
      reset({ type: 'CONTACT', date: new Date().toISOString().slice(0, 10) });
      onDone();
    },
  });

  return (
    <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-3 bg-[var(--surface)] rounded-xl p-4 border border-[var(--border)]">
      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Nouvelle activité</p>
      {mutation.error && (
        <p className="text-xs text-[var(--danger)]">{getErrorMessage(mutation.error)}</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <select {...register('type')} className="input w-full text-sm">
            {TYPE_ACTIVITE.map((t) => <option key={t} value={t}>{TYPE_ACTIVITE_LABELS[t]}</option>)}
          </select>
        </div>
        <div>
          <input type="date" {...register('date')} className="input w-full text-sm" />
        </div>
      </div>
      <div>
        <input
          {...register('description', { required: 'Requis' })}
          className="input w-full text-sm"
          placeholder="Description de l'activité..."
        />
        {errors.description && <p className="text-xs text-[var(--danger)] mt-1">{errors.description.message}</p>}
      </div>
      <div className="flex items-center gap-3">
        <input
          type="number"
          {...register('montant')}
          className="input w-40 text-sm"
          placeholder="Montant FCFA"
          min="0"
        />
        <Button type="submit" size="sm" disabled={mutation.isPending} className="ml-auto">
          {mutation.isPending ? 'Ajout...' : 'Enregistrer'}
        </Button>
      </div>
    </form>
  );
}

// ── Detail Drawer ─────────────────────────────────────────────────────────────

function FournisseurDrawer({
  f,
  canManage,
  onClose,
  onEdit,
}: {
  f: Fournisseur;
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data: detail } = useQuery({
    queryKey: ['fournisseur', f.id],
    queryFn: () => api.get(`/fournisseurs/${f.id}`).then((r) => r.data?.data ?? r.data),
  });

  const { data: stats } = useQuery<Stats>({
    queryKey: ['fournisseur-stats', f.id],
    queryFn: () => api.get(`/fournisseurs/${f.id}/stats`).then((r) => r.data?.data ?? r.data),
  });

  const deleteActivite = useMutation({
    mutationFn: (aid: number) => api.delete(`/fournisseurs/${f.id}/activites/${aid}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fournisseur', f.id] });
      qc.invalidateQueries({ queryKey: ['fournisseur-stats', f.id] });
    },
  });

  const activites: Activite[] = detail?.activites ?? [];

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="w-full max-w-lg bg-[var(--card)] border-l border-[var(--border)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
              <Truck size={18} className="text-[var(--primary)]" />
            </div>
            <div>
              <h2 className="font-semibold text-[var(--text)]">{f.nom}</h2>
              <p className="text-xs text-[var(--text-muted)]">{TYPE_FOURNISSEUR_LABELS[f.type]} · {f.ville ?? f.pays}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canManage && (
              <button
                onClick={onEdit}
                className="p-2 rounded-lg hover:bg-[var(--primary)]/10 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors"
              >
                <Pencil size={16} />
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-[var(--surface)] text-[var(--text-muted)]">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Stats */}
          {stats && (
            <div className="grid grid-cols-2 gap-3 p-6 border-b border-[var(--border)]">
              {[
                { label: 'Activités', value: stats.totalActivites, icon: History },
                { label: 'Commandes', value: stats.totalCommandes, icon: ShoppingCart },
                { label: 'Livraisons', value: stats.totalLivraisons, icon: PackageCheck },
                { label: 'Montant total', value: `${stats.montantTotal.toLocaleString('fr-FR')} F`, icon: TrendingUp },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="bg-[var(--surface)] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
                    <Icon size={14} className="text-[var(--primary)]" />
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">{label}</p>
                    <p className="text-sm font-semibold text-[var(--text)]">{value}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Infos */}
          <div className="px-6 py-4 space-y-2 border-b border-[var(--border)]">
            {f.responsable && (
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <Building2 size={14} /> {f.responsable}
              </div>
            )}
            {f.telephone && (
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <Phone size={14} />
                <a href={`tel:${f.telephone}`} className="hover:text-[var(--primary)]">{f.telephone}</a>
              </div>
            )}
            {f.email && (
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <Mail size={14} />
                <a href={`mailto:${f.email}`} className="hover:text-[var(--primary)]">{f.email}</a>
              </div>
            )}
            {(f.adresse || f.ville) && (
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <MapPin size={14} /> {[f.adresse, f.ville, f.pays].filter(Boolean).join(', ')}
              </div>
            )}
            {f.ninea && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-faint)] font-mono">
                NINEA: {f.ninea}
              </div>
            )}
            {f.notes && (
              <p className="text-xs text-[var(--text-muted)] italic mt-1">{f.notes}</p>
            )}
          </div>

          {/* Activités */}
          <div className="px-6 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Historique des activités
              </p>
              {canManage && (
                <button
                  onClick={() => setShowForm((v) => !v)}
                  className="flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                >
                  <Plus size={12} /> Ajouter
                </button>
              )}
            </div>

            <AnimatePresence>
              {showForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <ActiviteForm fournisseurId={f.id} onDone={() => setShowForm(false)} />
                </motion.div>
              )}
            </AnimatePresence>

            {activites.length === 0 ? (
              <p className="text-sm text-[var(--text-faint)] text-center py-6">
                Aucune activité enregistrée.
              </p>
            ) : (
              <div className="space-y-2">
                {activites.map((a) => {
                  const Icon = ACTIVITE_ICONS[a.type];
                  return (
                    <div key={a.id} className="flex gap-3 group">
                      <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5', ACTIVITE_COLORS[a.type])}>
                        <Icon size={13} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[var(--text)]">
                            {TYPE_ACTIVITE_LABELS[a.type]}
                          </span>
                          {a.montant && (
                            <span className="text-xs text-emerald-500 font-medium">
                              {a.montant.toLocaleString('fr-FR')} F
                            </span>
                          )}
                          <span className="text-[10px] text-[var(--text-faint)] ml-auto">
                            {formatDate(a.date)}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 break-words">{a.description}</p>
                      </div>
                      {canManage && (
                        <button
                          onClick={() => {
                            if (confirm('Supprimer cette activité ?')) deleteActivite.mutate(a.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-[var(--danger)] text-[var(--text-faint)] transition-all shrink-0"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function FournisseursPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const canManage = user?.role !== 'USER';

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useState<ReturnType<typeof setTimeout> | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'list' | 'card'>('list');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Fournisseur | null>(null);
  const [selected, setSelected] = useState<Fournisseur | null>(null);
  const [deleting, setDeleting] = useState<Fournisseur | null>(null);

  function handleSearch(v: string) {
    setSearch(v);
    if (debounceRef[0]) clearTimeout(debounceRef[0]);
    debounceRef[1](setTimeout(() => { setDebouncedSearch(v); setPage(1); }, 400));
  }

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: '20',
    ...(debouncedSearch && { search: debouncedSearch }),
  });

  const { data, isLoading } = useQuery<{ data: Fournisseur[]; meta: { total: number; page: number; totalPages: number } }>({
    queryKey: ['fournisseurs', page, debouncedSearch],
    queryFn: () => api.get(`/fournisseurs?${queryParams}`).then((r) => r.data?.data ?? r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/fournisseurs/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fournisseurs'] }); setDeleting(null); toast.success('Fournisseur supprimé'); },
    onError: (err) => toast.error('Erreur', getErrorMessage(err)),
  });

  const fournisseurs = data?.data ?? [];
  const meta = data?.meta;

  const stats = useMemo(() => {
    return {
      total: meta?.total ?? 0,
      actifs: fournisseurs.filter(f => f.actif).length,
      inactifs: fournisseurs.filter(f => !f.actif).length,
    };
  }, [fournisseurs, meta]);

  return (
    <>
      <Header
        title="Fournisseurs"
        subtitle={meta ? `${meta.total} fournisseur${meta.total > 1 ? 's' : ''}` : 'Gestion des fournisseurs'}
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Fournisseurs' }]}
      />

      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Stats ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <FStatCard label="Total fournisseurs" value={stats.total} icon={Truck} gradient="from-blue-500 to-cyan-600" textColor="text-blue-600 dark:text-blue-400" />
          <FStatCard label="Actifs" value={stats.actifs} icon={CheckCircle2} gradient="from-emerald-500 to-teal-600" textColor="text-emerald-600 dark:text-emerald-400" />
          <FStatCard label="Inactifs" value={stats.inactifs} icon={XCircle} gradient="from-red-500 to-rose-600" textColor="text-red-600 dark:text-red-400" />
        </motion.div>

        {/* ── Main card ───────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                    <Truck size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Fournisseurs</h3>
                    <p className="text-xs text-[var(--text-muted)]">{meta?.total ?? 0} enregistrements</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    <button onClick={() => setView('list')} className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}><List size={14} /></button>
                    <button onClick={() => setView('card')} className={cn('p-1.5 rounded-md transition-all', view === 'card' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}><LayoutGrid size={14} /></button>
                  </div>
                  <SearchInput value={search} onChange={handleSearch} placeholder="Nom, responsable, ville..." className="w-56" />
                  {canManage && (
                    <Button size="sm" onClick={() => { setEditing(null); setModalOpen(true); }}>
                      <Plus size={14} /> Nouveau
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardBody className="p-0">
              {isLoading ? (
                <div className="py-20"><PageSpinner /></div>
              ) : fournisseurs.length === 0 ? (
                <div className="py-20 text-center text-[var(--text-muted)]">
                  <Truck size={36} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Aucun fournisseur trouvé</p>
                </div>
              ) : view === 'list' ? (
                <div className="divide-y divide-[var(--border)]">
                  {fournisseurs.map((f, i) => (
                    <motion.div
                      key={f.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      className={cn('flex items-center gap-4 px-6 py-4 hover:bg-[var(--card-hover)] transition-colors cursor-pointer group', !f.actif && 'opacity-50')}
                      onClick={() => setSelected(f)}
                    >
                      <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', TYPE_COLORS[f.type])}>
                        <Truck size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm text-[var(--text)] truncate group-hover:text-[var(--primary)] transition-colors">{f.nom}</p>
                          <Badge variant={f.actif ? 'success' : 'danger'} dot className="text-[10px]">{f.actif ? 'Actif' : 'Inactif'}</Badge>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--card-hover)] text-[var(--text-muted)] font-semibold">{TYPE_FOURNISSEUR_LABELS[f.type]}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-[var(--text-muted)]">
                          {f.responsable && <span className="flex items-center gap-1"><Building2 size={11} className="text-[var(--text-faint)]" />{f.responsable}</span>}
                          {f.ville && <span className="flex items-center gap-1"><MapPin size={11} className="text-[var(--text-faint)]" />{f.ville}</span>}
                          {f.telephone && <span className="flex items-center gap-1 hidden md:flex"><Phone size={11} className="text-[var(--text-faint)]" />{f.telephone}</span>}
                          {f._count && f._count.activites > 0 && (
                            <span className="flex items-center gap-1 text-[var(--primary)]"><History size={11} />{f._count.activites} activité{f._count.activites > 1 ? 's' : ''}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {canManage && (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); setEditing(f); setModalOpen(true); }} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-blue-50 dark:hover:bg-blue-950/20 hover:text-blue-500 transition-all opacity-0 group-hover:opacity-100" title="Modifier"><Pencil size={14} /></button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleting(f); }} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-400 transition-all opacity-0 group-hover:opacity-100" title="Supprimer"><Trash2 size={14} /></button>
                          </>
                        )}
                        <ChevronRight size={16} className="text-[var(--text-faint)] shrink-0" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
                  {fournisseurs.map((f, i) => (
                    <motion.div
                      key={f.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className={cn('rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 cursor-pointer group', !f.actif && 'opacity-50')}
                      onClick={() => setSelected(f)}
                    >
                      <div className={cn('h-1.5 bg-gradient-to-r', TYPE_COLORS[f.type])} />
                      <div className="p-5">
                        <div className="flex items-start gap-3 mb-3">
                          <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-md shrink-0', TYPE_COLORS[f.type])}>
                            <Truck size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-[var(--text)] truncate group-hover:text-[var(--primary)] transition-colors">{f.nom}</p>
                            <p className="text-xs text-[var(--text-muted)]">{TYPE_FOURNISSEUR_LABELS[f.type]}</p>
                          </div>
                          <Badge variant={f.actif ? 'success' : 'danger'} dot className="text-[10px]">{f.actif ? 'Actif' : 'Inactif'}</Badge>
                        </div>
                        <div className="space-y-1.5 text-xs text-[var(--text-muted)]">
                          {f.responsable && <p className="flex items-center gap-1.5"><Building2 size={11} className="text-[var(--text-faint)]" />{f.responsable}</p>}
                          {f.ville && <p className="flex items-center gap-1.5"><MapPin size={11} className="text-[var(--text-faint)]" />{f.ville}, {f.pays}</p>}
                          {f.telephone && <p className="flex items-center gap-1.5"><Phone size={11} className="text-[var(--text-faint)]" />{f.telephone}</p>}
                          {f.email && <p className="flex items-center gap-1.5"><Mail size={11} className="text-[var(--text-faint)]" />{f.email}</p>}
                        </div>
                        {f._count && f._count.activites > 0 && (
                          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-[var(--border)] text-xs text-[var(--primary)] font-semibold">
                            <History size={12} />{f._count.activites} activité{f._count.activites > 1 ? 's' : ''}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {meta.page}/{meta.totalPages} — {meta.total} fournisseurs</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage((p) => p - 1)} disabled={meta.page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(meta.totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (meta.totalPages <= 7) pn = i + 1; else if (meta.page <= 4) pn = i + 1; else if (meta.page >= meta.totalPages - 3) pn = meta.totalPages - 6 + i; else pn = meta.page - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === meta.page ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage((p) => p + 1)} disabled={meta.page >= meta.totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {modalOpen && (
          <FournisseurModal f={editing} onClose={() => { setModalOpen(false); setEditing(null); }} />
        )}
        {selected && (
          <FournisseurDrawer f={selected} canManage={canManage} onClose={() => setSelected(null)} onEdit={() => { setEditing(selected); setModalOpen(true); setSelected(null); }} />
        )}
      </AnimatePresence>

      {/* Delete confirmation */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Supprimer le fournisseur" size="sm">
        <div className="p-4 mb-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">Cette action est irréversible.</p>
          <p className="text-xs text-red-600 dark:text-red-500 mt-1">Le fournisseur <strong>{deleting?.nom}</strong> et tout son historique seront supprimés.</p>
        </div>
        <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={() => setDeleting(null)}>Annuler</Button>
          <Button variant="secondary" onClick={() => deleting && deleteMutation.mutate(deleting.id)} loading={deleteMutation.isPending} className="!text-red-600 dark:!text-red-400 !border-red-200 dark:!border-red-800/40 hover:!bg-red-50 dark:hover:!bg-red-950/20">
            <Trash2 size={14} /> Supprimer
          </Button>
        </div>
      </Modal>
    </>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────

function FStatCard({ label, value, icon: Icon, gradient, textColor }: { label: string; value: number; icon: React.ElementType; gradient: string; textColor: string }) {
  return (
    <Card><CardBody className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', gradient)}><Icon size={18} /></div>
        <div><p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p><p className={cn('text-lg font-black', textColor)}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}
