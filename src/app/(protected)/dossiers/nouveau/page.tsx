'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState, useEffect, useCallback, forwardRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { cn } from '@/lib/utils';
import { ClinicalAdvisor } from '@/components/ui/ClinicalAdvisor';
import {
  ArrowLeft, Stethoscope, HeartPulse, Thermometer, Activity,
  Weight, Ruler, Droplets, Wind, Brain, ClipboardList,
  Save, AlertCircle, CheckCircle2, Frown, Meh, Smile,
  Gauge, Eye, FolderHeart, GraduationCap, Briefcase, Globe,
  Lightbulb,
} from 'lucide-react';

// ─── Schema ───────────────────────────────────────────────────────────────────

const schema = z.object({
  groupeSanguin: z.string().optional(),
  observations: z.string().optional(),
  plaintes: z.string().min(1, 'Le motif de consultation est requis'),
  examens: z.string().optional(),
  diagnostic: z.string().optional(),
  temperature: z.string().optional(),
  pressionArterielle: z.string().optional(),
  poids: z.string().optional(),
  taille: z.string().optional(),
  frequenceCardiaque: z.string().optional(),
  frequenceRespiratoire: z.string().optional(),
  saturationEnOxygene: z.string().optional(),
  glycemie: z.string().optional(),
  scoreDeDouleur: z.number().min(0).max(10).optional(),
  etatDeConscience: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

// ─── Pain scale ───────────────────────────────────────────────────────────────

const painLevels = [
  { value: 0,  label: 'Aucune',        emoji: '😊', color: 'bg-emerald-500', textColor: 'text-emerald-600 dark:text-emerald-400', description: 'Pas de douleur' },
  { value: 1,  label: 'Infime',        emoji: '🙂', color: 'bg-emerald-400', textColor: 'text-emerald-500 dark:text-emerald-400', description: 'Douleur à peine perceptible' },
  { value: 2,  label: 'Légère',        emoji: '🙂', color: 'bg-lime-400',    textColor: 'text-lime-600 dark:text-lime-400',       description: 'Douleur mineure' },
  { value: 3,  label: 'Modérée−',      emoji: '😐', color: 'bg-yellow-400',  textColor: 'text-yellow-600 dark:text-yellow-400',   description: 'Douleur perceptible, distrayante' },
  { value: 4,  label: 'Modérée',       emoji: '😐', color: 'bg-yellow-500',  textColor: 'text-yellow-600 dark:text-yellow-400',   description: 'Douleur modérée, perturbe les activités' },
  { value: 5,  label: 'Modérée+',      emoji: '😟', color: 'bg-amber-500',   textColor: 'text-amber-600 dark:text-amber-400',     description: 'Douleur qui domine la pensée' },
  { value: 6,  label: 'Intense−',      emoji: '😣', color: 'bg-orange-500',  textColor: 'text-orange-600 dark:text-orange-400',   description: 'Difficulté à se concentrer' },
  { value: 7,  label: 'Intense',       emoji: '😖', color: 'bg-orange-600',  textColor: 'text-orange-600 dark:text-orange-400',   description: 'Interfère avec le sommeil' },
  { value: 8,  label: 'Sévère',        emoji: '😫', color: 'bg-red-500',     textColor: 'text-red-600 dark:text-red-400',         description: 'Activité physique très limitée' },
  { value: 9,  label: 'Atroce',        emoji: '😭', color: 'bg-red-600',     textColor: 'text-red-600 dark:text-red-400',         description: 'Incapable de parler, pleure' },
  { value: 10, label: 'Insupportable', emoji: '🤯', color: 'bg-red-700',     textColor: 'text-red-700 dark:text-red-400',         description: 'Pire douleur imaginable' },
];

const consciousnessOptions = [
  { value: 'Conscient et orienté', label: 'Conscient et orienté' },
  { value: 'Confus',               label: 'Confus' },
  { value: 'Somnolent',            label: 'Somnolent' },
  { value: 'Obnubilé',             label: 'Obnubilé' },
  { value: 'Stuporeux',            label: 'Stuporeux' },
  { value: 'Comateux',             label: 'Comateux' },
];

const bloodGroupOptions = [
  { value: 'A+', label: 'A+' }, { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' }, { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' }, { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' }, { value: 'O-', label: 'O-' },
];

// ─── Timeline steps ───────────────────────────────────────────────────────────

const steps = [
  { id: 'dossier', label: 'Dossier médical', icon: FolderHeart },
  { id: 'motif',   label: 'Motif',           icon: ClipboardList },
  { id: 'vitaux',  label: 'Signes vitaux',   icon: HeartPulse },
  { id: 'douleur', label: 'Douleur',         icon: Activity },
  { id: 'diag',    label: 'Diagnostic',      icon: Stethoscope },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NouveauDossierPage() {
  return (
    <Suspense fallback={<><Header title="Nouveau dossier" /><PageSpinner /></>}>
      <NouveauDossierContent />
    </Suspense>
  );
}

function NouveauDossierContent() {
  const searchParams = useSearchParams();
  const ncs = searchParams.get('ncs');
  const patientId = searchParams.get('patientId');
  const router = useRouter();
  const toast = useToast();

  const [activeSection, setActiveSection] = useState('dossier');
  const [painScore, setPainScore] = useState<number | undefined>(undefined);
  const [apte, setApte] = useState(true);
  const [antecedents, setAntecedents] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);

  // ─── Fetch patient info ────────────────────────────────────────────────────

  const findStudent = (obj: any, depth = 0): any => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 3) return null;
    if (obj.prenom || obj.nom) return obj;
    for (const key of Object.keys(obj)) {
      const found = findStudent(obj[key], depth + 1);
      if (found) return found;
    }
    return null;
  };

  const { data: ncsInfo, isLoading: ncsLoading } = useQuery({
    queryKey: ['ncs-info', ncs],
    queryFn: async () => {
      const res = await api.get(`/dossiers/ncs/${encodeURIComponent(ncs!)}`);
      const raw = res.data?.data ?? res.data;
      return findStudent(raw) ?? { ncs };
    },
    enabled: !!ncs,
  });

  const { data: patientInfo, isLoading: patientLoading } = useQuery({
    queryKey: ['patient-info-new', patientId],
    queryFn: async () => {
      const res = await api.get(`/patients/${patientId}`);
      return (res.data?.data ?? res.data) as { prenom: string; nom: string; type: 'PERSONNEL' | 'EXTERNE' };
    },
    enabled: !!patientId,
  });

  const isLoading = (!!ncs && ncsLoading) || (!!patientId && patientLoading);

  const patientName = ncs
    ? (ncsInfo?.prenom && ncsInfo?.nom ? `${ncsInfo.prenom} ${ncsInfo.nom}` : `NCS: ${ncs}`)
    : patientInfo ? `${patientInfo.prenom} ${patientInfo.nom}` : '...';

  const TypeIcon = ncs ? GraduationCap : patientInfo?.type === 'PERSONNEL' ? Briefcase : Globe;
  const typeLabel = ncs ? 'Étudiant' : patientInfo?.type === 'PERSONNEL' ? 'Personnel' : 'Externe';
  const typeBadge = ncs
    ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300'
    : patientInfo?.type === 'PERSONNEL'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';

  // ─── Form ──────────────────────────────────────────────────────────────────

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, watch, setValue } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const plaintes = watch('plaintes');
  const temperature = watch('temperature');
  const pressionArterielle = watch('pressionArterielle');
  const diagnostic = watch('diagnostic');
  const examens = watch('examens');
  const groupeSanguin = watch('groupeSanguin');
  const poids = watch('poids');
  const taille = watch('taille');

  const sectionComplete = useCallback((id: string) => {
    switch (id) {
      case 'dossier': return !!groupeSanguin || antecedents.length > 0 || allergies.length > 0;
      case 'motif':   return !!plaintes;
      case 'vitaux':  return !!(temperature || pressionArterielle);
      case 'douleur': return painScore !== undefined;
      case 'diag':    return !!diagnostic;
      default: return false;
    }
  }, [groupeSanguin, antecedents, allergies, plaintes, temperature, pressionArterielle, painScore, examens, diagnostic]);

  // Scroll spy
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: 0.1 },
    );
    steps.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // ─── Submit ────────────────────────────────────────────────────────────────

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const dossierPayload: Record<string, unknown> = {
        antecedentsMedicaux: antecedents,
        allergies,
        apte,
        ...(data.groupeSanguin ? { groupeSanguin: data.groupeSanguin } : {}),
        ...(data.observations  ? { observations:  data.observations  } : {}),
      };
      if (ncs)       dossierPayload.ncs = ncs;
      if (patientId) dossierPayload.patientId = Number(patientId);

      const endpoint = ncs ? '/dossiers/etudiant' : '/dossiers/patient';
      const dossierRes = await api.post(endpoint, dossierPayload);
      const dossier = dossierRes.data?.data ?? dossierRes.data;
      const dossierId = dossier.id;

      const numericFields = ['temperature', 'frequenceCardiaque', 'frequenceRespiratoire', 'poids', 'taille', 'saturationEnOxygene', 'glycemie'];
      const consultPayload: Record<string, unknown> = { dossierId };
      Object.entries(data).forEach(([k, v]) => {
        if (['groupeSanguin', 'observations'].includes(k)) return;
        if (v === '' || v === undefined || v === null) return;
        consultPayload[k] = numericFields.includes(k) ? Number(v) : v;
      });
      if (painScore !== undefined) consultPayload.scoreDeDouleur = painScore;
      await api.post('/consultations', consultPayload);

      return dossierId as number;
    },
    onSuccess: (dossierId) => {
      toast.success('Dossier créé', 'Le dossier et la première consultation ont été enregistrés.');
      router.push(`/dossiers/${dossierId}`);
    },
    onError: (err) => {
      toast.error('Erreur', getErrorMessage(err));
    },
  });

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ─── Guards ────────────────────────────────────────────────────────────────

  if (!ncs && !patientId) {
    return (
      <>
        <Header title="Erreur" />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <AlertCircle size={40} className="mx-auto mb-3 text-[var(--danger)]" />
            <p className="text-[var(--text-muted)]">Aucun patient sélectionné</p>
            <Button variant="secondary" className="mt-4" onClick={() => router.push('/patients')}>Retour aux patients</Button>
          </div>
        </div>
      </>
    );
  }

  if (isLoading) {
    return <><Header title="Nouveau dossier" /><PageSpinner /></>;
  }

  return (
    <>
      <Header
        title="Nouveau dossier médical"
        subtitle={patientName}
        breadcrumbs={[
          { label: 'Patients', href: '/patients' },
          { label: patientName },
          { label: 'Nouveau dossier' },
        ]}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* ── Compact horizontal stepper ───────────────────────────────── */}
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--card)] px-4 py-2.5">
          <div className="max-w-4xl mx-auto flex items-center gap-1 overflow-x-auto">
            {/* Patient chip */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--card-hover)] mr-2 shrink-0">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-[10px] shrink-0">
                {patientName.split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?'}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[var(--text)] truncate max-w-[120px]">{patientName}</p>
                <span className={cn('inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full', typeBadge)}>
                  <TypeIcon size={8} /> {typeLabel}
                </span>
              </div>
            </div>

            <div className="w-px h-5 bg-[var(--border)] mx-1 shrink-0" />

            {/* Steps */}
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const isActive = activeSection === step.id;
              const isDone = sectionComplete(step.id);
              return (
                <div key={step.id} className="flex items-center shrink-0">
                  {idx > 0 && (
                    <div className={cn('w-4 h-0.5 mx-0.5 rounded-full transition-colors', isDone ? 'bg-emerald-400' : 'bg-[var(--border)]')} />
                  )}
                  <button
                    type="button"
                    onClick={() => scrollTo(step.id)}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left transition-all duration-200',
                      isActive ? 'bg-[var(--primary-bg)] text-[var(--primary)]'
                      : isDone ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/20'
                      : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)] hover:text-[var(--text)]',
                    )}
                  >
                    <div className={cn(
                      'w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-all',
                      isDone ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                      : isActive ? 'bg-[var(--primary)] text-white shadow-sm' : 'bg-[var(--card-hover)] text-[var(--text-faint)]',
                    )}>
                      {isDone ? <CheckCircle2 size={11} /> : <Icon size={11} />}
                    </div>
                    <span className={cn('text-[11px] font-semibold hidden sm:inline', isActive && 'text-[var(--primary)]')}>{step.label}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Form + Aide clinique ─────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          <div className="flex gap-6 max-w-[1200px] mx-auto">
          <form
            onSubmit={handleSubmit((d) => createMutation.mutate(d))}
            className="flex-1 min-w-0 max-w-3xl p-6 pb-32 space-y-8"
          >

            {/* ── SECTION: Dossier médical ─────────────────────────────── */}
            <section id="dossier">
              <SectionHeader
                icon={FolderHeart}
                title="Dossier médical"
                description="Informations médicales de base du patient"
                color="teal"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                <Card>
                  <CardBody className="space-y-6">
                    {/* Groupe sanguin + Aptitude */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                          Groupe sanguin
                        </label>
                        <Select
                          options={bloodGroupOptions}
                          placeholder="— Inconnu —"
                          {...register('groupeSanguin')}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                          Aptitude
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setApte(true)}
                            className={cn(
                              'flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all duration-200',
                              apte
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                                : 'border-[var(--border)] text-[var(--text-muted)] hover:border-emerald-300',
                            )}
                          >
                            ✓ Apte
                          </button>
                          <button
                            type="button"
                            onClick={() => setApte(false)}
                            className={cn(
                              'flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all duration-200',
                              !apte
                                ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400'
                                : 'border-[var(--border)] text-[var(--text-muted)] hover:border-red-300',
                            )}
                          >
                            ✕ Inapte
                          </button>
                        </div>
                      </div>
                    </div>

                    <TagInput
                      label="Antécédents médicaux"
                      placeholder="Ex: Diabète type 2, HTA..."
                      tags={antecedents}
                      onChange={setAntecedents}
                    />

                    <TagInput
                      label="Allergies"
                      placeholder="Ex: Pénicilline, Aspirine..."
                      tags={allergies}
                      onChange={setAllergies}
                    />

                    <div>
                      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                        Observations générales
                      </label>
                      <textarea
                        {...register('observations')}
                        rows={3}
                        placeholder="Observations médicales générales sur le patient..."
                        className={cn(
                          'w-full px-4 py-3 text-sm rounded-xl resize-none',
                          'bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)]',
                          'text-[var(--text)] placeholder:text-[var(--text-faint)]',
                          'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
                          'hover:border-[var(--border-hover)] transition-all duration-200',
                        )}
                      />
                    </div>
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            <Divider />

            {/* ── SECTION: Motif ───────────────────────────────────────── */}
            <section id="motif">
              <SectionHeader
                icon={ClipboardList}
                title="Motif de consultation"
                description="Décrivez les plaintes et le motif principal de la première visite"
                color="blue"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.05 }}>
                <Card>
                  <CardBody>
                    <Controller
                      name="plaintes"
                      control={control}
                      render={({ field }) => (
                        <RichTextEditor
                          label="Plaintes / Motif principal"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Décrivez les plaintes du patient, symptômes principaux, durée, circonstances d'apparition..."
                          error={errors.plaintes?.message}
                          minHeight="120px"
                        />
                      )}
                    />
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            <Divider />

            {/* ── SECTION: Signes vitaux ───────────────────────────────── */}
            <section id="vitaux">
              <SectionHeader
                icon={HeartPulse}
                title="Signes vitaux"
                description="Relevé des constantes physiologiques du patient"
                color="rose"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
                <Card>
                  <CardBody>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      <VitalInput icon={Thermometer} iconColor="text-orange-500" label="Température" unit="°C"   placeholder="37.0" type="number" step="0.1" {...register('temperature')} />
                      <VitalInput icon={HeartPulse}  iconColor="text-red-500"    label="Pression artérielle" unit="mmHg" placeholder="120/80" {...register('pressionArterielle')} />
                      <VitalInput icon={Activity}    iconColor="text-rose-500"   label="Fréq. cardiaque"  unit="bpm"  placeholder="72"   type="number" {...register('frequenceCardiaque')} />
                      <VitalInput icon={Wind}        iconColor="text-cyan-500"   label="Fréq. respiratoire" unit="/min" placeholder="16" type="number" {...register('frequenceRespiratoire')} />
                      <VitalInput icon={Gauge}       iconColor="text-blue-500"   label="SpO2"             unit="%"    placeholder="98"   type="number" step="0.1" {...register('saturationEnOxygene')} />
                      <VitalInput icon={Droplets}    iconColor="text-purple-500" label="Glycémie"         unit="g/L"  placeholder="1.0"  type="number" step="0.01" {...register('glycemie')} />
                      <VitalInput icon={Weight}      iconColor="text-emerald-500" label="Poids"           unit="kg"   placeholder="70"   type="number" step="0.1" {...register('poids')} />
                      <VitalInput icon={Ruler}       iconColor="text-indigo-500" label="Taille"           unit="cm"   placeholder="175"  type="number" {...register('taille')} />
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                          <Brain size={14} className="text-amber-500" />
                          État de conscience
                        </label>
                        <Select options={consciousnessOptions} placeholder="— Sélectionner —" {...register('etatDeConscience')} />
                      </div>
                    </div>
                    <BMIDisplay poids={poids} taille={taille} />
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            <Divider />

            {/* ── SECTION: Douleur ─────────────────────────────────────── */}
            <section id="douleur">
              <SectionHeader
                icon={Activity}
                title="Évaluation de la douleur"
                description="Échelle visuelle analogique (EVA) — Score de 0 à 10"
                color="amber"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
                <Card>
                  <CardBody className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                          Sélectionnez le niveau de douleur
                        </span>
                        {painScore !== undefined && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={cn('text-2xl font-black', painLevels[painScore].textColor)}
                          >
                            {painScore}/10
                          </motion.span>
                        )}
                      </div>
                      <div className="grid grid-cols-11 gap-1.5 mb-4">
                        {painLevels.map((level) => (
                          <button
                            key={level.value}
                            type="button"
                            onClick={() => { setPainScore(level.value); setValue('scoreDeDouleur', level.value); }}
                            className={cn(
                              'flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all duration-200',
                              painScore === level.value
                                ? 'border-[var(--primary)] bg-[var(--primary-bg)] scale-105 shadow-md'
                                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--card-hover)]',
                            )}
                          >
                            <span className="text-xl">{level.emoji}</span>
                            <span className="text-[10px] font-bold text-[var(--text)]">{level.value}</span>
                          </button>
                        ))}
                      </div>
                      <div className="relative h-3 rounded-full overflow-hidden bg-[var(--card-hover)]">
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 via-yellow-400 via-orange-500 to-red-600 rounded-full" />
                        {painScore !== undefined && (
                          <motion.div
                            initial={false}
                            animate={{ left: `${(painScore / 10) * 100}%` }}
                            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-2 border-[var(--primary)] shadow-lg"
                          />
                        )}
                      </div>
                      <div className="flex justify-between mt-2">
                        <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1"><Smile size={10} /> Aucune</span>
                        <span className="text-[10px] text-amber-500 font-semibold flex items-center gap-1"><Meh size={10} /> Modérée</span>
                        <span className="text-[10px] text-red-500 font-semibold flex items-center gap-1"><Frown size={10} /> Insupportable</span>
                      </div>
                    </div>
                    <AnimatePresence mode="wait">
                      {painScore !== undefined && (
                        <motion.div
                          key={painScore}
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2 }}
                          className={cn(
                            'flex items-center gap-4 p-4 rounded-xl border',
                            painScore <= 3 ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/40'
                            : painScore <= 6 ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/40'
                            : 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800/40',
                          )}
                        >
                          <span className="text-3xl">{painLevels[painScore].emoji}</span>
                          <div>
                            <p className={cn('text-sm font-bold', painLevels[painScore].textColor)}>{painLevels[painScore].label}</p>
                            <p className="text-xs text-[var(--text-muted)]">{painLevels[painScore].description}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            <Divider />

            {/* ── SECTION: Examen ──────────────────────────────────────── */}
            <section id="examen">
              <SectionHeader
                icon={Eye}
                title="Examen clinique"
                description="Observations, examens physiques et complémentaires"
                color="violet"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
                <Card>
                  <CardBody>
                    <Controller
                      name="examens"
                      control={control}
                      render={({ field }) => (
                        <RichTextEditor
                          label="Examens cliniques / Observations"
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Résultats de l'examen physique, inspection, palpation, auscultation, percussion... Examens complémentaires..."
                          minHeight="160px"
                        />
                      )}
                    />
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            <Divider />

            {/* ── SECTION: Diagnostic ──────────────────────────────────── */}
            <section id="diag">
              <SectionHeader
                icon={Stethoscope}
                title="Diagnostic & Conclusion"
                description="Diagnostic retenu et conclusion de la consultation"
                color="emerald"
              />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
                <Card>
                  <CardBody className="space-y-4">
                    <Controller
                      name="diagnostic"
                      control={control}
                      render={({ field }) => (
                        <RichTextEditor
                          label="Diagnostic"
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Diagnostic principal, diagnostics différentiels, conclusions..."
                          minHeight="120px"
                        />
                      )}
                    />
                    <div>
                      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider mb-2">Suggestions rapides</p>
                      <div className="flex flex-wrap gap-1.5">
                        {['Infection respiratoire', 'Gastro-entérite', 'Migraine', 'Hypertension', 'Allergie', 'Traumatisme mineur', 'Douleur musculaire', 'Angine', 'Sinusite', 'Dermatose', 'Asthénie', 'État grippal'].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              const current = watch('diagnostic') ?? '';
                              setValue('diagnostic', current ? `${current}, ${s}` : s);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--primary-bg)] hover:text-[var(--primary)] hover:border-[var(--primary-border)] transition-all duration-200"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </motion.div>
            </section>

            {/* ── Sticky submit bar ─────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.3 }}
              className="fixed bottom-0 left-0 right-0 z-30"
              style={{ marginLeft: 'var(--sidebar-width, 272px)' }}
            >
              <div className="bg-[var(--card)]/95 backdrop-blur-xl border-t border-[var(--border)] px-6 py-4">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Button type="button" variant="ghost" onClick={() => router.back()}>
                      <ArrowLeft size={16} /> Annuler
                    </Button>
                    <div className="hidden sm:flex items-center gap-1.5">
                      {steps.map((s) => (
                        <div
                          key={s.id}
                          className={cn(
                            'w-2 h-2 rounded-full transition-all duration-300',
                            sectionComplete(s.id) ? 'bg-emerald-500' : 'bg-[var(--border)]',
                          )}
                        />
                      ))}
                      <span className="text-[10px] text-[var(--text-faint)] ml-1.5">
                        {steps.filter((s) => sectionComplete(s.id)).length}/{steps.length}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    loading={isSubmitting || createMutation.isPending}
                    className="min-w-[220px]"
                  >
                    <Save size={16} /> Créer le dossier médical
                  </Button>
                </div>
              </div>
            </motion.div>
          </form>

          {/* ── Clinical Advisor (right panel) ───────────────────────────── */}
          <div className="hidden xl:block w-[300px] shrink-0 pt-6 pr-6 pb-32">
            <div className="sticky top-6">
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.3 }}>
                <Card>
                  <div className="px-4 py-3 border-b border-[var(--border)] flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-sm">
                      <Lightbulb size={13} className="text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--text)]">Aide clinique</p>
                      <p className="text-[10px] text-[var(--text-faint)]">Analyse en temps réel</p>
                    </div>
                  </div>
                  <div className="max-h-[calc(100vh-180px)] overflow-y-auto">
                    <ClinicalAdvisor
                      temperature={temperature}
                      pressionArterielle={pressionArterielle}
                      frequenceCardiaque={watch('frequenceCardiaque')}
                      frequenceRespiratoire={watch('frequenceRespiratoire')}
                      saturationEnOxygene={watch('saturationEnOxygene')}
                      glycemie={watch('glycemie')}
                      poids={poids}
                      taille={taille}
                      scoreDeDouleur={painScore}
                      etatDeConscience={watch('etatDeConscience')}
                    />
                  </div>
                </Card>
              </motion.div>
            </div>
          </div>

          </div>
        </div>
      </div>
    </>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, description, color }: {
  icon: React.ElementType; title: string; description: string; color: string;
}) {
  const colorMap: Record<string, string> = {
    teal:    'from-teal-500 to-emerald-600 shadow-teal-500/25',
    blue:    'from-blue-500 to-indigo-600 shadow-blue-500/25',
    rose:    'from-rose-500 to-pink-600 shadow-rose-500/25',
    amber:   'from-amber-500 to-orange-600 shadow-amber-500/25',
    violet:  'from-violet-500 to-purple-600 shadow-violet-500/25',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
  };
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-lg shrink-0', colorMap[color])}>
        <Icon size={18} className="text-white" />
      </div>
      <div>
        <h2 className="text-base font-bold text-[var(--text)]">{title}</h2>
        <p className="text-xs text-[var(--text-muted)]">{description}</p>
      </div>
    </div>
  );
}

