'use client';

import { useState, useEffect, useCallback, useMemo, forwardRef, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import type { RichTextEditorHandle } from '@/components/ui/RichTextEditor';
import { ClinicalAdvisor } from '@/components/ui/ClinicalAdvisor';
import { cn } from '@/lib/utils';
import {
  ArrowLeft, Stethoscope, HeartPulse, Thermometer, Activity,
  Weight, Ruler, Droplets, Wind, Brain, ClipboardList,
  Save, CheckCircle2, Frown, Meh, Smile, Gauge, Eye, Lightbulb, Sparkles,
  SmilePlus, HeartHandshake, RefreshCw, Calendar as CalendarIcon,
  FileText, UserCheck, MapPin, Star,
} from 'lucide-react';
import { getTypeConfig, type TypeConsultation } from './consultationTypes';

// ─── Schema ───────────────────────────────────────────────────────────────────

export const consultationSchema = z.object({
  // Communs
  plaintes:              z.string().min(1, 'Le motif de consultation est requis'),
  examens:               z.string().optional(),
  diagnostic:            z.string().optional(),
  // Signes vitaux (Médicale + Dentaire)
  temperature:           z.string().optional(),
  pressionArterielle:    z.string().optional(),
  poids:                 z.string().optional(),
  taille:                z.string().optional(),
  frequenceCardiaque:    z.string().optional(),
  frequenceRespiratoire: z.string().optional(),
  saturationEnOxygene:   z.string().optional(),
  glycemie:              z.string().optional(),
  scoreDeDouleur:        z.number().min(0).max(10).optional(),
  etatDeConscience:      z.string().optional(),
  // Dentaire
  examenDentaire:        z.string().optional(),
  dentsTraitees:         z.string().optional(),
  typeSoinDentaire:      z.string().optional(),
  etatGencives:          z.string().optional(),
  indicePlaque:          z.string().optional(),
  notesDentaire:         z.string().optional(),
  // Psycho-sociale
  motifPsychoSocial:     z.string().optional(),
  evaluationPsychologique: z.string().optional(),
  antecedentsPsy:        z.string().optional(),
  recommandations:       z.string().optional(),
  suiviPropose:          z.string().optional(),
  orientationExterne:    z.string().optional(),
  prochainRdv:           z.string().optional(),
  scoreBienEtre:         z.number().min(0).max(10).optional(),
});
export type ConsultationFormData = z.infer<typeof consultationSchema>;

// ─── Config ───────────────────────────────────────────────────────────────────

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
  { value: '',                          label: '— Sélectionner —' },
  { value: 'Conscient et orienté',      label: 'Conscient et orienté' },
  { value: 'Confus',                    label: 'Confus' },
  { value: 'Somnolent',                 label: 'Somnolent' },
  { value: 'Obnubilé',                  label: 'Obnubilé' },
  { value: 'Stuporeux',                 label: 'Stuporeux' },
  { value: 'Comateux',                  label: 'Comateux' },
];

