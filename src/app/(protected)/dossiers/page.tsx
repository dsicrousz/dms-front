'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { formatDate } from '@/lib/utils';
import {
  Plus, FolderOpen, Search, GraduationCap, User, Briefcase,
  Globe, ArrowLeft, Database, Wifi, ChevronRight, Stethoscope, Calendar,
} from 'lucide-react';

interface Dossier {
  id: number;
  ncs?: string;
  patient?: { nom: string; prenom: string; type: string };
  createdAt: string;
  _count?: { consultations: number };
}

type PatientType = 'ETUDIANT' | 'PERSONNEL' | 'EXTERNE';

// ── Schemas ─────────────────────────────────────────────────────────────────

const etudiantSchema = z.object({ ncs: z.string().min(1, 'NCS requis') });

const localPatientSchema = z.object({
  nom: z.string().min(1, 'Nom requis'),
  prenom: z.string().min(1, 'Prénom requis'),
  nin: z.string().min(1, 'NIN requis'),
  sexe: z.enum(['MASCULIN', 'FEMININ']),
  dateNaissance: z.string().min(1, 'Date de naissance requise'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  telephone: z.string().optional(),
  // PERSONNEL
  fonction: z.string().optional(),
  departement: z.string().optional(),
  // EXTERNE
  profession: z.string().optional(),
  lieuTravail: z.string().optional(),
});

type EtudiantForm = z.infer<typeof etudiantSchema>;
type LocalPatientForm = z.infer<typeof localPatientSchema>;

// ── Type selection cards config ──────────────────────────────────────────────

const typeCards = [
  {
    type: 'ETUDIANT' as PatientType,
    icon: GraduationCap,
    label: 'Étudiant',
    description: "Les données civiles sont chargées automatiquement depuis l'API eCampus.",
    badge: 'Source : eCampus',
    badgeIcon: Wifi,
    gradient: 'from-blue-500 to-indigo-600',
    glow: 'shadow-blue-500/40',
    border: 'border-blue-500/40',
    bg: 'bg-blue-500/10',
    badgeBg: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
    hint: 'Seul le numéro NCS est requis',
  },
  {
    type: 'PERSONNEL' as PatientType,
    icon: Briefcase,
    label: 'Personnel',
    description: 'Membre du personnel (médecin, infirmier, administratif…). Données saisies localement.',
    badge: 'Source : Locale',
    badgeIcon: Database,
    gradient: 'from-emerald-500 to-teal-600',
    glow: 'shadow-emerald-500/40',
    border: 'border-emerald-500/40',
    bg: 'bg-emerald-500/10',
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
    hint: 'Formulaire complet — NIN, fonction, département',
  },
  {
    type: 'EXTERNE' as PatientType,
    icon: Globe,
    label: 'Externe',
    description: 'Patient externe (visiteur, ayant droit…). Données saisies localement.',
    badge: 'Source : Locale',
    badgeIcon: Database,
    gradient: 'from-amber-500 to-orange-600',
    glow: 'shadow-amber-500/40',
    border: 'border-amber-500/40',
    bg: 'bg-amber-500/10',
    badgeBg: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
    hint: 'Formulaire complet — NIN, profession, lieu de travail',
  },
];

// ── Page ────────────────────────────────────────────────────────────────────

export default function DossiersPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<PatientType | null>(null);
  const [error, setError] = useState('');
  const [ncsSearch, setNcsSearch] = useState('');
  const [ncsResult, setNcsResult] = useState<Dossier | null>(null);
  const [ncsLoading, setNcsLoading] = useState(false);
  const [ncsError, setNcsError] = useState('');

  const { data: dossiers, isLoading } = useQuery({
    queryKey: ['dossiers'],
    queryFn: async () => {
      const res = await api.get('/dossiers?limit=200');
      const body = res.data?.data ?? res.data;
      return (Array.isArray(body) ? body : body?.data ?? []) as Dossier[];
    },
  });

  // Étudiant form
  const etudiantForm = useForm<EtudiantForm>({ resolver: zodResolver(etudiantSchema) });
  // Local patient form (PERSONNEL / EXTERNE)
  const localForm = useForm<LocalPatientForm>({ resolver: zodResolver(localPatientSchema) });

  const createEtudiantMutation = useMutation({
    mutationFn: (data: EtudiantForm) => api.post('/dossiers/etudiant', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['dossiers'] }); closeModal(); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const createLocalMutation = useMutation({
    mutationFn: async (data: LocalPatientForm) => {
      // 1. Create patient
      const patientRes = await api.post('/patients', { ...data, type: selectedType });
      const patient = patientRes.data?.data ?? patientRes.data;
      // 2. Create dossier linked to patient
      await api.post('/dossiers/patient', { patientId: patient.id });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['dossiers'] }); closeModal(); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const closeModal = () => {
    setModalOpen(false);
    setSelectedType(null);
    setError('');
    etudiantForm.reset();
    localForm.reset();
  };

  const searchNcs = async () => {
    if (!ncsSearch.trim()) return;
    setNcsLoading(true); setNcsError(''); setNcsResult(null);
    try {
      const res = await api.get(`/dossiers/ncs/${ncsSearch.trim()}`);
      setNcsResult(res.data?.data ?? res.data);
    } catch (e) {
      setNcsError(getErrorMessage(e));
    } finally {
      setNcsLoading(false);
    }
  };

  const filtered = dossiers?.filter((d) => {
    const name = d.patient ? `${d.patient.prenom} ${d.patient.nom}` : d.ncs ?? '';
    return name.toLowerCase().includes(search.toLowerCase());
  }) ?? [];

  const getTypeInfo = (d: Dossier) => {
    if (!d.patient) return { label: 'Étudiant', icon: GraduationCap, color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' };
    if (d.patient.type === 'PERSONNEL') return { label: 'Personnel', icon: Briefcase, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
    return { label: 'Externe', icon: Globe, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
  };

  return (
    <>
      <Header title="Dossiers médicaux" subtitle="Gestion" breadcrumbs={[{ label: 'Dossiers' }]} />
      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>

          {/* NCS Quick Search */}
          <Card className="mb-6">
            <CardBody>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center shadow-sm shrink-0">
                  <GraduationCap size={16} className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">Recherche rapide par NCS</p>
                  <p className="text-xs text-[var(--text-muted)]">Étudiant — données chargées depuis eCampus</p>
                </div>
                <div className="relative flex-1 max-w-sm ml-auto">
                  <input
                    type="text"
                    placeholder="Numéro NCS étudiant..."
                    value={ncsSearch}
                    onChange={(e) => setNcsSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchNcs()}
                    className="w-full pl-3.5 pr-4 py-2.5 text-sm border border-[var(--border)] rounded-xl bg-[var(--surface)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all"
                  />
                </div>
                <Button onClick={searchNcs} loading={ncsLoading} size="sm" variant="secondary">
                  <Search size={15} /> Chercher
                </Button>
              </div>
              {ncsError && <p className="mt-3 text-sm text-[var(--danger)] flex items-center gap-1.5"><span>⚠</span>{ncsError}</p>}
              {ncsResult && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3 flex items-center justify-between p-3.5 bg-[var(--primary-bg)] border border-[var(--primary-border)] rounded-xl"
                >
                  <div className="flex items-center gap-2">
                    <FolderOpen size={16} className="text-[var(--primary)]" />
                    <p className="text-sm font-semibold text-[var(--primary)]">Dossier NCS <span className="font-mono">{ncsResult.ncs}</span></p>
                    <span className="text-xs text-[var(--text-muted)]">— créé le {formatDate(ncsResult.createdAt)}</span>
                  </div>
                  <Button size="sm" onClick={() => router.push(`/dossiers/${ncsResult!.id}`)}>
                    Ouvrir
                  </Button>
                </motion.div>
              )}
            </CardBody>
          </Card>

          {/* List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <CardTitle>Tous les dossiers</CardTitle>
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">{filtered.length}</span>
                </div>
                <div className="flex items-center gap-3">
                  <SearchInput value={search} onChange={setSearch} className="w-56" />
                  <Button size="sm" onClick={() => { setError(''); setModalOpen(true); }}>
                    <Plus size={15} /> Nouveau dossier
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? <PageSpinner /> : filtered.length === 0 ? (
                <div className="text-center py-16 text-[var(--text-muted)]">
                  <FolderOpen size={32} className="mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Aucun dossier</p>
                </div>
              ) : (
                <>
                  {/* ── Mobile card list ── */}
                  <div className="lg:hidden divide-y divide-[var(--border)]">
                    {filtered.map((d, idx) => {
                      const typeInfo = getTypeInfo(d);
                      const TypeIcon = typeInfo.icon;
                      return (
                        <motion.div
                          key={d.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          onClick={() => router.push(`/dossiers/${d.id}`)}
                          className="flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--card-hover)] active:bg-[var(--card-hover)] transition-colors cursor-pointer"
                        >
                          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${typeInfo.bg}`}>
                            <TypeIcon size={18} className={typeInfo.color} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[var(--text)] truncate">
                              {d.patient ? `${d.patient.prenom} ${d.patient.nom}` : `NCS : ${d.ncs}`}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${typeInfo.bg} ${typeInfo.color}`}>
                                <TypeIcon size={9} /> {typeInfo.label}
                              </span>
                              <span className="text-xs text-[var(--text-faint)] flex items-center gap-1">
                                <Stethoscope size={10} /> {d._count?.consultations ?? 0}
                              </span>
                              <span className="text-xs text-[var(--text-faint)] flex items-center gap-1">
                                <Calendar size={10} /> {formatDate(d.createdAt)}
                              </span>
                            </div>
                          </div>
                          <ChevronRight size={16} className="text-[var(--text-faint)] shrink-0" />
                        </motion.div>
                      );
                    })}
                  </div>
                  {/* ── Desktop table ── */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Patient</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Type</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Créé le</th>
                          <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Consultations</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {filtered.map((d, idx) => {
                          const typeInfo = getTypeInfo(d);
                          const TypeIcon = typeInfo.icon;
                          return (
                            <motion.tr
                              key={d.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: idx * 0.02 }}
                              className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
                              onClick={() => router.push(`/dossiers/${d.id}`)}
                            >
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${typeInfo.bg}`}>
                                    <TypeIcon size={16} className={typeInfo.color} />
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-[var(--text)]">
                                      {d.patient ? `${d.patient.prenom} ${d.patient.nom}` : `NCS : ${d.ncs}`}
                                    </p>
                                    <p className="text-xs text-[var(--text-muted)]">Dossier #{d.id}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${typeInfo.bg} ${typeInfo.color}`}>
                                  <TypeIcon size={11} />
                                  {typeInfo.label}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-sm text-[var(--text-muted)]">{formatDate(d.createdAt)}</td>
                              <td className="px-6 py-4">
                                <span className="text-sm font-semibold text-[var(--text)]">{d._count?.consultations ?? 0}</span>
                                <span className="text-xs text-[var(--text-muted)] ml-1">consultation{(d._count?.consultations ?? 0) > 1 ? 's' : ''}</span>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); router.push(`/dossiers/${d.id}`); }}>
                                  Ouvrir →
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

      {/* ── New Dossier Modal ─────────────────────────────────────────────── */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={selectedType ? `Nouveau dossier — ${typeCards.find(c => c.type === selectedType)?.label}` : 'Nouveau dossier'}
        size="lg"
      >
        <AnimatePresence mode="wait">
          {/* Step 1 — Type selection */}
          {!selectedType && (
            <motion.div
              key="type-select"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              <p className="text-sm text-[var(--text-muted)] mb-5">
                Sélectionnez le type de patient pour adapter le formulaire de création.
              </p>
              <div className="space-y-3">
                {typeCards.map((card) => {
                  const Icon = card.icon;
                  const BadgeIcon = card.badgeIcon;
                  return (
                    <motion.button
                      key={card.type}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { setError(''); setSelectedType(card.type); }}
                      className={`w-full text-left p-4 rounded-2xl border bg-[var(--card)] hover:bg-white/5 transition-all group ${card.border}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.gradient} flex items-center justify-center shadow-lg ${card.glow} shrink-0`}>
                          <Icon size={22} className="text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-bold text-[var(--text)]">{card.label}</p>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${card.badgeBg}`}>
                              <BadgeIcon size={9} />
                              {card.badge}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.description}</p>
                          <p className="text-[10px] text-[var(--text-muted)]/60 mt-1 italic">{card.hint}</p>
                        </div>
                        <div className="text-[var(--text-muted)]/40 group-hover:text-[var(--text-muted)] transition-colors shrink-0">→</div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Step 2a — Étudiant form */}
          {selectedType === 'ETUDIANT' && (
            <motion.div
              key="etudiant-form"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.2 }}
            >
              {/* eCampus info banner */}
              <div className="flex items-start gap-3 p-3.5 mb-5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                <Wifi size={16} className="text-blue-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-blue-300 mb-0.5">Données depuis eCampus</p>
                  <p className="text-xs text-blue-300/70">Les informations civiles de l'étudiant (nom, prénom, filière…) seront chargées automatiquement depuis la plateforme eCampus via le NCS. Aucune saisie manuelle n'est nécessaire.</p>
                </div>
              </div>
              {error && <div className="mb-4 flex gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><span>⚠</span>{error}</div>}
              <form
                onSubmit={etudiantForm.handleSubmit((d) => createEtudiantMutation.mutate(d))}
                className="space-y-4"
              >
                <Input
                  label="Numéro NCS *"
                  placeholder="Ex : 20240001"
                  error={etudiantForm.formState.errors.ncs?.message}
                  hint="Identifiant unique de l'étudiant dans le système eCampus"
                  {...etudiantForm.register('ncs')}
                />
                <div className="flex justify-between gap-2 pt-3 border-t border-[var(--border)]">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedType(null)}>
                    <ArrowLeft size={14} /> Retour
                  </Button>
                  <Button type="submit" loading={etudiantForm.formState.isSubmitting || createEtudiantMutation.isPending}>
                    <GraduationCap size={15} /> Créer le dossier étudiant
                  </Button>
                </div>
              </form>
            </motion.div>
          )}

          {/* Step 2b — Personnel / Externe form */}
          {(selectedType === 'PERSONNEL' || selectedType === 'EXTERNE') && (
            <motion.div
              key="local-form"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.2 }}
            >
              {/* Local data banner */}
              <div className={`flex items-start gap-3 p-3.5 mb-5 rounded-xl ${selectedType === 'PERSONNEL' ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-amber-500/10 border border-amber-500/20'}`}>
                <Database size={16} className={`mt-0.5 shrink-0 ${selectedType === 'PERSONNEL' ? 'text-emerald-400' : 'text-amber-400'}`} />
                <div>
                  <p className={`text-xs font-semibold mb-0.5 ${selectedType === 'PERSONNEL' ? 'text-emerald-300' : 'text-amber-300'}`}>Données enregistrées localement</p>
                  <p className={`text-xs ${selectedType === 'PERSONNEL' ? 'text-emerald-300/70' : 'text-amber-300/70'}`}>
                    {selectedType === 'PERSONNEL'
                      ? 'Un profil patient sera créé dans la base de données locale, puis un dossier médical y sera associé.'
                      : 'Un profil patient externe sera créé dans la base de données locale, puis un dossier médical y sera associé.'}
                  </p>
                </div>
              </div>
              {error && <div className="mb-4 flex gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"><span>⚠</span>{error}</div>}
              <form
                onSubmit={localForm.handleSubmit((d) => createLocalMutation.mutate(d))}
                className="space-y-4"
              >
                {/* Identity */}
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Prénom *" placeholder="Jean" error={localForm.formState.errors.prenom?.message} {...localForm.register('prenom')} />
                  <Input label="Nom *" placeholder="Dupont" error={localForm.formState.errors.nom?.message} {...localForm.register('nom')} />
                </div>
                <Input label="NIN *" placeholder="AB-1234567" hint="Numéro d'Identification National" error={localForm.formState.errors.nin?.message} {...localForm.register('nin')} />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Sexe *"
                    placeholder="— Sélectionner —"
                    error={localForm.formState.errors.sexe?.message}
                    options={[{ value: 'MASCULIN', label: 'Masculin' }, { value: 'FEMININ', label: 'Féminin' }]}
                    {...localForm.register('sexe')}
                  />
                  <Input label="Date de naissance *" type="date" error={localForm.formState.errors.dateNaissance?.message} {...localForm.register('dateNaissance')} />
                </div>

                {/* Contact */}
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Email" type="email" placeholder="jean@exemple.com" error={localForm.formState.errors.email?.message} {...localForm.register('email')} />
                  <Input label="Téléphone" placeholder="+221 77 000 00 00" {...localForm.register('telephone')} />
                </div>

                {/* Type-specific fields */}
                {selectedType === 'PERSONNEL' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Fonction" placeholder="Ex : Infirmier chef" {...localForm.register('fonction')} />
                    <Input label="Département" placeholder="Ex : Service urgences" {...localForm.register('departement')} />
                  </div>
                )}
                {selectedType === 'EXTERNE' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Profession" placeholder="Ex : Ingénieur" {...localForm.register('profession')} />
                    <Input label="Lieu de travail" placeholder="Ex : Université" {...localForm.register('lieuTravail')} />
                  </div>
                )}

                <div className="flex justify-between gap-2 pt-3 border-t border-[var(--border)]">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedType(null)}>
                    <ArrowLeft size={14} /> Retour
                  </Button>
                  <Button
                    type="submit"
                    loading={localForm.formState.isSubmitting || createLocalMutation.isPending}
                    className={selectedType === 'PERSONNEL' ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700' : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'}
                  >
                    {selectedType === 'PERSONNEL' ? <Briefcase size={15} /> : <Globe size={15} />}
                    Créer le dossier {selectedType === 'PERSONNEL' ? 'personnel' : 'externe'}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </>
  );
}
