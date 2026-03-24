'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { Header } from '@/components/layout/Header';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import {
  ArrowLeft, BedDouble, User, Calendar, Building2, Stethoscope,
  Thermometer, Heart, Activity, Droplets, Scale, Wind,
  Pill, Syringe, FlaskConical, Scan, Scissors, FileText,
  Plus, X, AlertTriangle, CheckCircle2, Clock, Edit3,
  ChevronDown, ChevronUp, Zap, Loader2,
  BarChart3, ClipboardList,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

type StatutHosp = 'EN_COURS' | 'SORTI' | 'TRANSFERE';
type StatutPrescription = 'ACTIVE' | 'SUSPENDUE' | 'ARRETEE' | 'TERMINEE';
type StatutPerfusion = 'EN_COURS' | 'TERMINEE' | 'INTERROMPUE';
type TypeNoteEvolution = 'NOTE_MEDICALE' | 'TRANSMISSION_INFIRMIERE' | 'OBSERVATION' | 'COMPTE_RENDU_SORTIE';
type TypeActeSoin =
  | 'PANSEMENT' | 'SONDAGE_URINAIRE' | 'SONDAGE_GASTRIQUE' | 'ASPIRATION'
  | 'INJECTION_IV' | 'INJECTION_IM' | 'INJECTION_SC' | 'PONCTION_LOMBAIRE'
  | 'PONCTION_PLEURALE' | 'PONCTION_PERITONEALE' | 'SUTURE' | 'ABLATION_SUTURE'
  | 'TRANSFUSION' | 'OXYGENO_THERAPIE' | 'KINESITHERAPIE' | 'AUTRE';
type VoieAdmin = 'ORALE' | 'INTRAVEINEUSE' | 'INTRAMUSCULAIRE' | 'SOUS_CUTANEE'
  | 'RECTALE' | 'TOPIQUE' | 'INHALATION' | 'SUBLINGUALE' | 'NASALE' | 'OPHTALMIQUE';

interface Patient { id: number; nom: string; prenom: string; sexe: string; dateNaissance: string }
interface Dossier { id: number; ncs?: string; patient?: Patient; nomEtudiant?: string; prenomEtudiant?: string; genreEtudiant?: string; dateNaissanceEtudiant?: string }
interface Constante { id: number; dateHeure: string; temperature?: number; tensionSystolique?: number; tensionDiastolique?: number; frequenceCardiaque?: number; frequenceRespiratoire?: number; saturationO2?: number; glycemie?: number; poids?: number; diurese?: number; notes?: string }
interface Administration { id: number; dateHeure: string; doseAdministree?: string; notes?: string }
interface Prescription { id: number; medicament: string; dosage: string; voie: VoieAdmin; frequence: string; dateDebut: string; dateFin?: string; statut: StatutPrescription; notes?: string; administrations: Administration[] }
interface Perfusion { id: number; solution: string; volume: number; debit?: number; voie?: string; additifs?: string; heureDebut: string; heureFin?: string; statut: StatutPerfusion; notes?: string }
interface Analyse { id: number; type: string; datePrescription: string; dateResultat?: string; laboratoire?: string; urgence: boolean; resultats?: string; interpretation?: string }
interface Imagerie { id: number; type: string; indication?: string; datePrescription: string; dateRealisation?: string; urgence: boolean; compteRendu?: string; conclusion?: string }
interface ActeSoin { id: number; type: TypeActeSoin; description?: string; dateHeure: string; notes?: string }
interface NoteEvolution { id: number; type: TypeNoteEvolution; dateHeure: string; contenu: string }
interface HospDetail {
  id: number; dossierId: number; dossier: Dossier;
  motif: string; structure: string; statut: StatutHosp;
  service?: string; numeroChambre?: string; diagnostic?: string;
  dateEntree: string; dateSortie?: string; notes?: string;
  constantes: Constante[]; prescriptions: Prescription[]; perfusions: Perfusion[];
  analyses: Analyse[]; imageries: Imagerie[]; actesSoins: ActeSoin[]; notesEvolution: NoteEvolution[];
}

// ── Labels ────────────────────────────────────────────────────────────────────

const STATUT_HOSP_LABEL: Record<StatutHosp, string> = { EN_COURS: 'En cours', SORTI: 'Sorti', TRANSFERE: 'Transféré' };
const STATUT_HOSP_COLOR: Record<StatutHosp, string> = {
  EN_COURS: 'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40',
  SORTI: 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40',
  TRANSFERE: 'bg-blue-100 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/40',
};
const STATUT_PRESC_COLOR: Record<StatutPrescription, string> = {
  ACTIVE: 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200',
  SUSPENDUE: 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-200',
  ARRETEE: 'bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border-red-200',
  TERMINEE: 'bg-slate-50 dark:bg-slate-950/20 text-slate-500 dark:text-slate-400 border-slate-200',
};
const STATUT_PERF_COLOR: Record<StatutPerfusion, string> = {
  EN_COURS: 'bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border-blue-200',
  TERMINEE: 'bg-slate-50 dark:bg-slate-950/20 text-slate-500 dark:text-slate-400 border-slate-200',
  INTERROMPUE: 'bg-orange-50 dark:bg-orange-950/20 text-orange-700 dark:text-orange-400 border-orange-200',
};
const VOIE_LABELS: Record<VoieAdmin, string> = {
  ORALE: 'Orale (PO)', INTRAVEINEUSE: 'IV', INTRAMUSCULAIRE: 'IM',
  SOUS_CUTANEE: 'SC', RECTALE: 'Rectale', TOPIQUE: 'Topique',
  INHALATION: 'Inhalation', SUBLINGUALE: 'Sublinguale', NASALE: 'Nasale', OPHTALMIQUE: 'Ophtalmique',
};
const NOTE_TYPE_COLOR: Record<TypeNoteEvolution, string> = {
  NOTE_MEDICALE: 'border-l-violet-500 bg-violet-50 dark:bg-violet-950/10',
  TRANSMISSION_INFIRMIERE: 'border-l-blue-500 bg-blue-50 dark:bg-blue-950/10',
  OBSERVATION: 'border-l-slate-400 bg-slate-50 dark:bg-slate-950/10',
  COMPTE_RENDU_SORTIE: 'border-l-emerald-500 bg-emerald-50 dark:bg-emerald-950/10',
};
const NOTE_TYPE_LABEL: Record<TypeNoteEvolution, string> = {
  NOTE_MEDICALE: 'Note médicale', TRANSMISSION_INFIRMIERE: 'Transmission infirmière',
  OBSERVATION: 'Observation', COMPTE_RENDU_SORTIE: 'Compte-rendu de sortie',
};
const ACTE_LABELS: Record<TypeActeSoin, string> = {
  PANSEMENT: 'Pansement', SONDAGE_URINAIRE: 'Sondage urinaire', SONDAGE_GASTRIQUE: 'Sondage gastrique',
  ASPIRATION: 'Aspiration', INJECTION_IV: 'Injection IV', INJECTION_IM: 'Injection IM',
  INJECTION_SC: 'Injection SC', PONCTION_LOMBAIRE: 'Ponction lombaire', PONCTION_PLEURALE: 'Ponction pleurale',
  PONCTION_PERITONEALE: 'Ponction péritonéale', SUTURE: 'Suture', ABLATION_SUTURE: 'Ablation sutures',
  TRANSFUSION: 'Transfusion', OXYGENO_THERAPIE: 'Oxygénothérapie', KINESITHERAPIE: 'Kinésithérapie', AUTRE: 'Autre',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(d: string, time = false) {
  return new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    ...(time && { hour: '2-digit', minute: '2-digit' }),
  });
}
function nowIso() { return new Date().toISOString().slice(0, 16); }
function age(d: string) { return Math.floor((Date.now() - new Date(d).getTime()) / 31557600000); }

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputCls = 'w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 transition-all';
const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';
const sectionTitle = 'text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5 mb-3';

// ── Slide-over panel ──────────────────────────────────────────────────────────