const stepsForType = (type: TypeConsultation) => {
  switch (type) {
    case 'MEDICALE':
      return [
        { id: 'motif',   label: 'Motif',         icon: ClipboardList },
        { id: 'vitaux',  label: 'Signes vitaux', icon: HeartPulse },
        { id: 'douleur', label: 'Douleur',       icon: Activity },
        { id: 'examen',  label: 'Examen',        icon: Eye },
        { id: 'diag',    label: 'Diagnostic',    icon: Stethoscope },
      ];
    case 'DENTAIRE':
      return [
        { id: 'motif',    label: 'Motif',           icon: ClipboardList },
        { id: 'vitaux',   label: 'Signes vitaux',   icon: HeartPulse },
        { id: 'dentaire', label: 'Examen dentaire', icon: SmilePlus },
        { id: 'douleur',  label: 'Douleur',         icon: Activity },
        { id: 'diag',     label: 'Diagnostic',      icon: Stethoscope },
      ];
    case 'PSYCHO_SOCIALE':
      return [
        { id: 'motif',       label: 'Motif',           icon: ClipboardList },
        { id: 'psycho',     label: 'Évaluation',       icon: HeartHandshake },
        { id: 'bienetre',   label: 'Bien-être',        icon: Star },
        { id: 'orientation', label: 'Orientation',      icon: MapPin },
        { id: 'diag',        label: 'Conclusion',       icon: Stethoscope },
      ];
  }
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface ConsultationFormProps {
  mode: 'create' | 'edit';
  consultationType: TypeConsultation;
  patientName: string;
  dossierId: string | number;
  defaultValues?: Partial<ConsultationFormData>;
  initialPainScore?: number;
  initialWellbeingScore?: number;
  onSubmit: (data: ConsultationFormData, painScore: number | undefined) => void | Promise<void>;
  isSubmitting: boolean;
  submitLabel?: string;
  onChangeType?: () => void;
}

// ─── Main component ───────────────────────────────────────────────────────────

export function ConsultationForm({
  mode, consultationType, patientName, dossierId, defaultValues, initialPainScore,
  initialWellbeingScore, onSubmit, isSubmitting, submitLabel, onChangeType,
}: ConsultationFormProps) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const canManageClinical = user?.role !== 'USER';
  const [activeSection, setActiveSection] = useState('motif');
  const [painScore, setPainScore] = useState<number | undefined>(initialPainScore);
  const [wellbeingScore, setWellbeingScore] = useState<number | undefined>(initialWellbeingScore);
  const [aiLoading, setAiLoading] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(true);
  const diagnosticEditorRef = useRef<RichTextEditorHandle>(null);
  const typeConfig = getTypeConfig(consultationType);

  const { register, handleSubmit, control, formState: { errors }, watch, setValue } = useForm<ConsultationFormData>({
    resolver: zodResolver(consultationSchema),
    defaultValues: defaultValues ?? {},
  });

  const plaintes             = watch('plaintes');
  const temperature          = watch('temperature');
  const pressionArterielle   = watch('pressionArterielle');
  const diagnostic           = watch('diagnostic');
  const examens              = watch('examens');
  const frequenceCardiaque   = watch('frequenceCardiaque');
  const frequenceRespiratoire = watch('frequenceRespiratoire');
  const saturationEnOxygene  = watch('saturationEnOxygene');
  const glycemie             = watch('glycemie');
  const poids                = watch('poids');
  const taille               = watch('taille');
  const etatDeConscience     = watch('etatDeConscience');
  const examenDentaire       = watch('examenDentaire');
  const motifPsychoSocial    = watch('motifPsychoSocial');
  const evaluationPsy        = watch('evaluationPsychologique');
  const recommandations      = watch('recommandations');

  const steps = useMemo(() => stepsForType(consultationType), [consultationType]);

  const visibleSteps = useMemo(
    () => steps.filter((s) => canManageClinical || (s.id !== 'examen' && s.id !== 'diag')),
    [canManageClinical, steps],
  );

  const sectionComplete = useCallback((id: string) => {
    switch (id) {
      case 'motif':       return !!plaintes;
      case 'vitaux':      return !!(temperature || pressionArterielle);
      case 'douleur':     return painScore !== undefined;
      case 'examen':      return !!examens;
      case 'diag':        return !!diagnostic;
      case 'dentaire':    return !!examenDentaire;
      case 'psycho':      return !!evaluationPsy;
      case 'bienetre':    return wellbeingScore !== undefined;
      case 'orientation': return !!recommandations;
      default:            return false;
    }
  }, [plaintes, temperature, pressionArterielle, painScore, examens, diagnostic, examenDentaire, evaluationPsy, wellbeingScore, recommandations]);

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
    visibleSteps.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [canManageClinical]);

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function generateDiagnostic() {
    const values = {
      plaintes:             watch('plaintes'),
      examens:              watch('examens'),
      temperature:          watch('temperature'),
      pressionArterielle:   watch('pressionArterielle'),
      frequenceCardiaque:   watch('frequenceCardiaque'),
      frequenceRespiratoire: watch('frequenceRespiratoire'),
      saturationEnOxygene:  watch('saturationEnOxygene'),
      glycemie:             watch('glycemie'),
      poids:                watch('poids'),
      taille:               watch('taille'),
      scoreDeDouleur:       painScore,
      etatDeConscience:     watch('etatDeConscience'),
      patientInfo:          patientName,
    };
    if (!values.plaintes) {
      toast.error('Données manquantes', "Veuillez d'abord saisir le motif de consultation.");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Erreur IA');
      diagnosticEditorRef.current?.setContent(data.html);
      scrollTo('diag');
    } catch (err) {
      toast.error('Erreur IA', err instanceof Error ? err.message : 'Impossible de générer le diagnostic.');
    } finally {
      setAiLoading(false);
    }
  }

  const finalSubmitLabel = submitLabel ?? (mode === 'create' ? 'Enregistrer la consultation' : 'Enregistrer les modifications');

  return (
    <div className="flex-1 flex flex-col overflow-hidden">

      {/* ── Compact horizontal stepper ─────────────────────────────────── */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--card)] px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center gap-1 overflow-x-auto">
          {/* Type badge */}
          <button
            type="button"
            onClick={onChangeType}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mr-1 shrink-0 transition-all duration-200 border',
              typeConfig.bg, typeConfig.border, typeConfig.color,
              onChangeType && 'hover:opacity-80 cursor-pointer',
              !onChangeType && 'cursor-default',
            )}
            disabled={!onChangeType}
          >
            <typeConfig.icon size={12} />
            <span className="text-[10px] font-bold">{typeConfig.shortLabel}</span>
            {onChangeType && <RefreshCw size={9} className="opacity-60" />}
          </button>

          {/* Patient chip */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--card-hover)] mr-2 shrink-0">
            <div className={cn('w-6 h-6 rounded-md bg-gradient-to-br flex items-center justify-center text-white font-bold text-[10px] shrink-0', typeConfig.gradient)}>
              {patientName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--text)] truncate max-w-[120px]">{patientName}</p>
              <p className="text-[9px] text-[var(--text-faint)]">#{dossierId}</p>
            </div>
          </div>

          <div className="w-px h-5 bg-[var(--border)] mx-1 shrink-0" />

          {/* Steps */}
          {visibleSteps.map((step, idx) => {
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

          {!canManageClinical && (
            <span className="ml-2 text-[9px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 px-2 py-1 rounded-md shrink-0">
              Examen & Diagnostic réservés au médecin
            </span>
          )}
        </div>
      </div>

      {/* ── Form + Advisor ────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto relative">
        <div className="flex gap-6 max-w-[1400px] mx-auto">

          {/* Form */}
          <form onSubmit={handleSubmit((d) => onSubmit(d, painScore))} className="flex-1 min-w-0 p-6 pb-32 space-y-8">

            {/* ── SECTION: Motif ─────────────────────────────────────────── */}
            <section id="motif">
              <SectionHeader icon={ClipboardList} title="Motif de consultation" description="Décrivez les plaintes et le motif principal de la visite" color="blue" />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                <Card>
                  <CardBody className="space-y-4">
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

            {/* ── SECTION: Signes vitaux (Médicale + Dentaire) ────────────── */}
            {(consultationType === 'MEDICALE' || consultationType === 'DENTAIRE') && (
              <>
                <Divider />
                <section id="vitaux">
                  <SectionHeader icon={HeartPulse} title="Signes vitaux" description="Relevé des constantes physiologiques du patient" color="rose" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.05 }}>
                    <Card>
                      <CardBody>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                          <VitalInput icon={Thermometer} iconColor="text-orange-500" label="Température" unit="°C"   placeholder="37.0" type="number" step="0.1"  {...register('temperature')} />
                          <VitalInput icon={HeartPulse}  iconColor="text-red-500"    label="Pression artérielle" unit="mmHg" placeholder="120/80"              {...register('pressionArterielle')} />
                          <VitalInput icon={Activity}    iconColor="text-rose-500"   label="Fréq. cardiaque"  unit="bpm"  placeholder="72"  type="number"       {...register('frequenceCardiaque')} />
                          <VitalInput icon={Wind}        iconColor="text-cyan-500"   label="Fréq. respiratoire" unit="/min" placeholder="16" type="number"      {...register('frequenceRespiratoire')} />
                          <VitalInput icon={Gauge}       iconColor="text-blue-500"   label="SpO2"             unit="%"    placeholder="98"  type="number" step="0.1" {...register('saturationEnOxygene')} />
                          <VitalInput icon={Droplets}    iconColor="text-purple-500" label="Glycémie"         unit="g/L"  placeholder="1.0" type="number" step="0.01" {...register('glycemie')} />
                          <VitalInput icon={Weight}      iconColor="text-emerald-500" label="Poids"           unit="kg"   placeholder="70"  type="number" step="0.1" {...register('poids')} />
                          <VitalInput icon={Ruler}       iconColor="text-indigo-500" label="Taille"           unit="cm"   placeholder="175" type="number"          {...register('taille')} />
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                              <Brain size={14} className="text-amber-500" /> État de conscience
                            </label>
                            <Select options={consciousnessOptions.slice(1)} placeholder="— Sélectionner —" {...register('etatDeConscience')} />
                          </div>
                        </div>
                        <BMIDisplay poids={poids} taille={taille} />
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>
              </>
            )}

            {/* ── SECTION: Examen dentaire (Dentaire only) ─────────────────── */}
            {consultationType === 'DENTAIRE' && (
              <>
                <Divider />
                <section id="dentaire">
                  <SectionHeader icon={SmilePlus} title="Examen dentaire" description="Examen bucco-dentaire, soins et traitements" color="emerald" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
                    <Card>
                      <CardBody className="space-y-5">
                        <Controller
                          name="examenDentaire"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Examen bucco-dentaire"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="État de la cavité buccale, hygiène, lésions, caries, mobilité dentaire..."
                              minHeight="120px"
                            />
                          )}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <VitalInput icon={SmilePlus} iconColor="text-emerald-500" label="Dents traitées" unit="" placeholder="14, 26, 38" {...register('dentsTraitees')} />
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                              <SmilePlus size={14} className="text-emerald-500" /> Type de soin
                            </label>
                            <Select
                              options={[
                                { value: 'Détartrage', label: 'Détartrage' },
                                { value: 'Extraction', label: 'Extraction' },
                                { value: 'Obturation', label: 'Obturation (plombage)' },
                                { value: 'Endodontie', label: 'Endodontie (dévitalisation)' },
                                { value: 'Prothèse', label: 'Prothèse dentaire' },
                                { value: 'Orthodontie', label: 'Orthodontie' },
                                { value: 'Chirurgie', label: 'Chirurgie dentaire' },
                                { value: 'Autre', label: 'Autre' },
                              ]}
                              placeholder="— Sélectionner —"
                              {...register('typeSoinDentaire')}
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                              <SmilePlus size={14} className="text-rose-500" /> État des gencives
                            </label>
                            <Select
                              options={[
                                { value: 'Sain', label: 'Sain' },
                                { value: 'Gingivite légère', label: 'Gingivite légère' },
                                { value: 'Gingivite modérée', label: 'Gingivite modérée' },
                                { value: 'Parodontite', label: 'Parodontite' },
                                { value: 'Récession gingivale', label: 'Récession gingivale' },
                              ]}
                              placeholder="— Sélectionner —"
                              {...register('etatGencives')}
                            />
                          </div>
                          <VitalInput icon={SmilePlus} iconColor="text-amber-500" label="Indice de plaque" unit="" placeholder="0-3" {...register('indicePlaque')} />
                        </div>
                        <Controller
                          name="notesDentaire"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Notes complémentaires"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Observations supplémentaires, plan de traitement, recommandations..."
                              minHeight="100px"
                            />
                          )}
                        />
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>
              </>
            )}

            {/* ── SECTION: Psycho-sociale (Évaluation) ─────────────────────── */}
            {consultationType === 'PSYCHO_SOCIALE' && (
              <>
                <Divider />
                <section id="psycho">
                  <SectionHeader icon={HeartHandshake} title="Évaluation psycho-sociale" description="Analyse de la situation psychologique et sociale" color="violet" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.05 }}>
                    <Card>
                      <CardBody className="space-y-5">
                        <Controller
                          name="motifPsychoSocial"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Motif de la consultation psycho-sociale"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Motif de la demande d'accompagnement, contexte, difficultés rencontrées..."
                              minHeight="120px"
                            />
                          )}
                        />
                        <Controller
                          name="evaluationPsychologique"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Évaluation psychologique"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="État émotionnel, comportemental, niveau de stress, facteurs de risque..."
                              minHeight="120px"
                            />
                          )}
                        />
                        <Controller
                          name="antecedentsPsy"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Antécédents psychologiques"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Antécédents psychologiques ou psychiatriques, suivis antérieurs, traitements..."
                              minHeight="100px"
                            />
                          )}
                        />
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>

                <Divider />

                {/* ── SECTION: Bien-être ── */}
                <section id="bienetre">
                  <SectionHeader icon={Star} title="Score de bien-être" description="Évaluation subjective du bien-être général — Score de 0 à 10" color="amber" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
                    <Card>
                      <CardBody className="space-y-6">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Niveau de bien-être ressenti</span>
                            {wellbeingScore !== undefined && (
                              <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-2xl font-black text-violet-600 dark:text-violet-400">
                                {wellbeingScore}/10
                              </motion.span>
                            )}
                          </div>
                          <div className="grid grid-cols-11 gap-1.5 mb-4">
                            {Array.from({ length: 11 }, (_, i) => i).map((val) => {
                              const emoji = val <= 2 ? '😞' : val <= 4 ? '😟' : val <= 6 ? '😐' : val <= 8 ? '🙂' : '😊';
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => { setWellbeingScore(val); setValue('scoreBienEtre', val); }}
                                  className={cn(
                                    'flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all duration-200',
                                    wellbeingScore === val
                                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/20 scale-105 shadow-md'
                                      : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--card-hover)]',
                                  )}
                                >
                                  <span className="text-xl">{emoji}</span>
                                  <span className="text-[10px] font-bold text-[var(--text)]">{val}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="relative h-3 rounded-full overflow-hidden bg-[var(--card-hover)]">
                            <div className="absolute inset-0 bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500 rounded-full" />
                            {wellbeingScore !== undefined && (
                              <motion.div
                                initial={false}
                                animate={{ left: `${(wellbeingScore / 10) * 100}%` }}
                                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-2 border-violet-500 shadow-lg"
                              />
                            )}
                          </div>
                          <div className="flex justify-between mt-2">
                            <span className="text-[10px] text-red-500 font-semibold flex items-center gap-1"><Frown size={10} /> Très mal</span>
                            <span className="text-[10px] text-amber-500 font-semibold flex items-center gap-1"><Meh size={10} /> Moyen</span>
                            <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1"><Smile size={10} /> Très bien</span>
                          </div>
                        </div>
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>

                <Divider />

                {/* ── SECTION: Orientation & Suivi ── */}
                <section id="orientation">
                  <SectionHeader icon={MapPin} title="Orientation & Suivi" description="Recommandations, suivi proposé et orientation" color="blue" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
                    <Card>
                      <CardBody className="space-y-5">
                        <Controller
                          name="recommandations"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Recommandations"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Conseils, recommandations, mesures à prendre..."
                              minHeight="120px"
                            />
                          )}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                              <UserCheck size={14} className="text-violet-500" /> Suivi proposé
                            </label>
                            <Select
                              options={[
                                { value: 'Suivi régulier', label: 'Suivi régulier' },
                                { value: 'Suivi ponctuel', label: 'Suivi ponctuel' },
                                { value: 'Orientation spécialiste', label: 'Orientation spécialiste' },
                                { value: 'Aucun suivi nécessaire', label: 'Aucun suivi nécessaire' },
                              ]}
                              placeholder="— Sélectionner —"
                              {...register('suiviPropose')}
                            />
                          </div>
                          <VitalInput icon={MapPin} iconColor="text-blue-500" label="Orientation externe" unit="" placeholder="Nom de la structure, service..." {...register('orientationExterne')} />
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                              <CalendarIcon size={14} className="text-indigo-500" /> Prochain rendez-vous
                            </label>
                            <input
                              type="date"
                              className={cn(
                                'w-full px-4 py-2.5 text-sm rounded-xl',
                                'bg-[var(--surface)] dark:bg-[var(--card)]',
                                'border border-[var(--border)]',
                                'text-[var(--text)] placeholder:text-[var(--text-faint)]',
                                'transition-all duration-200',
                                'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
                              )}
                              {...register('prochainRdv')}
                            />
                          </div>
                        </div>
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>
              </>
            )}

            {/* ── SECTION: Score de douleur (Médicale + Dentaire) ──────────── */}
            {(consultationType === 'MEDICALE' || consultationType === 'DENTAIRE') && (
              <>
                <Divider />
              </>
            )}
            {(consultationType === 'MEDICALE' || consultationType === 'DENTAIRE') && (
            <section id="douleur">
              <SectionHeader icon={Activity} title="Évaluation de la douleur" description="Échelle visuelle analogique (EVA) — Score de 0 à 10" color="amber" />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
                <Card>
                  <CardBody className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Sélectionnez le niveau de douleur</span>
                        {painScore !== undefined && (
                          <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className={cn('text-2xl font-black', painLevels[painScore].textColor)}>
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
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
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
            )}

            {/* ── SECTION: Examen clinique (Médicale only) ─────────────────── */}
            {consultationType === 'MEDICALE' && canManageClinical && (
              <>
                <Divider />
                <section id="examen">
                  <SectionHeader icon={Eye} title="Examen clinique" description="Observations, examens physiques et complémentaires" color="violet" />
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
                    <Card>
                      <CardBody className="space-y-4">
                        <Controller
                          name="examens"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              label="Examens cliniques / Observations"
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Résultats de l'examen physique, inspection, palpation, auscultation, percussion... Examens complémentaires : résultats de laboratoire, imagerie, ECG..."
                              minHeight="160px"
                            />
                          )}
                        />
                        <p className="text-[10px] text-[var(--text-faint)]">
                          Décrivez en détail les résultats de l'examen clinique et les examens complémentaires réalisés
                        </p>
                      </CardBody>
                    </Card>
                  </motion.div>
                </section>
              </>
            )}

            {/* ── SECTION: Diagnostic / Conclusion ────────────────────────── */}
            {canManageClinical && (
              <>
                <Divider />
                <section id="diag">
              <SectionHeader icon={Stethoscope} title={consultationType === 'PSYCHO_SOCIALE' ? 'Conclusion' : 'Diagnostic & Conclusion'} description={consultationType === 'PSYCHO_SOCIALE' ? 'Conclusion et synthèse de la consultation' : 'Diagnostic retenu et conclusion de la consultation'} color="emerald" />
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
                <Card>
                  <CardBody className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[var(--text-muted)]">
                        Saisissez le diagnostic ou laissez l&apos;IA en générer une suggestion.
                      </p>
                      <button
                        type="button"
                        onClick={generateDiagnostic}
                        disabled={aiLoading}
                        className={cn(
                          'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 shrink-0',
                          'bg-gradient-to-r from-violet-500 to-indigo-600 text-white shadow-md shadow-indigo-500/30',
                          'hover:from-violet-600 hover:to-indigo-700 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98]',
                          aiLoading && 'opacity-70 cursor-not-allowed hover:scale-100',
                        )}
                      >
                        {aiLoading ? (
                          <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analyse en cours…</>
                        ) : (
                          <><Sparkles size={13} /> Générer avec l&apos;IA</>
                        )}
                      </button>
                    </div>

                    <Controller
                      name="diagnostic"
                      control={control}
                      render={({ field }) => (
                        <RichTextEditor
                          ref={diagnosticEditorRef}
                          label="Diagnostic"
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Diagnostic principal, diagnostics différentiels, conclusions..."
                          minHeight="160px"
                        />
                      )}
                    />

                    {/* Quick diagnostic suggestions */}
                    <div>
                      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider mb-2">Suggestions rapides</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(consultationType === 'DENTAIRE'
                          ? ['Carie dentaire', 'Gingivite', 'Parodontite', 'Pulpite', 'Abcès dentaire', 'Malocclusion', 'Bruxisme', 'Stomatite', 'Péricoronarite', 'Érosion dentaire']
                          : consultationType === 'PSYCHO_SOCIALE'
                          ? ['Stress académique', 'Anxiété', 'Dépression légère', 'Troubles du sommeil', 'Difficultés relationnelles', 'Isolement social', 'Difficultés financières', 'Harcèlement', 'Deuil', 'Trouble alimentaire']
                          : ['Infection respiratoire', 'Gastro-entérite', 'Migraine', 'Hypertension', 'Allergie', 'Traumatisme mineur', 'Douleur musculaire', 'Angine', 'Sinusite', 'Dermatose', 'Asthénie', 'État grippal']
                        ).map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              const current = watch('diagnostic') ?? '';
                              setValue('diagnostic', current ? `${current}, ${suggestion}` : suggestion);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--primary-bg)] hover:text-[var(--primary)] hover:border-[var(--primary-border)] transition-all duration-200"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardBody>
                </Card>
                </motion.div>
                </section>
              </>
            )}

            {/* ── Submit bar (sticky) ─────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25 }}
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
                      {visibleSteps.map((s) => (
                        <div
                          key={s.id}
                          className={cn('w-2 h-2 rounded-full transition-all duration-300', sectionComplete(s.id) ? 'bg-emerald-500' : 'bg-[var(--border)]')}
                        />
                      ))}
                      <span className="text-[10px] text-[var(--text-faint)] ml-1.5">
                        {visibleSteps.filter((s) => sectionComplete(s.id)).length}/{visibleSteps.length}
                      </span>
                    </div>
                  </div>
                  <Button type="submit" loading={isSubmitting} className="min-w-[200px]">
                    <Save size={16} /> {finalSubmitLabel}
                  </Button>
                </div>
              </div>
            </motion.div>
          </form>

          {/* ── Clinical Advisor (only for types with vitals) ─────────────── */}
          {(consultationType === 'MEDICALE' || consultationType === 'DENTAIRE') && (
          <div className="hidden xl:block w-[300px] shrink-0 pt-6 pr-6 pb-32">
            <div className="sticky top-6">
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.3 }}>
                <Card>
                  <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-sm">
                        <Lightbulb size={13} className="text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[var(--text)]">Aide clinique</p>
                        <p className="text-[10px] text-[var(--text-faint)]">Analyse en temps réel</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setAdvisorOpen(!advisorOpen)} className="text-[10px] font-medium text-[var(--primary)] hover:underline">
                      {advisorOpen ? 'Réduire' : 'Afficher'}
                    </button>
                  </div>
                  <AnimatePresence>
                    {advisorOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
                        className="overflow-hidden max-h-[calc(100vh-180px)] overflow-y-auto"
                      >
                        <ClinicalAdvisor
                          temperature={temperature}
                          pressionArterielle={pressionArterielle}
                          frequenceCardiaque={frequenceCardiaque}
                          frequenceRespiratoire={frequenceRespiratoire}
                          saturationEnOxygene={saturationEnOxygene}
                          glycemie={glycemie}
                          poids={poids}
                          taille={taille}
                          scoreDeDouleur={painScore}
                          etatDeConscience={etatDeConscience}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            </div>
          </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, description, color }: {
  icon: React.ElementType; title: string; description: string; color: string;
}) {
  const colorMap: Record<string, string> = {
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
  icon: React.ElementType;
  iconColor: string;
  label: string;
  unit: string;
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
            'bg-[var(--surface)] dark:bg-[var(--card)]',
            'border border-[var(--border)]',
            'text-[var(--text)] placeholder:text-[var(--text-faint)]',
            'transition-all duration-200',
            'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
            'hover:border-[var(--border-hover)]',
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
    : { label: 'Obésité',                             color: 'text-red-500',     bg: 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/40' };
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={{ duration: 0.3 }}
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
