'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import {
  Plus, Users, GraduationCap, Briefcase, Globe,
  Search, ChevronRight, ExternalLink, CheckCircle,
  AlertCircle, BookOpen, Phone, Mail, Calendar, Hash,
  LayoutGrid, List, ChevronLeft, Stethoscope, TrendingUp,
  UserPlus, Clock,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

type TabType = 'ETUDIANT' | 'PERSONNEL' | 'EXTERNE';
type ViewMode = 'list' | 'card';

interface DossierRow {
  id: number;
  ncs: string | null;
  prenomEtudiant?: string | null;
  nomEtudiant?: string | null;
  genreEtudiant?: string | null;
  patient: { id: number; nom: string; prenom: string; type: string; nin: string } | null;
  _count: { consultations: number };
  createdAt: string;
}

interface PatientRow {
  id: number;
  nom: string;
  prenom: string;
  type: 'PERSONNEL' | 'EXTERNE';
  nin: string;
  email?: string;
  telephone?: string;
  dateNaissance: string;
}

interface EcampusEtudiant {
  ncs: string;
  prenom: string;
  nom: string;
  genre?: string;
  sexe?: string;
  dateDeNaissance?: string;
  dateNaissance?: string;
  email?: string;
  telephone?: string;
  adresse?: string;
  filiere?: string;
  niveau?: string;
  matricule?: string;
  apte?: boolean;
  solde?: number;
  is_actif?: boolean;
}

interface NcsResult {
  etudiant: EcampusEtudiant;
  dossier: { id: number } | null;
}

// ─── Form schema (personnel / externe) ───────────────────────────────────────