function SlideOver({ open, onClose, title, icon: Icon, color, children }: {
  open: boolean; onClose: () => void; title: string;
  icon: React.ElementType; color: string; children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={onClose} />
          <motion.div
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className={`h-1 shrink-0 ${color}`} />
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] shrink-0">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-sm ${color}`}>
                  <Icon size={15} />
                </div>
                <h3 className="text-sm font-bold text-[var(--text)]">{title}</h3>
              </div>
              <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors">
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

type Tab = 'resume' | 'constantes' | 'prescriptions' | 'perfusions' | 'analyses' | 'imageries' | 'soins' | 'evolution';

export default function HospitalisationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const hospId = Number(id);

  const [tab, setTab] = useState<Tab>('resume');
  const [panel, setPanel] = useState<Tab | null>(null);

  // ── Data ──────────────────────────────────────────────────────────────────

  const { data: hosp, isLoading, error } = useQuery<HospDetail>({
    queryKey: ['hosp-detail', hospId],
    queryFn: () => api.get(`/hospitalisations/${hospId}`).then(r => r.data?.data ?? r.data),
    enabled: !!hospId,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['hosp-detail', hospId] });

  // ── Mutations factory ─────────────────────────────────────────────────────

  function useMut<T>(url: string, method: 'post' | 'patch' | 'delete' = 'post') {
    return useMutation<unknown, Error, T>({
      mutationFn: (data: T) => (api as any)[method](`/hospitalisations/${hospId}${url}`, data),
      onSuccess: () => { invalidate(); setPanel(null); },
    });
  }
  function useDelMut(urlFn: (id: number) => string) {
    return useMutation<unknown, Error, number>({
      mutationFn: (id: number) => api.delete(`/hospitalisations/${hospId}${urlFn(id)}`),
      onSuccess: invalidate,
    });
  }

  // Constantes
  const addConstante = useMut('/constantes');
  const delConstante = useDelMut(id => `/constantes/${id}`);

  // Prescriptions
  const addPrescription = useMut('/prescriptions');
  const delPrescription = useDelMut(id => `/prescriptions/${id}`);
  const updPrescription = useMutation<unknown, Error, { id: number; statut: string }>({
    mutationFn: ({ id, statut }) => api.patch(`/hospitalisations/${hospId}/prescriptions/${id}`, { statut }),
    onSuccess: invalidate,
  });
  const addAdministration = useMutation<unknown, Error, { prescriptionId: number; dateHeure: string; doseAdministree?: string }>({
    mutationFn: ({ prescriptionId, ...data }) => api.post(`/hospitalisations/${hospId}/prescriptions/${prescriptionId}/administrations`, data),
    onSuccess: invalidate,
  });

  // Perfusions
  const addPerfusion = useMut('/perfusions');
  const updPerfusion = useMutation<unknown, Error, { id: number; statut?: string; heureFin?: string }>({
    mutationFn: ({ id, ...data }) => api.patch(`/hospitalisations/${hospId}/perfusions/${id}`, data),
    onSuccess: invalidate,
  });
  const delPerfusion = useDelMut(id => `/perfusions/${id}`);

  // Analyses
  const addAnalyse = useMut('/analyses');
  const updAnalyse = useMutation<unknown, Error, { id: number } & Record<string, string>>({
    mutationFn: ({ id, ...data }) => api.patch(`/hospitalisations/${hospId}/analyses/${id}`, data),
    onSuccess: invalidate,
  });
  const delAnalyse = useDelMut(id => `/analyses/${id}`);

  // Imageries
  const addImagerie = useMut('/imageries');
  const updImagerie = useMutation<unknown, Error, { id: number } & Record<string, string>>({
    mutationFn: ({ id, ...data }) => api.patch(`/hospitalisations/${hospId}/imageries/${id}`, data),
    onSuccess: invalidate,
  });
  const delImagerie = useDelMut(id => `/imageries/${id}`);

  // Soins
  const addSoin = useMut('/soins');
  const delSoin = useDelMut(id => `/soins/${id}`);

  // Notes
  const addNote = useMut('/notes');
  const delNote = useDelMut(id => `/notes/${id}`);

  // ── Patient name ──────────────────────────────────────────────────────────

  const patientNom = hosp?.dossier?.patient
    ? `${hosp.dossier.patient.prenom} ${hosp.dossier.patient.nom}`
    : hosp?.dossier
      ? `${hosp.dossier.prenomEtudiant ?? ''} ${hosp.dossier.nomEtudiant ?? ''}`.trim()
      : '—';
  const patientDob = hosp?.dossier?.patient?.dateNaissance ?? hosp?.dossier?.dateNaissanceEtudiant;

  const tabs: { key: Tab; label: string; icon: React.ElementType; count?: number }[] = [
    { key: 'resume', label: 'Résumé', icon: BarChart3 },
    { key: 'constantes', label: 'Constantes', icon: Activity, count: hosp?.constantes?.length },
    { key: 'prescriptions', label: 'Prescriptions', icon: Pill, count: hosp?.prescriptions?.length },
    { key: 'perfusions', label: 'Perfusions', icon: Droplets, count: hosp?.perfusions?.length },
    { key: 'analyses', label: 'Analyses', icon: FlaskConical, count: hosp?.analyses?.length },
    { key: 'imageries', label: 'Imagerie', icon: Scan, count: hosp?.imageries?.length },
    { key: 'soins', label: 'Soins', icon: Scissors, count: hosp?.actesSoins?.length },
    { key: 'evolution', label: 'Évolution', icon: FileText, count: hosp?.notesEvolution?.length },
  ];

  // ── Loading / error ───────────────────────────────────────────────────────

  if (isLoading) return (
    <div className="flex flex-col h-full">
      <Header title="Dossier d'hospitalisation" breadcrumbs={[{ label: 'Hospitalisations' }]} />
      <div className="flex-1 flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-[var(--primary)]" />
      </div>
    </div>
  );

  if (error || !hosp) return (
    <div className="flex flex-col h-full">
      <Header title="Dossier d'hospitalisation" breadcrumbs={[{ label: 'Hospitalisations' }]} />
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div>
          <AlertTriangle size={36} className="mx-auto mb-3 text-red-400" />
          <p className="text-[var(--text-muted)]">Hospitalisation introuvable</p>
          <button onClick={() => router.back()} className="mt-4 text-sm text-[var(--primary)] underline">Retour</button>
        </div>
      </div>
    </div>
  );

  const lastConstante = hosp.constantes?.[0];
  const activePerfusions = hosp.perfusions?.filter(p => p.statut === 'EN_COURS') ?? [];
  const activePrescriptions = hosp.prescriptions?.filter(p => p.statut === 'ACTIVE') ?? [];
  const pendingAnalyses = hosp.analyses?.filter(a => !a.dateResultat) ?? [];

  return (
    <div className="flex flex-col h-full">
      <Header
        title={patientNom}
        subtitle={`Hospitalisation — ${hosp.structure}`}
        breadcrumbs={[
          { label: 'Dossiers', href: '/dossiers' },
          { label: patientNom, href: `/dossiers/${hosp.dossierId}` },
          { label: 'Hospitalisation' },
        ]}
      />

      <div className="flex-1 overflow-auto">
        {/* ── Patient / admission strip ──────────────────────────────────── */}
        <div className="bg-[var(--card)] border-b border-[var(--border)] px-6 py-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-4 justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => router.push(`/dossiers/${hosp.dossierId}`)}
                className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">
                <ArrowLeft size={13} />
                Retour au dossier
              </button>
              <div className="w-px h-5 bg-[var(--border)]" />
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <BedDouble size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[var(--text)]">{hosp.motif}</span>
                  <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', STATUT_HOSP_COLOR[hosp.statut])}>
                    {STATUT_HOSP_LABEL[hosp.statut]}
                  </span>
                  {hosp.numeroChambre && (
                    <span className="text-xs text-[var(--text-muted)] px-2 py-0.5 bg-[var(--card-hover)] rounded-md border border-[var(--border)]">
                      Chambre {hosp.numeroChambre}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-[var(--text-muted)] flex-wrap">
                  <span className="flex items-center gap-1"><Building2 size={10} />{hosp.structure}</span>
                  {hosp.service && <span className="flex items-center gap-1"><Stethoscope size={10} />{hosp.service}</span>}
                  <span className="flex items-center gap-1"><Calendar size={10} />Entrée le {fmt(hosp.dateEntree)}</span>
                  {hosp.dateSortie && <span className="flex items-center gap-1"><Calendar size={10} />Sortie le {fmt(hosp.dateSortie)}</span>}
                  {!hosp.dateSortie && (
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      {Math.floor((Date.now() - new Date(hosp.dateEntree).getTime()) / 86400000)} jour(s) d&apos;hospitalisation
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick vitals strip */}
            {lastConstante && (
              <div className="flex items-center gap-3 flex-wrap">
                {lastConstante.temperature && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/30">
                    <Thermometer size={12} className="text-orange-500" />
                    <span className="text-xs font-bold text-orange-700 dark:text-orange-400">{lastConstante.temperature}°C</span>
                  </div>
                )}
                {lastConstante.tensionSystolique && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30">
                    <Activity size={12} className="text-red-500" />
                    <span className="text-xs font-bold text-red-700 dark:text-red-400">{lastConstante.tensionSystolique}/{lastConstante.tensionDiastolique}</span>
                  </div>
                )}
                {lastConstante.frequenceCardiaque && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-50 dark:bg-pink-950/20 border border-pink-200 dark:border-pink-800/30">
                    <Heart size={12} className="text-pink-500" />
                    <span className="text-xs font-bold text-pink-700 dark:text-pink-400">{lastConstante.frequenceCardiaque} bpm</span>
                  </div>
                )}
                {lastConstante.saturationO2 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30">
                    <Wind size={12} className="text-blue-500" />
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-400">SpO₂ {lastConstante.saturationO2}%</span>
                  </div>
                )}
                <span className="text-[10px] text-[var(--text-faint)]">Dernières constantes — {fmt(lastConstante.dateHeure, true)}</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Tabs ──────────────────────────────────────────────────────────── */}
        <div className="bg-[var(--card)] border-b border-[var(--border)] sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-6 flex gap-1 overflow-x-auto">
            {tabs.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-2 px-4 py-3.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all',
                  tab === t.key
                    ? 'border-[var(--primary)] text-[var(--primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border)]'
                )}>
                <t.icon size={13} />
                {t.label}
                {t.count !== undefined && t.count > 0 && (
                  <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-bold',
                    tab === t.key ? 'bg-[var(--primary)]/15 text-[var(--primary)]' : 'bg-[var(--card-hover)] text-[var(--text-muted)]'
                  )}>
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Tab content ───────────────────────────────────────────────────── */}
        <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>

              {/* ════════════════ RÉSUMÉ ════════════════ */}
              {tab === 'resume' && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {/* Diagnostic */}
                  <Card className="md:col-span-2 xl:col-span-3">
                    <CardBody className="p-5">
                      <p className={sectionTitle}><Stethoscope size={12} />Diagnostic d&apos;admission</p>
                      <p className="text-sm text-[var(--text)]">{hosp.diagnostic ?? hosp.motif}</p>
                      {hosp.notes && <p className="text-xs text-[var(--text-muted)] mt-2 italic">{hosp.notes}</p>}
                    </CardBody>
                  </Card>

                  {/* Active prescriptions */}
                  <Card>
                    <CardBody className="p-5">
                      <p className={sectionTitle}><Pill size={12} />Prescriptions actives ({activePrescriptions.length})</p>
                      {activePrescriptions.length === 0
                        ? <p className="text-xs text-[var(--text-faint)]">Aucune</p>
                        : activePrescriptions.slice(0, 5).map(p => (
                          <div key={p.id} className="flex items-start gap-2 py-2 border-b border-[var(--border)] last:border-0">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                            <div>
                              <p className="text-xs font-semibold text-[var(--text)]">{p.medicament} — {p.dosage}</p>
                              <p className="text-[10px] text-[var(--text-muted)]">{VOIE_LABELS[p.voie]} · {p.frequence}</p>
                            </div>
                          </div>
                        ))
                      }
                      {activePrescriptions.length > 5 && <p className="text-xs text-[var(--primary)] mt-2 cursor-pointer" onClick={() => setTab('prescriptions')}>+{activePrescriptions.length - 5} autres →</p>}
                    </CardBody>
                  </Card>

                  {/* Active perfusions */}
                  <Card>
                    <CardBody className="p-5">
                      <p className={sectionTitle}><Droplets size={12} />Perfusions en cours ({activePerfusions.length})</p>
                      {activePerfusions.length === 0
                        ? <p className="text-xs text-[var(--text-faint)]">Aucune</p>
                        : activePerfusions.map(p => (
                          <div key={p.id} className="py-2 border-b border-[var(--border)] last:border-0">
                            <p className="text-xs font-semibold text-[var(--text)]">{p.solution} — {p.volume}mL</p>
                            {p.debit && <p className="text-[10px] text-[var(--text-muted)]">{p.debit} mL/h</p>}
                            {p.additifs && <p className="text-[10px] text-blue-600 dark:text-blue-400">{p.additifs}</p>}
                            <p className="text-[10px] text-[var(--text-faint)] mt-0.5">Depuis {fmt(p.heureDebut, true)}</p>
                          </div>
                        ))
                      }
                    </CardBody>
                  </Card>

                  {/* Pending analyses */}
                  <Card>
                    <CardBody className="p-5">
                      <p className={sectionTitle}><FlaskConical size={12} />Analyses en attente ({pendingAnalyses.length})</p>
                      {pendingAnalyses.length === 0
                        ? <p className="text-xs text-[var(--text-faint)]">Tous les résultats sont disponibles</p>
                        : pendingAnalyses.slice(0, 5).map(a => (
                          <div key={a.id} className="flex items-center gap-2 py-2 border-b border-[var(--border)] last:border-0">
                            {a.urgence && <Zap size={10} className="text-red-500 shrink-0" />}
                            <p className="text-xs text-[var(--text)]">{a.type}</p>
                          </div>
                        ))
                      }
                    </CardBody>
                  </Card>

                  {/* Last constantes */}
                  {lastConstante && (
                    <Card className="md:col-span-2 xl:col-span-3">
                      <CardBody className="p-5">
                        <p className={sectionTitle}><Activity size={12} />Dernières constantes — {fmt(lastConstante.dateHeure, true)}</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                          {[
                            { label: 'Temp.', value: lastConstante.temperature ? `${lastConstante.temperature}°C` : null, icon: Thermometer, color: 'text-orange-500' },
                            { label: 'TA', value: lastConstante.tensionSystolique ? `${lastConstante.tensionSystolique}/${lastConstante.tensionDiastolique}` : null, icon: Activity, color: 'text-red-500' },
                            { label: 'FC', value: lastConstante.frequenceCardiaque ? `${lastConstante.frequenceCardiaque} bpm` : null, icon: Heart, color: 'text-pink-500' },
                            { label: 'FR', value: lastConstante.frequenceRespiratoire ? `${lastConstante.frequenceRespiratoire}/min` : null, icon: Wind, color: 'text-cyan-500' },
                            { label: 'SpO₂', value: lastConstante.saturationO2 ? `${lastConstante.saturationO2}%` : null, icon: Wind, color: 'text-blue-500' },
                            { label: 'Glycémie', value: lastConstante.glycemie ? `${lastConstante.glycemie} g/dL` : null, icon: Droplets, color: 'text-purple-500' },
                            { label: 'Poids', value: lastConstante.poids ? `${lastConstante.poids} kg` : null, icon: Scale, color: 'text-slate-500' },
                            { label: 'Diurèse', value: lastConstante.diurese ? `${lastConstante.diurese} mL` : null, icon: Droplets, color: 'text-teal-500' },
                          ].filter(x => x.value).map(x => (
                            <div key={x.label} className="p-3 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                              <x.icon size={13} className={cn('mb-1.5', x.color)} />
                              <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{x.label}</p>
                              <p className="text-sm font-bold text-[var(--text)]">{x.value}</p>
                            </div>
                          ))}
                        </div>
                      </CardBody>
                    </Card>
                  )}
                </div>
              )}

              {/* ════════════════ CONSTANTES VITALES ════════════════ */}
              {tab === 'constantes' && (
                <TabSection title="Constantes vitales" icon={Activity} onAdd={() => setPanel('constantes')} addLabel="Saisir constantes">
                  {(hosp.constantes?.length ?? 0) === 0 ? (
                    <EmptyState icon={Activity} text="Aucune constante enregistrée" />
                  ) : (
                    <>
                    {/* ── Vital signs chart ── */}
                    {(hosp.constantes?.length ?? 0) >= 2 && (
                      <div className="mb-6 p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                        <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-4">Évolution des constantes</p>
                        <ResponsiveContainer width="100%" height={220}>
                          <LineChart
                            data={[...(hosp.constantes ?? [])].reverse().map(c => ({
                              t: new Date(c.dateHeure).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
                              temp: c.temperature ?? null,
                              fc: c.frequenceCardiaque ?? null,
                              spo2: c.saturationO2 ?? null,
                              ta: c.tensionSystolique ?? null,
                            }))}
                            margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                            <XAxis dataKey="t" tick={{ fontSize: 10, fill: 'var(--text-faint)' }} />
                            <YAxis tick={{ fontSize: 10, fill: 'var(--text-faint)' }} width={30} />
                            <Tooltip
                              contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }}
                              labelStyle={{ fontWeight: 600, color: 'var(--text)' }}
                            />
                            <Legend wrapperStyle={{ fontSize: 11 }} />
                            <Line type="monotone" dataKey="temp" name="Temp (°C)" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                            <Line type="monotone" dataKey="fc" name="FC (bpm)" stroke="#ec4899" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                            <Line type="monotone" dataKey="spo2" name="SpO₂ (%)" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                            <Line type="monotone" dataKey="ta" name="TA syst." stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="5 5" connectNulls />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                            {['Date / Heure', 'Temp. (°C)', 'TA (mmHg)', 'FC (bpm)', 'FR (/min)', 'SpO₂ (%)', 'Glyc. (g/dL)', 'Poids (kg)', 'Diurèse (mL)', 'Notes', ''].map(h => (
                              <th key={h} className="text-left px-4 py-3 font-semibold text-[var(--text-muted)] uppercase tracking-wider whitespace-nowrap">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {(hosp.constantes ?? []).map((c, i) => (
                            <motion.tr key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                              className="hover:bg-[var(--card-hover)] transition-colors">
                              <td className="px-4 py-3 font-medium text-[var(--text)] whitespace-nowrap">{fmt(c.dateHeure, true)}</td>
                              <td className="px-4 py-3"><VitalCell val={c.temperature} unit="" warn={v => v > 38.5 || v < 36} /></td>
                              <td className="px-4 py-3">{c.tensionSystolique ? <span className={cn('font-semibold', (c.tensionSystolique > 140 || c.tensionSystolique < 90) ? 'text-red-500' : 'text-[var(--text)]')}>{c.tensionSystolique}/{c.tensionDiastolique}</span> : <span className="text-[var(--text-faint)]">—</span>}</td>
                              <td className="px-4 py-3"><VitalCell val={c.frequenceCardiaque} unit="" warn={v => v > 100 || v < 60} /></td>
                              <td className="px-4 py-3"><VitalCell val={c.frequenceRespiratoire} unit="" warn={v => v > 20 || v < 12} /></td>
                              <td className="px-4 py-3"><VitalCell val={c.saturationO2} unit="%" warn={v => v < 95} /></td>
                              <td className="px-4 py-3">{c.glycemie ?? <span className="text-[var(--text-faint)]">—</span>}</td>
                              <td className="px-4 py-3">{c.poids ?? <span className="text-[var(--text-faint)]">—</span>}</td>
                              <td className="px-4 py-3">{c.diurese ?? <span className="text-[var(--text-faint)]">—</span>}</td>
                              <td className="px-4 py-3 max-w-xs truncate text-[var(--text-muted)]">{c.notes ?? '—'}</td>
                              <td className="px-4 py-3">
                                <DelBtn onClick={() => delConstante.mutate(c.id)} loading={delConstante.isPending} />
                              </td>
                            </motion.tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}
                </TabSection>
              )}

              {/* ════════════════ PRESCRIPTIONS ════════════════ */}
              {tab === 'prescriptions' && (
                <TabSection title="Prescriptions médicamenteuses" icon={Pill} onAdd={() => setPanel('prescriptions')} addLabel="Nouvelle prescription">
                  {(hosp.prescriptions?.length ?? 0) === 0 ? (
                    <EmptyState icon={Pill} text="Aucune prescription" />
                  ) : (
                    <div className="space-y-3">
                      {(hosp.prescriptions ?? []).map((p, i) => (
                        <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                          className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--border-hover)] transition-all">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 flex items-center justify-center shrink-0">
                                <Pill size={13} className="text-emerald-600" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-sm font-bold text-[var(--text)]">{p.medicament}</p>
                                  <span className="text-sm text-[var(--text-muted)]">—</span>
                                  <p className="text-sm font-semibold text-[var(--primary)]">{p.dosage}</p>
                                  <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', STATUT_PRESC_COLOR[p.statut])}>
                                    {p.statut}
                                  </span>
                                </div>
                                <p className="text-xs text-[var(--text-muted)] mt-1">
                                  {VOIE_LABELS[p.voie]} · {p.frequence} · Depuis {fmt(p.dateDebut)}
                                  {p.dateFin && <> jusqu&apos;au {fmt(p.dateFin)}</>}
                                </p>
                                {p.notes && <p className="text-xs text-[var(--text-faint)] italic mt-1">{p.notes}</p>}
                                {p.administrations.length > 0 && (
                                  <p className="text-[10px] text-[var(--text-muted)] mt-1.5">
                                    {p.administrations.length} administration(s) — dernière : {fmt(p.administrations[0].dateHeure, true)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.statut === 'ACTIVE' && (
                                <>
                                  <button
                                    onClick={() => addAdministration.mutate({ prescriptionId: p.id, dateHeure: new Date().toISOString() })}
                                    className="text-[10px] px-2.5 py-1.5 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] hover:bg-[var(--primary)]/20 font-semibold transition-colors"
                                    title="Enregistrer une administration"
                                  >
                                    ✓ Administré
                                  </button>
                                  <button
                                    onClick={() => updPrescription.mutate({ id: p.id, statut: 'ARRETEE' })}
                                    className="text-[10px] px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/20 text-red-600 hover:bg-red-100 font-semibold transition-colors"
                                  >
                                    Arrêter
                                  </button>
                                </>
                              )}
                              <DelBtn onClick={() => delPrescription.mutate(p.id)} loading={delPrescription.isPending} />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </TabSection>
              )}

              {/* ════════════════ PERFUSIONS ════════════════ */}
              {tab === 'perfusions' && (
                <TabSection title="Perfusions / Voies veineuses" icon={Droplets} onAdd={() => setPanel('perfusions')} addLabel="Nouvelle perfusion">
                  {(hosp.perfusions?.length ?? 0) === 0 ? (
                    <EmptyState icon={Droplets} text="Aucune perfusion enregistrée" />
                  ) : (
                    <div className="space-y-3">
                      {(hosp.perfusions ?? []).map((p, i) => (
                        <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                          className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30 flex items-center justify-center shrink-0">
                                <Droplets size={13} className="text-blue-600" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-sm font-bold text-[var(--text)]">{p.solution}</p>
                                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">{p.volume} mL</span>
                                  {p.debit && <span className="text-xs text-[var(--text-muted)]">à {p.debit} mL/h</span>}
                                  <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', STATUT_PERF_COLOR[p.statut])}>
                                    {p.statut}
                                  </span>
                                </div>
                                {p.additifs && <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">+ {p.additifs}</p>}
                                {p.voie && <p className="text-xs text-[var(--text-muted)]">{p.voie}</p>}
                                <p className="text-xs text-[var(--text-faint)] mt-1">
                                  Débutée {fmt(p.heureDebut, true)}
                                  {p.heureFin && <> — terminée {fmt(p.heureFin, true)}</>}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.statut === 'EN_COURS' && (
                                <button
                                  onClick={() => updPerfusion.mutate({ id: p.id, statut: 'TERMINEE', heureFin: new Date().toISOString() })}
                                  className="text-[10px] px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 hover:bg-emerald-100 font-semibold transition-colors"
                                >
                                  Terminer
                                </button>
                              )}
                              <DelBtn onClick={() => delPerfusion.mutate(p.id)} loading={delPerfusion.isPending} />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </TabSection>
              )}

              {/* ════════════════ ANALYSES ════════════════ */}
              {tab === 'analyses' && (
                <TabSection title="Analyses biologiques" icon={FlaskConical} onAdd={() => setPanel('analyses')} addLabel="Prescrire une analyse">
                  {(hosp.analyses?.length ?? 0) === 0 ? (
                    <EmptyState icon={FlaskConical} text="Aucune analyse prescrite" />
                  ) : (
                    <div className="space-y-3">
                      {(hosp.analyses ?? []).map((a, i) => (
                        <AnalyseCard key={a.id} analyse={a} idx={i}
                          onUpdate={data => updAnalyse.mutate({ id: a.id, ...data })}
                          onDelete={() => delAnalyse.mutate(a.id)}
                          delLoading={delAnalyse.isPending}
                        />
                      ))}
                    </div>
                  )}
                </TabSection>
              )}

              {/* ════════════════ IMAGERIE ════════════════ */}
              {tab === 'imageries' && (
                <TabSection title="Imagerie radiologique" icon={Scan} onAdd={() => setPanel('imageries')} addLabel="Prescrire imagerie">
                  {(hosp.imageries?.length ?? 0) === 0 ? (
                    <EmptyState icon={Scan} text="Aucun examen d'imagerie prescrit" />
                  ) : (
                    <div className="space-y-3">
                      {(hosp.imageries ?? []).map((im, i) => (
                        <ImagerieCard key={im.id} imagerie={im} idx={i}
                          onUpdate={data => updImagerie.mutate({ id: im.id, ...data })}
                          onDelete={() => delImagerie.mutate(im.id)}
                          delLoading={delImagerie.isPending}
                        />
                      ))}
                    </div>
                  )}
                </TabSection>
              )}

              {/* ════════════════ SOINS ════════════════ */}
              {tab === 'soins' && (
                <TabSection title="Actes et soins infirmiers / médicaux" icon={Scissors} onAdd={() => setPanel('soins')} addLabel="Enregistrer un soin">
                  {(hosp.actesSoins?.length ?? 0) === 0 ? (
                    <EmptyState icon={Scissors} text="Aucun acte enregistré" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                            {['Date / Heure', 'Acte', 'Description', 'Notes', ''].map(h => (
                              <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {(hosp.actesSoins ?? []).map((s, i) => (
                            <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                              className="hover:bg-[var(--card-hover)] transition-colors">
                              <td className="px-5 py-3 text-xs text-[var(--text-muted)] whitespace-nowrap">{fmt(s.dateHeure, true)}</td>
                              <td className="px-5 py-3"><span className="text-xs font-semibold text-[var(--text)]">{ACTE_LABELS[s.type]}</span></td>
                              <td className="px-5 py-3 text-xs text-[var(--text-muted)] max-w-xs truncate">{s.description ?? '—'}</td>
                              <td className="px-5 py-3 text-xs text-[var(--text-muted)] max-w-xs truncate">{s.notes ?? '—'}</td>
                              <td className="px-5 py-3"><DelBtn onClick={() => delSoin.mutate(s.id)} loading={delSoin.isPending} /></td>
                            </motion.tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </TabSection>
              )}

              {/* ════════════════ ÉVOLUTION ════════════════ */}
              {tab === 'evolution' && (
                <TabSection title="Notes d'évolution et transmissions" icon={FileText} onAdd={() => setPanel('evolution')} addLabel="Ajouter une note">
                  {(hosp.notesEvolution?.length ?? 0) === 0 ? (
                    <EmptyState icon={FileText} text="Aucune note d'évolution" />
                  ) : (
                    <div className="space-y-3">
                      {(hosp.notesEvolution ?? []).map((n, i) => (
                        <motion.div key={n.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                          className={cn('p-4 rounded-xl border-l-4 border border-[var(--border)]', NOTE_TYPE_COLOR[n.type])}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{NOTE_TYPE_LABEL[n.type]}</span>
                                <span className="text-[10px] text-[var(--text-faint)]">{fmt(n.dateHeure, true)}</span>
                              </div>
                              <p className="text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed">{n.contenu}</p>
                            </div>
                            <DelBtn onClick={() => delNote.mutate(n.id)} loading={delNote.isPending} />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </TabSection>
              )}

            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          Slide-over panels for add forms
      ══════════════════════════════════════════════════════════════════════ */}

      {/* Constantes */}
      <SlideOver open={panel === 'constantes'} onClose={() => setPanel(null)} title="Saisir les constantes vitales" icon={Activity} color="bg-gradient-to-br from-orange-500 to-red-500">
        <ConstanteForm onSubmit={data => addConstante.mutate(data)} loading={addConstante.isPending} error={addConstante.error} />
      </SlideOver>

      {/* Prescription */}
      <SlideOver open={panel === 'prescriptions'} onClose={() => setPanel(null)} title="Nouvelle prescription" icon={Pill} color="bg-gradient-to-br from-emerald-500 to-teal-600">
        <PrescriptionForm onSubmit={data => addPrescription.mutate(data)} loading={addPrescription.isPending} error={addPrescription.error} />
      </SlideOver>

      {/* Perfusion */}
      <SlideOver open={panel === 'perfusions'} onClose={() => setPanel(null)} title="Nouvelle perfusion" icon={Droplets} color="bg-gradient-to-br from-blue-500 to-cyan-600">
        <PerfusionForm onSubmit={data => addPerfusion.mutate(data)} loading={addPerfusion.isPending} error={addPerfusion.error} />
      </SlideOver>

      {/* Analyse */}
      <SlideOver open={panel === 'analyses'} onClose={() => setPanel(null)} title="Prescrire une analyse" icon={FlaskConical} color="bg-gradient-to-br from-purple-500 to-violet-600">
        <AnalyseForm onSubmit={data => addAnalyse.mutate(data)} loading={addAnalyse.isPending} error={addAnalyse.error} />
      </SlideOver>

      {/* Imagerie */}
      <SlideOver open={panel === 'imageries'} onClose={() => setPanel(null)} title="Prescrire imagerie" icon={Scan} color="bg-gradient-to-br from-cyan-500 to-blue-600">
        <ImagerieForm onSubmit={data => addImagerie.mutate(data)} loading={addImagerie.isPending} error={addImagerie.error} />
      </SlideOver>

      {/* Soin */}
      <SlideOver open={panel === 'soins'} onClose={() => setPanel(null)} title="Enregistrer un acte / soin" icon={Scissors} color="bg-gradient-to-br from-slate-500 to-slate-700">
        <SoinForm onSubmit={data => addSoin.mutate(data)} loading={addSoin.isPending} error={addSoin.error} />
      </SlideOver>

      {/* Note évolution */}
      <SlideOver open={panel === 'evolution'} onClose={() => setPanel(null)} title="Note d'évolution" icon={FileText} color="bg-gradient-to-br from-violet-500 to-purple-600">
        <NoteForm onSubmit={data => addNote.mutate(data)} loading={addNote.isPending} error={addNote.error} />
      </SlideOver>
    </div>
  );
}

// ── Shared sub-components ──────────────────────────────────────────────────────

function TabSection({ title, icon: Icon, onAdd, addLabel, children }: {
  title: string; icon: React.ElementType; onAdd: () => void; addLabel: string; children: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <Icon size={16} className="text-[var(--primary)]" />
          <h3 className="text-sm font-bold text-[var(--text)]">{title}</h3>
        </div>
        <Button size="sm" onClick={onAdd} className="gap-1.5 text-xs">
          <Plus size={13} /> {addLabel}
        </Button>
      </div>
      <CardBody className="p-0">{children}</CardBody>
    </Card>
  );
}

function EmptyState({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="py-16 text-center">
      <Icon size={32} className="mx-auto mb-2 text-[var(--text-muted)] opacity-20" />
      <p className="text-sm text-[var(--text-muted)]">{text}</p>
    </div>
  );
}

function VitalCell({ val, unit, warn }: { val?: number | null; unit: string; warn?: (v: number) => boolean }) {
  if (!val) return <span className="text-[var(--text-faint)]">—</span>;
  const isWarn = warn?.(val);
  return <span className={cn('font-semibold', isWarn ? 'text-red-500' : 'text-[var(--text)]')}>{val}{unit}</span>;
}

function DelBtn({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button onClick={onClick} disabled={loading}
      className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-faint)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-40">
      {loading ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />}
    </button>
  );
}

function FormError({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-xs text-[var(--danger)] mb-4">
      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
      {getErrorMessage(error)}
    </div>
  );
}

// ── Analyse card (with inline result entry) ───────────────────────────────────

function AnalyseCard({ analyse: a, idx, onUpdate, onDelete, delLoading }: {
  analyse: Analyse; idx: number;
  onUpdate: (data: Record<string, string>) => void;
  onDelete: () => void; delLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [resultats, setResultats] = useState(a.resultats ?? '');
  const [interpretation, setInterpretation] = useState(a.interpretation ?? '');
  const [dateResultat, setDateResultat] = useState(a.dateResultat ? new Date(a.dateResultat).toISOString().slice(0, 10) : '');
  const [laboratoire, setLaboratoire] = useState(a.laboratoire ?? '');

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
      className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
          a.urgence ? 'bg-red-50 dark:bg-red-950/20 border border-red-200' : 'bg-purple-50 dark:bg-purple-950/20 border border-purple-200')}>
          {a.urgence ? <Zap size={12} className="text-red-500" /> : <FlaskConical size={12} className="text-purple-500" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[var(--text)]">{a.type}</p>
            {a.urgence && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/30 text-red-600 border border-red-200">URGENT</span>}
            {a.dateResultat
              ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200">Résultat disponible</span>
              : <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/30 text-amber-700 border border-amber-200">En attente</span>
            }
          </div>
          <p className="text-[10px] text-[var(--text-muted)]">Prescrit le {fmt(a.datePrescription)}{a.laboratoire && ` — ${a.laboratoire}`}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setOpen(!open)}
            className="text-[10px] px-2.5 py-1.5 rounded-lg bg-[var(--card-hover)] text-[var(--text-muted)] hover:bg-[var(--border)] transition-colors flex items-center gap-1">
            {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {a.dateResultat ? 'Voir résultat' : 'Saisir résultat'}
          </button>
          <DelBtn onClick={onDelete} loading={delLoading} />
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="px-4 pb-4 border-t border-[var(--border)] pt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Date résultat</label>
                  <input type="date" value={dateResultat} onChange={e => setDateResultat(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Laboratoire</label>
                  <input type="text" value={laboratoire} onChange={e => setLaboratoire(e.target.value)} className={inputCls} placeholder="Nom du labo" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Résultats</label>
                <textarea rows={3} value={resultats} onChange={e => setResultats(e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Ex: Hb: 12 g/dL, GB: 8500/mm³..." />
              </div>
              <div>
                <label className={labelCls}>Interprétation</label>
                <textarea rows={2} value={interpretation} onChange={e => setInterpretation(e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Conclusion du biologiste ou médecin" />
              </div>
              <Button size="sm" className="gap-1.5" onClick={() => {
                onUpdate({ dateResultat, laboratoire, resultats, interpretation });
                setOpen(false);
              }}>
                <CheckCircle2 size={13} /> Enregistrer le résultat
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Imagerie card ─────────────────────────────────────────────────────────────

function ImagerieCard({ imagerie: im, idx, onUpdate, onDelete, delLoading }: {
  imagerie: Imagerie; idx: number;
  onUpdate: (data: Record<string, string>) => void;
  onDelete: () => void; delLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [compteRendu, setCompteRendu] = useState(im.compteRendu ?? '');
  const [conclusion, setConclusion] = useState(im.conclusion ?? '');
  const [dateRealisation, setDateRealisation] = useState(im.dateRealisation ? new Date(im.dateRealisation).toISOString().slice(0, 10) : '');

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
      className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
          im.urgence ? 'bg-red-50 dark:bg-red-950/20 border border-red-200' : 'bg-cyan-50 dark:bg-cyan-950/20 border border-cyan-200')}>
          {im.urgence ? <Zap size={12} className="text-red-500" /> : <Scan size={12} className="text-cyan-500" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[var(--text)]">{im.type}</p>
            {im.urgence && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/30 text-red-600 border border-red-200">URGENT</span>}
            {im.dateRealisation
              ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200">Compte-rendu disponible</span>
              : <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/30 text-amber-700 border border-amber-200">En attente</span>
            }
          </div>
          <p className="text-[10px] text-[var(--text-muted)]">
            Prescrit le {fmt(im.datePrescription)}
            {im.indication && ` — ${im.indication}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setOpen(!open)}
            className="text-[10px] px-2.5 py-1.5 rounded-lg bg-[var(--card-hover)] text-[var(--text-muted)] hover:bg-[var(--border)] transition-colors flex items-center gap-1">
            {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {im.dateRealisation ? 'Voir CR' : 'Saisir CR'}
          </button>
          <DelBtn onClick={onDelete} loading={delLoading} />
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="px-4 pb-4 border-t border-[var(--border)] pt-3 space-y-3">
              <div>
                <label className={labelCls}>Date de réalisation</label>
                <input type="date" value={dateRealisation} onChange={e => setDateRealisation(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Compte-rendu</label>
                <textarea rows={4} value={compteRendu} onChange={e => setCompteRendu(e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Compte-rendu du radiologue..." />
              </div>
              <div>
                <label className={labelCls}>Conclusion</label>
                <input type="text" value={conclusion} onChange={e => setConclusion(e.target.value)} className={inputCls} placeholder="Conclusion courte" />
              </div>
              <Button size="sm" className="gap-1.5" onClick={() => {
                onUpdate({ dateRealisation, compteRendu, conclusion });
                setOpen(false);
              }}>
                <CheckCircle2 size={13} /> Enregistrer
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Add forms ──────────────────────────────────────────────────────────────────

function ConstanteForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const [form, setForm] = useState({ dateHeure: nowIso(), temperature: '', tensionSystolique: '', tensionDiastolique: '', frequenceCardiaque: '', frequenceRespiratoire: '', saturationO2: '', glycemie: '', poids: '', diurese: '', notes: '' });
  const up = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const fields: { key: string; label: string; unit: string; icon: React.ElementType }[] = [
    { key: 'temperature', label: 'Température', unit: '°C', icon: Thermometer },
    { key: 'tensionSystolique', label: 'TA systolique', unit: 'mmHg', icon: Activity },
    { key: 'tensionDiastolique', label: 'TA diastolique', unit: 'mmHg', icon: Activity },
    { key: 'frequenceCardiaque', label: 'Fréquence cardiaque', unit: 'bpm', icon: Heart },
    { key: 'frequenceRespiratoire', label: 'Fréquence respiratoire', unit: '/min', icon: Wind },
    { key: 'saturationO2', label: 'Saturation O₂', unit: '%', icon: Wind },
    { key: 'glycemie', label: 'Glycémie', unit: 'g/dL', icon: Droplets },
    { key: 'poids', label: 'Poids', unit: 'kg', icon: Scale },
    { key: 'diurese', label: 'Diurèse', unit: 'mL/24h', icon: Droplets },
  ];

  const submit = () => {
    const payload: Record<string, unknown> = { dateHeure: form.dateHeure };
    fields.forEach(f => { if (form[f.key as keyof typeof form]) payload[f.key] = Number(form[f.key as keyof typeof form]); });
    if (form.notes) payload.notes = form.notes;
    onSubmit(payload);
  };

  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}><Clock size={11} className="inline mr-1" />Date et heure *</label>
        <input type="datetime-local" value={form.dateHeure} onChange={e => up('dateHeure', e.target.value)} className={inputCls} />
      </div>
      <p className="text-xs text-[var(--text-muted)] font-semibold">Laissez vide les valeurs non mesurées</p>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(f => (
          <div key={f.key}>
            <label className={labelCls}><f.icon size={10} className="inline mr-1" />{f.label} <span className="text-[var(--text-faint)] font-normal">{f.unit}</span></label>
            <input type="number" step="0.1" value={form[f.key as keyof typeof form]} onChange={e => up(f.key, e.target.value)} className={inputCls} placeholder="—" />
          </div>
        ))}
      </div>
      <div>
        <label className={labelCls}>Notes</label>
        <textarea rows={2} value={form.notes} onChange={e => up('notes', e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Observations particulières..." />
      </div>
      <Button className="w-full gap-2" onClick={submit} loading={loading}><CheckCircle2 size={14} />Enregistrer les constantes</Button>
    </div>
  );
}

function PrescriptionForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const voies: { value: string; label: string }[] = [
    { value: 'ORALE', label: 'Orale (PO)' }, { value: 'INTRAVEINEUSE', label: 'Intraveineuse (IV)' },
    { value: 'INTRAMUSCULAIRE', label: 'Intramusculaire (IM)' }, { value: 'SOUS_CUTANEE', label: 'Sous-cutanée (SC)' },
    { value: 'RECTALE', label: 'Rectale' }, { value: 'TOPIQUE', label: 'Topique' },
    { value: 'INHALATION', label: 'Inhalation' }, { value: 'SUBLINGUALE', label: 'Sublinguale' },
    { value: 'NASALE', label: 'Nasale' }, { value: 'OPHTALMIQUE', label: 'Ophtalmique' },
  ];
  const [form, setForm] = useState({ medicament: '', dosage: '', voie: 'ORALE', frequence: '', dateDebut: new Date().toISOString().slice(0, 10), dateFin: '', notes: '' });
  const up = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Médicament *</label>
        <input type="text" value={form.medicament} onChange={e => up('medicament', e.target.value)} className={inputCls} placeholder="Ex: Amoxicilline, Paracétamol..." />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Dosage *</label>
          <input type="text" value={form.dosage} onChange={e => up('dosage', e.target.value)} className={inputCls} placeholder="Ex: 500mg, 1g..." />
        </div>
        <div>
          <label className={labelCls}>Voie *</label>
          <select value={form.voie} onChange={e => up('voie', e.target.value)} className={inputCls}>
            {voies.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className={labelCls}>Fréquence *</label>
        <input type="text" value={form.frequence} onChange={e => up('frequence', e.target.value)} className={inputCls} placeholder="Ex: 3×/jour, toutes les 8h, 1×/semaine..." />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Début *</label>
          <input type="date" value={form.dateDebut} onChange={e => up('dateDebut', e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Fin prévue</label>
          <input type="date" value={form.dateFin} onChange={e => up('dateFin', e.target.value)} className={inputCls} />
        </div>
      </div>
      <div>
        <label className={labelCls}>Notes</label>
        <textarea rows={2} value={form.notes} onChange={e => up('notes', e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Instructions particulières..." />
      </div>
      <Button className="w-full gap-2" loading={loading}
        onClick={() => { if (!form.medicament || !form.dosage || !form.frequence) return; onSubmit({ ...form, dateFin: form.dateFin || undefined }); }}>
        <Pill size={14} />Prescrire
      </Button>
    </div>
  );
}

function PerfusionForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const solutions = ['NaCl 0.9%', 'Glucose 5%', 'Glucose 10%', 'Ringer Lactate', 'Plasma Lyte', 'Mannitol 20%', 'Albumine 4%', 'Autre'];
  const [form, setForm] = useState({ solution: '', customSolution: '', volume: '', debit: '', voie: '', additifs: '', heureDebut: nowIso(), notes: '' });
  const up = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Solution *</label>
        <select value={form.solution} onChange={e => up('solution', e.target.value)} className={inputCls}>
          <option value="">Choisir...</option>
          {solutions.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {form.solution === 'Autre' && <input type="text" value={form.customSolution} onChange={e => up('customSolution', e.target.value)} className={cn(inputCls, 'mt-2')} placeholder="Préciser la solution..." />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Volume (mL) *</label>
          <input type="number" min={1} value={form.volume} onChange={e => up('volume', e.target.value)} className={inputCls} placeholder="500" />
        </div>
        <div>
          <label className={labelCls}>Débit (mL/h)</label>
          <input type="number" min={0} value={form.debit} onChange={e => up('debit', e.target.value)} className={inputCls} placeholder="125" />
        </div>
      </div>
      <div>
        <label className={labelCls}>Voie d&apos;abord</label>
        <input type="text" value={form.voie} onChange={e => up('voie', e.target.value)} className={inputCls} placeholder="Ex: IV périphérique bras droit" />
      </div>
      <div>
        <label className={labelCls}>Additifs</label>
        <input type="text" value={form.additifs} onChange={e => up('additifs', e.target.value)} className={inputCls} placeholder="Ex: KCl 2g, MgSO₄ 1g..." />
      </div>
      <div>
        <label className={labelCls}>Heure de début *</label>
        <input type="datetime-local" value={form.heureDebut} onChange={e => up('heureDebut', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Notes</label>
        <textarea rows={2} value={form.notes} onChange={e => up('notes', e.target.value)} className={cn(inputCls, 'resize-none')} />
      </div>
      <Button className="w-full gap-2" loading={loading} onClick={() => {
        const sol = form.solution === 'Autre' ? form.customSolution : form.solution;
        if (!sol || !form.volume) return;
        onSubmit({ solution: sol, volume: Number(form.volume), debit: form.debit ? Number(form.debit) : undefined, voie: form.voie || undefined, additifs: form.additifs || undefined, heureDebut: form.heureDebut, notes: form.notes || undefined });
      }}>
        <Droplets size={14} />Démarrer la perfusion
      </Button>
    </div>
  );
}

function AnalyseForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const TYPES_COMMUNS = ['NFS + Formule leucocytaire', 'CRP (Protéine C réactive)', 'Ionogramme sanguin', 'Fonction rénale (urée/créatinine)', 'Bilan hépatique (ASAT/ALAT/GGT)', 'Glycémie à jeun', 'Hémostase (TP/TCA)', 'Groupe sanguin + Rhésus', 'Hémocultures', 'ECBU', 'Bilan lipidique', 'Thyroïde (TSH)', 'Test paludisme (GE/TDR)', 'Autre'];
  const [form, setForm] = useState({ type: '', customType: '', datePrescription: new Date().toISOString().slice(0, 10), laboratoire: '', urgence: false });
  const up = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Type d&apos;analyse *</label>
        <select value={form.type} onChange={e => up('type', e.target.value)} className={inputCls}>
          <option value="">Choisir...</option>
          {TYPES_COMMUNS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        {form.type === 'Autre' && <input type="text" value={form.customType} onChange={e => up('customType', e.target.value)} className={cn(inputCls, 'mt-2')} placeholder="Préciser l'analyse..." />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Date de prescription *</label>
          <input type="date" value={form.datePrescription} onChange={e => up('datePrescription', e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Laboratoire</label>
          <input type="text" value={form.laboratoire} onChange={e => up('laboratoire', e.target.value)} className={inputCls} placeholder="Nom du laboratoire" />
        </div>
      </div>
      <label className="flex items-center gap-2.5 cursor-pointer">
        <input type="checkbox" checked={form.urgence} onChange={e => up('urgence', e.target.checked)} className="accent-red-500 w-4 h-4" />
        <span className="text-sm text-[var(--text)]">Analyse urgente</span>
        <Zap size={13} className="text-red-500" />
      </label>
      <Button className="w-full gap-2" loading={loading} onClick={() => {
        const t = form.type === 'Autre' ? form.customType : form.type;
        if (!t) return;
        onSubmit({ type: t, datePrescription: form.datePrescription, laboratoire: form.laboratoire || undefined, urgence: form.urgence });
      }}>
        <FlaskConical size={14} />Prescrire l&apos;analyse
      </Button>
    </div>
  );
}

function ImagerieForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const TYPES = ['Radiographie thorax', 'Radiographie abdomen sans préparation', 'Radiographie osseuse', 'Échographie abdominale', 'Échographie pelvienne', 'Échographie cardiaque (écho)', 'TDM crânien', 'TDM thoracique', 'TDM abdomino-pelvien', 'IRM cérébrale', 'IRM rachis', 'Scintigraphie', 'Autre'];
  const [form, setForm] = useState({ type: '', customType: '', indication: '', datePrescription: new Date().toISOString().slice(0, 10), urgence: false });
  const up = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Type d&apos;imagerie *</label>
        <select value={form.type} onChange={e => up('type', e.target.value)} className={inputCls}>
          <option value="">Choisir...</option>
          {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        {form.type === 'Autre' && <input type="text" value={form.customType} onChange={e => up('customType', e.target.value)} className={cn(inputCls, 'mt-2')} placeholder="Préciser..." />}
      </div>
      <div>
        <label className={labelCls}>Indication</label>
        <input type="text" value={form.indication} onChange={e => up('indication', e.target.value)} className={inputCls} placeholder="Ex: Suspicion pneumonie, traumatisme..." />
      </div>
      <div>
        <label className={labelCls}>Date de prescription *</label>
        <input type="date" value={form.datePrescription} onChange={e => up('datePrescription', e.target.value)} className={inputCls} />
      </div>
      <label className="flex items-center gap-2.5 cursor-pointer">
        <input type="checkbox" checked={form.urgence} onChange={e => up('urgence', e.target.checked)} className="accent-red-500 w-4 h-4" />
        <span className="text-sm text-[var(--text)]">Examen urgent</span>
        <Zap size={13} className="text-red-500" />
      </label>
      <Button className="w-full gap-2" loading={loading} onClick={() => {
        const t = form.type === 'Autre' ? form.customType : form.type;
        if (!t) return;
        onSubmit({ type: t, indication: form.indication || undefined, datePrescription: form.datePrescription, urgence: form.urgence });
      }}>
        <Scan size={14} />Prescrire l&apos;imagerie
      </Button>
    </div>
  );
}

function SoinForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const TYPES: { value: TypeActeSoin; label: string }[] = [
    { value: 'PANSEMENT', label: 'Pansement' }, { value: 'SONDAGE_URINAIRE', label: 'Sondage urinaire' },
    { value: 'SONDAGE_GASTRIQUE', label: 'Sondage gastrique' }, { value: 'ASPIRATION', label: 'Aspiration' },
    { value: 'INJECTION_IV', label: 'Injection IV' }, { value: 'INJECTION_IM', label: 'Injection IM' },
    { value: 'INJECTION_SC', label: 'Injection SC' }, { value: 'PONCTION_LOMBAIRE', label: 'Ponction lombaire' },
    { value: 'PONCTION_PLEURALE', label: 'Ponction pleurale' }, { value: 'PONCTION_PERITONEALE', label: 'Ponction péritonéale' },
    { value: 'SUTURE', label: 'Suture' }, { value: 'ABLATION_SUTURE', label: 'Ablation de sutures' },
    { value: 'TRANSFUSION', label: 'Transfusion' }, { value: 'OXYGENO_THERAPIE', label: 'Oxygénothérapie' },
    { value: 'KINESITHERAPIE', label: 'Kinésithérapie' }, { value: 'AUTRE', label: 'Autre' },
  ];
  const [form, setForm] = useState({ type: '' as TypeActeSoin | '', description: '', dateHeure: nowIso(), notes: '' });
  const up = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Type d&apos;acte *</label>
        <select value={form.type} onChange={e => up('type', e.target.value)} className={inputCls}>
          <option value="">Choisir...</option>
          {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <div>
        <label className={labelCls}>Description</label>
        <input type="text" value={form.description} onChange={e => up('description', e.target.value)} className={inputCls} placeholder="Détails de l'acte..." />
      </div>
      <div>
        <label className={labelCls}>Date et heure *</label>
        <input type="datetime-local" value={form.dateHeure} onChange={e => up('dateHeure', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Notes</label>
        <textarea rows={2} value={form.notes} onChange={e => up('notes', e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Tolérance, complications éventuelles..." />
      </div>
      <Button className="w-full gap-2" loading={loading} onClick={() => { if (!form.type) return; onSubmit({ type: form.type, description: form.description || undefined, dateHeure: form.dateHeure, notes: form.notes || undefined }); }}>
        <Scissors size={14} />Enregistrer l&apos;acte
      </Button>
    </div>
  );
}

function NoteForm({ onSubmit, loading, error }: { onSubmit: (d: any) => void; loading: boolean; error: Error | null }) {
  const TYPES: { value: TypeNoteEvolution; label: string; desc: string; color: string }[] = [
    { value: 'NOTE_MEDICALE', label: 'Note médicale', desc: 'Évolution clinique, décision thérapeutique', color: 'border-violet-400 bg-violet-50 dark:bg-violet-950/20 text-violet-700 dark:text-violet-400' },
    { value: 'TRANSMISSION_INFIRMIERE', label: 'Transmission infirmière', desc: 'Rapport de garde, observations infirmières', color: 'border-blue-400 bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400' },
    { value: 'OBSERVATION', label: 'Observation', desc: 'Observation clinique générale', color: 'border-slate-400 bg-slate-50 dark:bg-slate-950/10 text-slate-600 dark:text-slate-400' },
    { value: 'COMPTE_RENDU_SORTIE', label: 'Compte-rendu de sortie', desc: 'Résumé de l\'hospitalisation', color: 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400' },
  ];
  const [form, setForm] = useState({ type: '' as TypeNoteEvolution | '', dateHeure: nowIso(), contenu: '' });
  const up = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <FormError error={error} />
      <div>
        <label className={labelCls}>Type de note *</label>
        <div className="space-y-2">
          {TYPES.map(t => (
            <label key={t.value} className={cn('flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all',
              form.type === t.value ? t.color : 'border-[var(--border)] hover:border-[var(--border-hover)] bg-[var(--card-hover)]')}>
              <input type="radio" value={t.value} checked={form.type === t.value} onChange={e => up('type', e.target.value)} className="accent-[var(--primary)] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold">{t.label}</p>
                <p className="text-[10px] opacity-60">{t.desc}</p>
              </div>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className={labelCls}>Date et heure *</label>
        <input type="datetime-local" value={form.dateHeure} onChange={e => up('dateHeure', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Contenu *</label>
        <textarea rows={6} value={form.contenu} onChange={e => up('contenu', e.target.value)} className={cn(inputCls, 'resize-none')} placeholder="Rédigez la note d'évolution..." />
      </div>
      <Button className="w-full gap-2" loading={loading} onClick={() => { if (!form.type || !form.contenu.trim()) return; onSubmit({ type: form.type, dateHeure: form.dateHeure, contenu: form.contenu }); }}>
        <FileText size={14} />Enregistrer la note
      </Button>
    </div>
  );
}