function Divider() {
  return <div className="separator-gradient my-2" />;
}

interface VitalInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon: React.ElementType; iconColor: string; label: string; unit: string;
}
const VitalInput = forwardRef<HTMLInputElement, VitalInputProps>(
  ({ icon: Icon, iconColor, label, unit, className, ...props }, ref) => (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
        <Icon size={14} className={iconColor} /> {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          className={cn(
            'w-full pl-4 pr-14 py-2.5 text-sm rounded-xl',
            'bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)]',
            'text-[var(--text)] placeholder:text-[var(--text-faint)]',
            'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
            'hover:border-[var(--border-hover)] transition-all duration-200',
            className,
          )}
          {...props}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--text-faint)] pointer-events-none">
          {unit}
        </span>
      </div>
    </div>
  ),
);
VitalInput.displayName = 'VitalInput';

function BMIDisplay({ poids, taille }: { poids?: string; taille?: string }) {
  const p = poids ? parseFloat(poids) : 0;
  const t = taille ? parseFloat(taille) / 100 : 0;
  if (!p || !t) return null;
  const bmi = p / (t * t);
  const bmiStr = bmi.toFixed(1);
  const category =
    bmi < 18.5 ? { label: 'Insuffisance pondérale', color: 'text-blue-500',    bg: 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/40' }
    : bmi < 25  ? { label: 'Poids normal',           color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40' }
    : bmi < 30  ? { label: 'Surpoids',               color: 'text-amber-500',   bg: 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40' }
    :             { label: 'Obésité',                 color: 'text-red-500',     bg: 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/40' };
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
      transition={{ duration: 0.3 }}
      className={cn('mt-5 p-4 rounded-xl border flex items-center gap-4', category.bg)}
    >
      <div className="w-12 h-12 rounded-xl bg-white/60 dark:bg-black/20 flex items-center justify-center">
        <span className={cn('text-lg font-black', category.color)}>{bmiStr}</span>
      </div>
      <div>
        <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Indice de masse corporelle</p>
        <p className={cn('text-sm font-bold', category.color)}>{category.label}</p>
      </div>
    </motion.div>
  );
}

function TagInput({ label, placeholder, tags, onChange }: {
  label: string; placeholder: string; tags: string[]; onChange: (tags: string[]) => void;
}) {
  const [input, setInput] = useState('');
  function add() {
    const v = input.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput('');
  }
  return (
    <div>
      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-2">{label}</label>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {tags.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--primary-border)]">
              {t}
              <button
                type="button"
                onClick={() => onChange(tags.filter((_, j) => j !== i))}
                className="hover:text-red-500 transition-colors ml-0.5 font-bold"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 transition-all duration-200"
        />
        <button
          type="button"
          onClick={add}
          className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--primary-border)] text-[var(--primary)] bg-[var(--primary-bg)] hover:bg-[var(--primary)] hover:text-white transition-all duration-200"
        >
          Ajouter
        </button>
      </div>
    </div>
  );
}