const patientSchema = z.object({
  nom: z.string().min(1, 'Nom requis'),
  prenom: z.string().min(1, 'Prénom requis'),
  type: z.enum(['PERSONNEL', 'EXTERNE']),
  sexe: z.enum(['MASCULIN', 'FEMININ']),
  nin: z.string().min(1, 'NIN requis'),
  dateNaissance: z.string().min(1, 'Date de naissance requise'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  telephone: z.string().optional(),
  adresse: z.string().optional(),
  profession: z.string().optional(),
  fonction: z.string().optional(),
  departement: z.string().optional(),
});
type PatientForm = z.infer<typeof patientSchema>;

// ─── Constants ────────────────────────────────────────────────────────────────

const PER_PAGE = 12;

const gradients = [
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-indigo-500 to-blue-600',
];

const tabConfig: Record<TabType, { label: string; icon: React.ElementType; color: string; badge: string; gradient: string }> = {
  ETUDIANT:  { label: 'Étudiants',  icon: GraduationCap, color: 'violet', badge: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300', gradient: 'from-violet-500 to-purple-600' },
  PERSONNEL: { label: 'Personnel',  icon: Briefcase,     color: 'emerald', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300', gradient: 'from-emerald-500 to-teal-600' },
  EXTERNE:   { label: 'Externes',   icon: Globe,         color: 'amber', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', gradient: 'from-amber-500 to-orange-600' },
};

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PatientsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const canEdit = user?.role !== 'USER';

  const [tab, setTab] = useState<TabType>('ETUDIANT');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ViewMode>('list');
  useEffect(() => { if (window.innerWidth < 1024) setView('card'); }, []);
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<1 | 2>(1);
  const [modalType, setModalType] = useState<TabType>('ETUDIANT');

  // NCS lookup state
  const [ncsInput, setNcsInput] = useState('');
  const [ncsResult, setNcsResult] = useState<NcsResult | null>(null);
  const [ncsLoading, setNcsLoading] = useState(false);
  const [ncsError, setNcsError] = useState('');
  const [formError, setFormError] = useState('');

  // ─── Queries ────────────────────────────────────────────────────────────────

  const { data: dossiersData, isLoading: dossiersLoading } = useQuery({
    queryKey: ['patients-dossiers', search],
    queryFn: async () => {
      const res = await api.get(`/dossiers?limit=500${search ? `&search=${encodeURIComponent(search)}` : ''}`);
      const body = res.data?.data ?? res.data;
      const arr: DossierRow[] = Array.isArray(body) ? body : body?.data ?? [];
      return arr.filter((d) => d.ncs != null);
    },
    enabled: tab === 'ETUDIANT',
  });

  const { data: patientsData, isLoading: patientsLoading } = useQuery({
    queryKey: ['patients-local', tab, search],
    queryFn: async () => {
      const res = await api.get(`/patients?type=${tab}&limit=500${search ? `&search=${encodeURIComponent(search)}` : ''}`);
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as PatientRow[];
    },
    enabled: tab !== 'ETUDIANT',
  });

  // ─── Derived ────────────────────────────────────────────────────────────────

  const allRows = tab === 'ETUDIANT' ? (dossiersData ?? []) : (patientsData ?? []);
  const totalCount = allRows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PER_PAGE));
  const safeP = Math.min(page, totalPages);
  const paginatedRows = allRows.slice((safeP - 1) * PER_PAGE, safeP * PER_PAGE);

  // Stats
  const stats = useMemo(() => {
    if (tab !== 'ETUDIANT') return null;
    const rows = dossiersData ?? [];
    const totalConsults = rows.reduce((s, d) => s + (d._count?.consultations ?? 0), 0);
    const recentCount = rows.filter((d) => {
      const diff = Date.now() - new Date(d.createdAt).getTime();
      return diff < 30 * 24 * 60 * 60 * 1000;
    }).length;
    return { total: rows.length, totalConsults, recentCount };
  }, [dossiersData, tab]);

  // ─── Mutations ──────────────────────────────────────────────────────────────

  function goToNouveauDossier(ncs: string) {
    setModalOpen(false);
    resetModal();
    router.push(`/dossiers/nouveau?ncs=${encodeURIComponent(ncs)}`);
  }

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<PatientForm>({
    resolver: zodResolver(patientSchema),
  });

  const createPatientMutation = useMutation({
    mutationFn: async (data: PatientForm) => {
      const pRes = await api.post('/patients', data);
      return (pRes.data?.data ?? pRes.data) as { id: number };
    },
    onSuccess: (patient) => {
      setModalOpen(false);
      resetModal();
      router.push(`/dossiers/nouveau?patientId=${patient.id}`);
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  // ─── NCS lookup ─────────────────────────────────────────────────────────────

  async function lookupNcs() {
    if (!ncsInput.trim()) return;
    setNcsLoading(true);
    setNcsError('');
    setNcsResult(null);
    try {
      const res = await api.get(`/dossiers/ncs/${encodeURIComponent(ncsInput.trim())}`);
      const raw = res.data?.data ?? res.data;
      const dossierData: { id: number } | null = raw?.dossier ?? null;
      const findStudent = (obj: any, depth = 0): any => {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 3) return null;
        if (obj.prenom || obj.nom) return obj;
        for (const key of Object.keys(obj)) {
          const found = findStudent(obj[key], depth + 1);
          if (found) return found;
        }
        return null;
      };
      const info = findStudent(raw) ?? {};
      const ncs = info.ncs ?? raw?.etudiant?.ncs ?? raw?.ncs ?? ncsInput.trim();
      const etudiantData: EcampusEtudiant = {
        ncs,
        prenom: info.prenom ?? '—',
        nom: info.nom ?? '—',
        genre: info.genre ?? info.sexe,
        dateDeNaissance: info.dateDeNaissance ?? info.dateNaissance,
        email: info.email,
        telephone: info.telephone,
        adresse: info.adresse,
        filiere: info.filiere ?? info.specialite,
        niveau: info.niveau ?? info.annee,
        apte: info.apte,
        solde: raw?.etudiant?.solde ?? raw?.solde ?? info.solde,
        is_actif: raw?.etudiant?.is_actif ?? raw?.is_actif,
      };
      setNcsResult({ etudiant: etudiantData, dossier: dossierData });
    } catch (err) {
      setNcsError(getErrorMessage(err));
    } finally {
      setNcsLoading(false);
    }
  }

  function resetModal() {
    setModalStep(1);
    setNcsInput('');
    setNcsResult(null);
    setNcsError('');
    setFormError('');
    reset();
  }

  function openModal() {
    resetModal();
    setModalOpen(true);
  }

  const isLoading = tab === 'ETUDIANT' ? dossiersLoading : patientsLoading;

  return (
    <>
      <Header
        title="Patients"
        subtitle="Gestion des patients et dossiers médicaux"
        breadcrumbs={[{ label: 'Patients' }]}
      />
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">

        {/* ── Stats row ────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total patients" value={totalCount} color="blue" />
          {stats && (
            <>
              <StatCard icon={Stethoscope} label="Consultations totales" value={stats.totalConsults} color="emerald" />
              <StatCard icon={UserPlus} label="Nouveaux (30j)" value={stats.recentCount} color="violet" />
              <StatCard icon={TrendingUp} label="Moy. consultations" value={stats.total ? (stats.totalConsults / stats.total).toFixed(1) : '0'} color="amber" />
            </>
          )}
          {!stats && (
            <>
              <StatCard icon={Stethoscope} label="Type actif" value={tabConfig[tab].label} color="emerald" />
              <StatCard icon={Clock} label="Vue" value={view === 'list' ? 'Liste' : 'Cartes'} color="violet" />
              <StatCard icon={TrendingUp} label="Page" value={`${safeP}/${totalPages}`} color="amber" />
            </>
          )}
        </motion.div>

        {/* ── Main card ────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                {/* Tabs */}
                <div className="flex items-center gap-1 bg-[var(--card-hover)] rounded-xl p-1">
                  {(Object.entries(tabConfig) as [TabType, typeof tabConfig[TabType]][]).map(([key, cfg]) => {
                    const Icon = cfg.icon;
                    const active = tab === key;
                    return (
                      <button
                        key={key}
                        onClick={() => { setTab(key); setSearch(''); setPage(1); }}
                        className={cn(
                          'flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all duration-200',
                          active
                            ? 'bg-[var(--card)] text-[var(--text)] shadow-sm'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                        )}
                      >
                        <Icon size={13} />
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Count badge */}
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">
                    {totalCount} résultat{totalCount !== 1 ? 's' : ''}
                  </span>

                  {/* View toggle */}
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    <button
                      onClick={() => setView('list')}
                      className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}
                      title="Vue liste"
                    >
                      <List size={14} />
                    </button>
                    <button
                      onClick={() => setView('card')}
                      className={cn('p-1.5 rounded-md transition-all', view === 'card' ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}
                      title="Vue cartes"
                    >
                      <LayoutGrid size={14} />
                    </button>
                  </div>

                  <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={tab === 'ETUDIANT' ? 'NCS, prénom ou nom…' : 'Prénom, nom ou NIN…'} className="w-64" />
                  {canEdit && (
                    <Button onClick={openModal} size="sm">
                      <Plus size={15} /> Nouveau patient
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardBody className="p-0">
              {isLoading ? (
                <PageSpinner />
              ) : totalCount === 0 ? (
                <div className="text-center py-20 text-[var(--text-muted)]">
                  <Users size={36} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Aucun patient trouvé</p>
                  {search && <p className="text-xs mt-1.5 text-[var(--text-faint)]">Essayez un autre terme de recherche</p>}
                </div>
              ) : view === 'list' ? (
                /* ─── List view ─────────────────────── */
                tab === 'ETUDIANT' ? (
                  <EtudiantTable rows={paginatedRows as DossierRow[]} startIdx={(safeP - 1) * PER_PAGE} />
                ) : (
                  <PatientTable rows={paginatedRows as PatientRow[]} type={tab} startIdx={(safeP - 1) * PER_PAGE} />
                )
              ) : (
                /* ─── Card view ─────────────────────── */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
                  {tab === 'ETUDIANT'
                    ? (paginatedRows as DossierRow[]).map((d, idx) => (
                        <EtudiantCard key={d.id} row={d} idx={(safeP - 1) * PER_PAGE + idx} />
                      ))
                    : (paginatedRows as PatientRow[]).map((p, idx) => (
                        <PatientCardView key={p.id} row={p} type={tab} idx={(safeP - 1) * PER_PAGE + idx} />
                      ))
                  }
                </div>
              )}

              {/* ─── Pagination ──────────────────────── */}
              {totalCount > PER_PAGE && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">
                    Affichage {(safeP - 1) * PER_PAGE + 1}–{Math.min(safeP * PER_PAGE, totalCount)} sur {totalCount}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(Math.max(1, safeP - 1))}
                      disabled={safeP <= 1}
                      className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (totalPages <= 7) pn = i + 1;
                      else if (safeP <= 4) pn = i + 1;
                      else if (safeP >= totalPages - 3) pn = totalPages - 6 + i;
                      else pn = safeP - 3 + i;
                      return (
                        <button
                          key={pn}
                          onClick={() => setPage(pn)}
                          className={cn(
                            'w-8 h-8 rounded-lg text-xs font-semibold transition-all',
                            pn === safeP
                              ? 'bg-[var(--primary)] text-white shadow-sm'
                              : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]',
                          )}
                        >
                          {pn}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setPage(Math.min(totalPages, safeP + 1))}
                      disabled={safeP >= totalPages}
                      className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* ─── New patient modal ─────────────────────────────────────────── */}
      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); resetModal(); }}
        title={modalStep === 1 ? 'Nouveau patient' : `Nouveau patient — ${tabConfig[modalType].label}`}
        size="lg"
      >
        <AnimatePresence mode="wait">
          {modalStep === 1 ? (
            <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
              <p className="text-sm text-[var(--text-muted)] mb-5">Sélectionnez le type de patient pour continuer.</p>
              <div className="grid grid-cols-3 gap-3">
                <TypeCard icon={GraduationCap} label="Étudiant" description="NCS eCampus" color="violet" onClick={() => { setModalType('ETUDIANT'); setModalStep(2); }} />
                <TypeCard icon={Briefcase} label="Personnel" description="Staff CROUSZ" color="emerald" onClick={() => { setModalType('PERSONNEL'); setModalStep(2); reset({ type: 'PERSONNEL' }); }} />
                <TypeCard icon={Globe} label="Externe" description="Patient externe" color="amber" onClick={() => { setModalType('EXTERNE'); setModalStep(2); reset({ type: 'EXTERNE' }); }} />
              </div>
            </motion.div>
          ) : modalType === 'ETUDIANT' ? (
            <motion.div key="step2-etudiant" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>
              <button onClick={() => { setModalStep(1); setNcsResult(null); setNcsError(''); setNcsInput(''); }} className="text-xs text-[var(--text-muted)] hover:text-[var(--primary)] mb-4 flex items-center gap-1 transition-colors">
                ← Changer le type
              </button>
              <div className="flex gap-2 mb-4">
                <div className="flex-1">
                  <Input label="Numéro de Carte Sociale (NCS)" placeholder="ex. 2024-0001" value={ncsInput} onChange={(e) => { setNcsInput(e.target.value); setNcsResult(null); setNcsError(''); }} onKeyDown={(e) => e.key === 'Enter' && lookupNcs()} />
                </div>
                <div className="pt-6">
                  <Button onClick={lookupNcs} loading={ncsLoading} variant="secondary" size="sm"><Search size={15} /> Rechercher</Button>
                </div>
              </div>
              {ncsError && (
                <div className="flex items-start gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)] mb-4">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" /><span>{ncsError}</span>
                </div>
              )}
              {ncsResult && (
                <AnimatePresence>
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                    {ncsResult.dossier ? (
                      <div className="p-4 bg-[var(--warning-bg,#fefce8)] border border-amber-200 dark:border-amber-800/40 rounded-xl">
                        <div className="flex items-center gap-2 mb-3"><AlertCircle size={16} className="text-amber-600" /><span className="text-sm font-semibold text-amber-700 dark:text-amber-400">Ce patient a déjà un dossier médical</span></div>
                        <EcampusCard info={ncsResult.etudiant} />
                        <div className="mt-3 flex justify-end"><Button size="sm" onClick={() => { setModalOpen(false); router.push(`/dossiers/${ncsResult.dossier!.id}`); }}><ExternalLink size={14} /> Voir le dossier</Button></div>
                      </div>
                    ) : (
                      <div className="p-4 bg-[var(--success-bg,#f0fdf4)] border border-emerald-200 dark:border-emerald-800/40 rounded-xl">
                        <div className="flex items-center gap-2 mb-3"><CheckCircle size={16} className="text-emerald-600" /><span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Étudiant trouvé — aucun dossier existant</span></div>
                        <EcampusCard info={ncsResult.etudiant} />
                        <div className="mt-4 flex justify-end gap-2">
                          <Button variant="secondary" size="sm" onClick={() => { setModalOpen(false); resetModal(); }}>Annuler</Button>
                          <Button size="sm" onClick={() => goToNouveauDossier(ncsInput.trim())}><Plus size={14} /> Créer le dossier</Button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              )}
              {!ncsResult && !ncsError && <p className="text-xs text-[var(--text-faint)] text-center py-4">Entrez le NCS de l'étudiant et cliquez sur Rechercher</p>}
            </motion.div>
          ) : (
            <motion.div key="step2-local" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>
              <button onClick={() => { setModalStep(1); setFormError(''); reset(); }} className="text-xs text-[var(--text-muted)] hover:text-[var(--primary)] mb-4 flex items-center gap-1 transition-colors">← Changer le type</button>
              {formError && <div className="mb-4 flex gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><AlertCircle size={16} className="shrink-0 mt-0.5" />{formError}</div>}
              <form onSubmit={handleSubmit((d) => createPatientMutation.mutate(d))} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Prénom *" error={errors.prenom?.message} {...register('prenom')} />
                  <Input label="Nom *" error={errors.nom?.message} {...register('nom')} />
                </div>
                <Input label="NIN *" placeholder="AB-1234567" error={errors.nin?.message} hint="Numéro d'Identification National" {...register('nin')} />
                <div className="grid grid-cols-2 gap-3">
                  <Select label="Type *" error={errors.type?.message} options={[{ value: 'PERSONNEL', label: 'Personnel' }, { value: 'EXTERNE', label: 'Externe' }]} {...register('type')} />
                  <Select label="Sexe *" error={errors.sexe?.message} options={[{ value: 'MASCULIN', label: 'Masculin' }, { value: 'FEMININ', label: 'Féminin' }]} placeholder="— Sélectionner —" {...register('sexe')} />
                </div>
                <Input label="Date de naissance *" type="date" error={errors.dateNaissance?.message} {...register('dateNaissance')} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
                  <Input label="Téléphone" {...register('telephone')} />
                </div>
                <Input label="Adresse" {...register('adresse')} />
                {modalType === 'PERSONNEL' ? (
                  <div className="grid grid-cols-2 gap-3"><Input label="Fonction" {...register('fonction')} /><Input label="Département" {...register('departement')} /></div>
                ) : (
                  <Input label="Profession" {...register('profession')} />
                )}
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                  <Button type="button" variant="secondary" onClick={() => { setModalOpen(false); resetModal(); }}>Annuler</Button>
                  <Button type="submit" loading={isSubmitting || createPatientMutation.isPending}>Créer le patient</Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string | number; color: string }) {
  const colors: Record<string, { bg: string; text: string; gradient: string }> = {
    blue:    { bg: 'bg-blue-50 dark:bg-blue-950/30', text: 'text-blue-600 dark:text-blue-400', gradient: 'from-blue-500 to-cyan-600' },
    emerald: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-600 dark:text-emerald-400', gradient: 'from-emerald-500 to-teal-600' },
    violet:  { bg: 'bg-violet-50 dark:bg-violet-950/30', text: 'text-violet-600 dark:text-violet-400', gradient: 'from-violet-500 to-purple-600' },
    amber:   { bg: 'bg-amber-50 dark:bg-amber-950/30', text: 'text-amber-600 dark:text-amber-400', gradient: 'from-amber-500 to-orange-600' },
  };
  const c = colors[color] ?? colors.blue;
  return (
    <Card>
      <CardBody className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', c.gradient)}>
            <Icon size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium truncate">{label}</p>
            <p className={cn('text-lg font-black', c.text)}>{value}</p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

// ─── Étudiant list view (table) ─────────────────────────────────────────────

function EtudiantTable({ rows, startIdx }: { rows: DossierRow[]; startIdx: number }) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Étudiant</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">NCS</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Genre</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Consultations</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Créé le</th>
            <th className="px-6 py-3.5" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((d, idx) => {
            const gIdx = startIdx + idx;
            const hasName = d.prenomEtudiant || d.nomEtudiant;
            const initials = hasName ? `${(d.prenomEtudiant || '?')[0]}${(d.nomEtudiant || '?')[0]}`.toUpperCase() : null;
            const genre = d.genreEtudiant === 'M' || d.genreEtudiant === 'MASCULIN' ? 'M' : d.genreEtudiant === 'F' || d.genreEtudiant === 'FEMININ' ? 'F' : d.genreEtudiant ?? '—';
            return (
              <motion.tr key={d.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }} onClick={() => router.push(`/dossiers/${d.id}`)} className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${gradients[gIdx % gradients.length]} flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm`}>
                      {initials ?? <GraduationCap size={14} />}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">{hasName ? `${d.prenomEtudiant} ${d.nomEtudiant}` : 'Étudiant'}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400 px-1.5 py-0.5 rounded-full"><GraduationCap size={9} /> Étudiant</span>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 font-mono text-xs text-[var(--text-muted)]">{d.ncs}</td>
                <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{genre}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className={cn('w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold', d._count.consultations > 0 ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-[var(--card-hover)] text-[var(--text-faint)]')}>
                      {d._count.consultations}
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">consultation{d._count.consultations !== 1 ? 's' : ''}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{formatDate(d.createdAt)}</td>
                <td className="px-6 py-4 text-right"><ChevronRight size={16} className="text-[var(--text-faint)] group-hover:text-[var(--primary)] transition-colors ml-auto" /></td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Étudiant card view ─────────────────────────────────────────────────────

function EtudiantCard({ row: d, idx }: { row: DossierRow; idx: number }) {
  const router = useRouter();
  const hasName = d.prenomEtudiant || d.nomEtudiant;
  const initials = hasName ? `${(d.prenomEtudiant || '?')[0]}${(d.nomEtudiant || '?')[0]}`.toUpperCase() : '?';
  const genre = d.genreEtudiant === 'M' || d.genreEtudiant === 'MASCULIN' ? 'Masculin' : d.genreEtudiant === 'F' || d.genreEtudiant === 'FEMININ' ? 'Féminin' : d.genreEtudiant ?? '—';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (idx % PER_PAGE) * 0.03 }}
      onClick={() => router.push(`/dossiers/${d.id}`)}
      className="group cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/30 hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 overflow-hidden"
    >
      {/* Top gradient accent */}
      <div className={`h-1 bg-gradient-to-r ${gradients[idx % gradients.length]}`} />
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[idx % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[var(--text)] truncate">{hasName ? `${d.prenomEtudiant} ${d.nomEtudiant}` : 'Étudiant'}</p>
            <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">{d.ncs}</p>
          </div>
          <ChevronRight size={16} className="text-[var(--text-faint)] group-hover:text-[var(--primary)] transition-colors shrink-0 mt-1" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Users size={12} className="text-[var(--text-faint)]" /> {genre}
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Stethoscope size={12} className="text-[var(--text-faint)]" /> {d._count.consultations} consult.
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] col-span-2">
            <Calendar size={12} className="text-[var(--text-faint)]" /> {formatDate(d.createdAt)}
          </div>
        </div>
      </div>
      <div className="px-5 py-2.5 bg-[var(--card-hover)]/50 border-t border-[var(--border)]">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400 px-2 py-0.5 rounded-full">
          <GraduationCap size={9} /> Étudiant
        </span>
      </div>
    </motion.div>
  );
}

// ─── Personnel / Externe list view (table) ──────────────────────────────────

function PatientTable({ rows, type, startIdx }: { rows: PatientRow[]; type: 'PERSONNEL' | 'EXTERNE'; startIdx: number }) {
  const router = useRouter();
  const cfg = tabConfig[type];
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Patient</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">NIN</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Né(e) le</th>
            <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Contact</th>
            <th className="px-6 py-3.5" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((p, idx) => {
            const gIdx = startIdx + idx;
            const Icon = cfg.icon;
            return (
              <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }} onClick={() => router.push(`/patients/${p.id}`)} className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${gradients[gIdx % gradients.length]} flex items-center justify-center text-white font-semibold text-xs shrink-0 shadow-sm`}>
                      {p.prenom[0]}{p.nom[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">{p.prenom} {p.nom}</p>
                      {p.email && <p className="text-xs text-[var(--text-muted)]">{p.email}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 font-mono text-xs text-[var(--text-muted)]">{p.nin}</td>
                <td className="px-6 py-4"><span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.badge}`}><Icon size={11} /> {cfg.label.replace(/s$/, '')}</span></td>
                <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{formatDate(p.dateNaissance)}</td>
                <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{p.telephone ?? p.email ?? '—'}</td>
                <td className="px-6 py-4 text-right"><ChevronRight size={16} className="text-[var(--text-faint)] group-hover:text-[var(--primary)] transition-colors ml-auto" /></td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Personnel / Externe card view ──────────────────────────────────────────

function PatientCardView({ row: p, type, idx }: { row: PatientRow; type: 'PERSONNEL' | 'EXTERNE'; idx: number }) {
  const router = useRouter();
  const cfg = tabConfig[type];
  const Icon = cfg.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (idx % PER_PAGE) * 0.03 }}
      onClick={() => router.push(`/patients/${p.id}`)}
      className="group cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/30 hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 overflow-hidden"
    >
      <div className={`h-1 bg-gradient-to-r ${gradients[idx % gradients.length]}`} />
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[idx % gradients.length]} flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0`}>
            {p.prenom[0]}{p.nom[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[var(--text)] truncate">{p.prenom} {p.nom}</p>
            <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">{p.nin}</p>
          </div>
          <ChevronRight size={16} className="text-[var(--text-faint)] group-hover:text-[var(--primary)] transition-colors shrink-0 mt-1" />
        </div>
        <div className="space-y-2">
          {p.email && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><Mail size={12} className="text-[var(--text-faint)]" /> {p.email}</div>}
          {p.telephone && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><Phone size={12} className="text-[var(--text-faint)]" /> {p.telephone}</div>}
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><Calendar size={12} className="text-[var(--text-faint)]" /> Né(e) le {formatDate(p.dateNaissance)}</div>
        </div>
      </div>
      <div className="px-5 py-2.5 bg-[var(--card-hover)]/50 border-t border-[var(--border)]">
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.badge}`}><Icon size={9} /> {cfg.label.replace(/s$/, '')}</span>
      </div>
    </motion.div>
  );
}

// ─── Type selection card ──────────────────────────────────────────────────────

function TypeCard({ icon: Icon, label, description, color, onClick }: { icon: React.ElementType; label: string; description: string; color: string; onClick: () => void }) {
  const colorMap: Record<string, string> = {
    violet: 'hover:border-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/10',
    emerald: 'hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/10',
    amber: 'hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/10',
  };
  const iconMap: Record<string, string> = {
    violet: 'bg-violet-100 text-violet-600 dark:bg-violet-900/30',
    emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30',
    amber: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30',
  };
  return (
    <button onClick={onClick} className={cn('group flex flex-col items-center gap-3 p-5 rounded-xl border-2 border-[var(--border)] transition-all duration-200 text-center', colorMap[color])}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${iconMap[color]}`}><Icon size={22} /></div>
      <div><p className="text-sm font-semibold text-[var(--text)]">{label}</p><p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p></div>
    </button>
  );
}

// ─── eCampus student info card ────────────────────────────────────────────────

function EcampusCard({ info }: { info: EcampusEtudiant | undefined }) {
  if (!info) return null;
  const sexe = info.genre || info.sexe || '';
  const dob = info.dateDeNaissance || info.dateNaissance || '';
  return (
    <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
      <div className="flex items-center gap-4 p-4 border-b border-[var(--border)]">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-md shrink-0">{(info.prenom || '?')[0]}{(info.nom || '?')[0]}</div>
        <div><p className="font-bold text-[var(--text)]">{info.prenom} {info.nom}</p>{info.ncs && <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">NCS: {info.ncs}</p>}</div>
        <div className="ml-auto"><span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"><GraduationCap size={11} /> Étudiant</span></div>
      </div>
      <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-[var(--border)]">
        {info.filiere && <InfoItem icon={BookOpen} label="Filière" value={info.filiere} />}
        {info.niveau && <InfoItem icon={Hash} label="Niveau" value={info.niveau} />}
        {dob && <InfoItem icon={Calendar} label="Naissance" value={formatDate(dob)} />}
        {sexe && <InfoItem icon={Users} label="Sexe" value={sexe === 'M' ? 'Masculin' : sexe === 'F' ? 'Féminin' : sexe} />}
        {info.telephone && <InfoItem icon={Phone} label="Téléphone" value={info.telephone} />}
        {info.email && <InfoItem icon={Mail} label="Email" value={info.email} />}
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      <Icon size={13} className="text-[var(--text-faint)] shrink-0" />
      <div><p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wide">{label}</p><p className="text-xs font-medium text-[var(--text)]">{value}</p></div>
    </div>
  );
}
