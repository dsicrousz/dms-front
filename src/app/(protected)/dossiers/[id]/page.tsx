'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { formatDate, formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  Plus, ArrowLeft, Calendar, Stethoscope, Trash2, AlertTriangle,
  GraduationCap, Briefcase, Globe, Hash, User, Phone, Mail,
  MapPin, HeartPulse, Activity, ChevronRight, Clock, FileText,
  Shield, Droplets, ChevronLeft,
  BedDouble, Upload, Download, X, Building2, Eye,
  GitCommitHorizontal, SmilePlus, FlaskConical, FileDown,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface DossierDetail {
  id: number;
  ncs?: string | null;
  prenomEtudiant?: string | null;
  nomEtudiant?: string | null;
  genreEtudiant?: string | null;
  dateNaissanceEtudiant?: string | null;
  cniEtudiant?: string | null;
  formation?: string | null;
  patient?: {
    id: number; nom: string; prenom: string; type: string;
    sexe?: string; dateNaissance?: string; nin?: string;
    email?: string; telephone?: string; adresse?: string;
    fonction?: string; departement?: string; profession?: string;
  } | null;
  groupeSanguin?: string | null;
  apte: boolean;
  antecedentsMedicaux: string[];
  allergies: string[];
  observations?: string | null;
  consultations: ConsultationRow[];
  createdAt: string;
}

interface ConsultationRow {
  id: number;
  date: string;
  type?: string;
  plaintes?: string;
  diagnostic?: string;
  codePathologie?: string | null;
  categoriePathologie?: string | null;
  utilisateur?: { id: number; nom: string; prenom: string; role?: string } | null;
}

interface Hospitalisation {
  id: number;
  dossierId: number;
  motif: string;
  structure: string;
  statut?: string;
  dateEntree: string;
  dateSortie?: string | null;
  notes?: string | null;
  createdAt: string;
}

interface DocumentPatient {
  id: number;
  dossierId: number;
  type: string;
  nom: string;
  mimeType: string;
  taille: number;
  notes?: string | null;
  createdAt: string;
}

interface TimelineEvent {
  type: 'CONSULTATION' | 'HOSPITALISATION' | 'PRESCRIPTION';
  date: string;
  data: any;
}

const CONSULT_TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string; border: string }> = {
  MEDICALE: { label: 'Médicale', icon: Stethoscope, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800/30' },
  DENTAIRE: { label: 'Dentaire', icon: FlaskConical, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-100 dark:bg-violet-950/30', border: 'border-violet-200 dark:border-violet-800/30' },
  PSYCHO_SOCIALE: { label: 'Psycho-sociale', icon: SmilePlus, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/30' },
};

const TYPE_DOC_LABELS: Record<string, { label: string; color: string }> = {
  ANALYSE: { label: 'Analyse', color: 'bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400' },
  RADIO: { label: 'Radiologie', color: 'bg-violet-100 text-violet-700 dark:bg-violet-950/30 dark:text-violet-400' },
  CERTIFICAT: { label: 'Certificat', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' },
  COMPTE_RENDU: { label: 'Compte-rendu', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400' },
  AUTRE: { label: 'Autre', color: 'bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-400' },
};

type TabId = 'infos' | 'consultations' | 'hospitalisations' | 'chronologie' | 'documents';
const CONSULT_PER_PAGE = 8;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DossierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const canEdit = user?.role !== 'USER';

  const [activeTab, setActiveTab] = useState<TabId>('consultations');
  const [openDelete, setOpenDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [consultTypeFilter, setConsultTypeFilter] = useState<string>('');
  const [consultPage, setConsultPage] = useState(1);

  // ── Hospitalisations ────────────────────────────────────────────────────────
  const [hospModalOpen, setHospModalOpen] = useState(false);
  const [hospForm, setHospForm] = useState({ motif: '', structure: '', dateEntree: '', dateSortie: '', notes: '' });

  const { data: hospitalisations = [], refetch: refetchHosp } = useQuery<Hospitalisation[]>({
    queryKey: ['hospitalisations', id],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${id}/hospitalisations`);
      return res.data?.data ?? res.data;
    },
  });

  const addHospMutation = useMutation({
    mutationFn: (data: typeof hospForm) => api.post(`/dossiers/${id}/hospitalisations`, {
      motif: data.motif, structure: data.structure,
      dateEntree: data.dateEntree,
      dateSortie: data.dateSortie || undefined,
      notes: data.notes || undefined,
    }),
    onSuccess: () => { refetchHosp(); setHospModalOpen(false); setHospForm({ motif: '', structure: '', dateEntree: '', dateSortie: '', notes: '' }); },
  });

  const deleteHospMutation = useMutation({
    mutationFn: (hospId: number) => api.delete(`/dossiers/${id}/hospitalisations/${hospId}`),
    onSuccess: () => refetchHosp(),
  });

  // ── Documents ───────────────────────────────────────────────────────────────
  const [docUploading, setDocUploading] = useState(false);
  const [docUploadError, setDocUploadError] = useState('');
  const [docType, setDocType] = useState('ANALYSE');
  const [docNom, setDocNom] = useState('');
  const [docNotes, setDocNotes] = useState('');

  const { data: documents = [], refetch: refetchDocs } = useQuery<DocumentPatient[]>({
    queryKey: ['documents', id],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${id}/documents`);
      return res.data?.data ?? res.data;
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: number) => api.delete(`/dossiers/${id}/documents/${docId}`),
    onSuccess: () => refetchDocs(),
  });

  // ── Timeline ────────────────────────────────────────────────────────────────
  const { data: timeline, isLoading: timelineLoading } = useQuery({
    queryKey: ['timeline', id],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${id}/timeline`);
      return (res.data?.data ?? res.data) as { events: TimelineEvent[]; totaux: { consultations: number; hospitalisations: number; prescriptions: number } };
    },
    enabled: activeTab === 'chronologie',
  });

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocUploading(true);
    setDocUploadError('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await api.post(`/dossiers/${id}/documents`, {
        type: docType, nom: docNom || file.name,
        fichier: base64, mimeType: file.type, taille: file.size,
        notes: docNotes || undefined,
      });
      await refetchDocs();
      setDocNom(''); setDocNotes('');
      e.target.value = '';
    } catch (err) {
      setDocUploadError(getErrorMessage(err));
    } finally {
      setDocUploading(false);
    }
  }

  async function handleDocView(docId: number) {
    const res = await api.get(`/dossiers/${id}/documents/${docId}`);
    const doc = res.data?.data ?? res.data;
    const a = document.createElement('a');
    a.href = `data:${doc.mimeType};base64,${doc.fichier}`; a.download = doc.nom; a.click();
  }

  const { data: dossier, isLoading } = useQuery({
    queryKey: ['dossier', id],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${id}`);
      return (res.data.data ?? res.data) as DossierDetail;
    },
  });

  const deleteDossier = useMutation({
    mutationFn: () => api.delete(`/dossiers/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['patients-dossiers'] }); router.push('/patients'); },
    onError: (err) => setDeleteError(getErrorMessage(err)),
  });

  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  async function handleGenerateDossierPdf() {
    setPdfLoading(true);
    setPdfError('');
    try {
      const exportRes = await api.get(`/dossiers/${id}/export`);
      const exportData = exportRes.data?.data ?? exportRes.data;
      const aiRes = await fetch('/api/ai/dossier-medical', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportData),
      });
      if (!aiRes.ok) {
        const err = await aiRes.json();
        throw new Error(err.error ?? 'Erreur IA');
      }
      const { html } = await aiRes.json();
      const printWindow = window.open('', '_blank');
      if (!printWindow) throw new Error('Popup bloquée — autorisez les popups pour ce site');
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
    } catch (err: any) {
      setPdfError(err?.message ?? 'Erreur lors de la génération du dossier');
    } finally {
      setPdfLoading(false);
    }
  }

  // Consultations — filter + pagination (hooks must be before early returns)
  const allConsultations = dossier?.consultations ?? [];
  const filteredConsults = useMemo(
    () => consultTypeFilter ? allConsultations.filter(c => c.type === consultTypeFilter) : allConsultations,
    [allConsultations, consultTypeFilter],
  );
  const consultTotalPages = Math.max(1, Math.ceil(filteredConsults.length / CONSULT_PER_PAGE));
  const consultSafeP = Math.min(consultPage, consultTotalPages);
  const paginatedConsults = filteredConsults.slice((consultSafeP - 1) * CONSULT_PER_PAGE, consultSafeP * CONSULT_PER_PAGE);
  const lastConsultDate = allConsultations.length > 0 ? allConsultations[0]?.date : null;

  if (isLoading) return <><Header title="Dossier" /><PageSpinner /></>;
  if (!dossier) return <><Header title="Dossier" /><div className="flex-1 flex items-center justify-center text-[var(--text-muted)]">Dossier introuvable</div></>;

  // Identity
  const isEtudiant = !!dossier.ncs;
  const prenom = isEtudiant ? (dossier.prenomEtudiant ?? '') : (dossier.patient?.prenom ?? '');
  const nom = isEtudiant ? (dossier.nomEtudiant ?? '') : (dossier.patient?.nom ?? '');
  const hasName = prenom || nom;
  const displayName = hasName ? `${prenom} ${nom}`.trim() : isEtudiant ? `NCS: ${dossier.ncs}` : 'Patient inconnu';
  const initials = hasName ? `${prenom[0] ?? '?'}${nom[0] ?? '?'}`.toUpperCase() : '#';
  const genre = isEtudiant ? dossier.genreEtudiant : dossier.patient?.sexe;
  const genreLabel = genre === 'M' || genre === 'MASCULIN' ? 'Masculin' : genre === 'F' || genre === 'FEMININ' ? 'Féminin' : genre ?? '—';
  const dateNaissStr = isEtudiant ? dossier.dateNaissanceEtudiant : dossier.patient?.dateNaissance;
  const TypeIcon = isEtudiant ? GraduationCap : dossier.patient?.type === 'PERSONNEL' ? Briefcase : Globe;
  const typeLabel = isEtudiant ? 'Étudiant' : dossier.patient?.type === 'PERSONNEL' ? 'Personnel' : 'Externe';
  const typeBadge = isEtudiant
    ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300'
    : dossier.patient?.type === 'PERSONNEL'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';

  const TABS: { id: TabId; label: string; count?: number }[] = [
    { id: 'infos', label: 'Infos médicales' },
    { id: 'consultations', label: 'Consultations', count: allConsultations.length },
    { id: 'hospitalisations', label: 'Hospitalisations', count: hospitalisations.length },
    { id: 'chronologie', label: 'Chronologie' },
    { id: 'documents', label: 'Documents', count: documents.length },
  ];

  return (
    <>
      <Header
        title={displayName}
        subtitle={`Dossier #${id}`}
        breadcrumbs={[{ label: 'Patients', href: '/patients' }, { label: displayName }]}
      />
      <div className="flex-1 p-6 lg:p-8 space-y-6 overflow-y-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex items-center justify-between gap-3 flex-wrap">
          <Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft size={16} /> Retour</Button>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              onClick={handleGenerateDossierPdf}
              disabled={pdfLoading}
              className="gap-1.5"
            >
              <FileDown size={14} />
              {pdfLoading ? 'Génération en cours…' : 'Dossier médical (PDF)'}
            </Button>
            {isSuperAdmin && <Button variant="danger" size="sm" onClick={() => { setDeleteError(''); setOpenDelete(true); }}><Trash2 size={14} /> Supprimer le dossier</Button>}
          </div>
        </motion.div>
        {pdfError && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />{pdfError}
          </motion.div>
        )}

        {/* ── Quick stats ────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.03 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <DossierStatCard icon={Stethoscope} label="Consultations" value={allConsultations.length} color="blue" />
          <DossierStatCard icon={Shield} label="Aptitude" value={dossier.apte ? 'Apte' : 'Inapte'} color={dossier.apte ? 'emerald' : 'red'} />
          <DossierStatCard icon={Droplets} label="Groupe sanguin" value={dossier.groupeSanguin ?? '—'} color="violet" />
          <DossierStatCard icon={Clock} label="Dernière consultation" value={lastConsultDate ? formatDate(lastConsultDate) : '—'} color="amber" />
        </motion.div>

        {/* ── Identity strip ─────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card>
            <CardBody className="p-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-500/25 shrink-0">{initials}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-[var(--text)]">{displayName}</h2>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${typeBadge}`}><TypeIcon size={11} /> {typeLabel}</span>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${dossier.apte ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}><Activity size={10} /> {dossier.apte ? 'Apte' : 'Inapte'}</span>
                  </div>
                  <p className="text-sm text-[var(--text-muted)] mt-0.5">Dossier <span className="font-mono font-semibold">#{dossier.id}</span> · Créé le {formatDate(dossier.createdAt)}</p>
                </div>
              </div>
            </CardBody>
          </Card>
        </motion.div>

        {/* ── Tab navigation ────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}>
          <div className="flex items-center gap-1 bg-[var(--card)] rounded-xl border border-[var(--border)] p-1.5 overflow-x-auto">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap',
                  activeTab === tab.id
                    ? 'bg-[var(--primary)] text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]',
                )}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-bold', activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-[var(--card-hover)] text-[var(--text-muted)]')}>{tab.count}</span>
                )}
              </button>
            ))}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {/* ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'infos' && (
            <motion.div key="infos" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">

              {/* ── Identité / Coordonnées ── */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white shadow-sm"><User size={15} /></div>
                    <CardTitle>Informations personnelles</CardTitle>
                  </div>
                </CardHeader>
                <CardBody className="p-6 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {isEtudiant && dossier.ncs && <InfoField icon={Hash} label="NCS" value={dossier.ncs} mono />}
                    {!isEtudiant && dossier.patient?.nin && <InfoField icon={Hash} label="NIN" value={dossier.patient.nin} mono />}
                    {isEtudiant && dossier.cniEtudiant && <InfoField icon={Hash} label="CNI" value={dossier.cniEtudiant} mono />}
                    {genreLabel !== '—' && <InfoField icon={User} label="Genre" value={genreLabel} />}
                    {dateNaissStr && <InfoField icon={Calendar} label="Date de naissance" value={formatDate(dateNaissStr)} />}
                    {dossier.patient?.telephone && <InfoField icon={Phone} label="Téléphone" value={dossier.patient.telephone} />}
                    {dossier.patient?.email && <InfoField icon={Mail} label="Email" value={dossier.patient.email} />}
                    {dossier.patient?.adresse && <InfoField icon={MapPin} label="Adresse" value={dossier.patient.adresse} />}
                    {dossier.patient?.fonction && <InfoField icon={Briefcase} label="Fonction" value={`${dossier.patient.fonction}${dossier.patient.departement ? ' · ' + dossier.patient.departement : ''}`} />}
                    {dossier.patient?.profession && <InfoField icon={Briefcase} label="Profession" value={dossier.patient.profession} />}
                  </div>
                  {isEtudiant && dossier.formation && (
                    <div className="pt-4 border-t border-[var(--border)]">
                      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <GraduationCap size={13} className="text-violet-500" /> Formation
                      </p>
                      <p className="text-sm font-medium text-[var(--text)] leading-relaxed">{dossier.formation}</p>
                    </div>
                  )}
                </CardBody>
              </Card>

              {/* ── Données médicales ── */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm"><HeartPulse size={15} /></div>
                    <CardTitle>Données médicales</CardTitle>
                  </div>
                </CardHeader>
                <CardBody className="p-6 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <InfoField icon={Droplets} label="Groupe sanguin" value={dossier.groupeSanguin ?? '—'} />
                    <InfoField icon={Activity} label="Aptitude" value={dossier.apte ? 'Apte' : 'Inapte'} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border)]">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">Antécédents médicaux</p>
                      {dossier.antecedentsMedicaux.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {dossier.antecedentsMedicaux.map((a, i) => (
                            <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 font-medium">{a}</span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-[var(--text-faint)] italic">Aucun antécédent enregistré</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">Allergies</p>
                      {dossier.allergies.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {dossier.allergies.map((a, i) => (
                            <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 font-medium">{a}</span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-[var(--text-faint)] italic">Aucune allergie enregistrée</p>
                      )}
                    </div>
                  </div>

                  {dossier.observations && (
                    <div className="pt-4 border-t border-[var(--border)]">
                      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <FileText size={13} /> Observations
                      </p>
                      <p className="text-sm text-[var(--text)] leading-relaxed whitespace-pre-wrap">{dossier.observations}</p>
                    </div>
                  )}
                </CardBody>
              </Card>

            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'consultations' && (
            <motion.div key="consultations" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-sm"><Stethoscope size={15} /></div>
                      <CardTitle>Consultations</CardTitle>
                    </div>
                    <Button size="sm" onClick={() => router.push(`/consultations/nouveau?dossierId=${id}`)}><Plus size={16} /> Nouvelle consultation</Button>
                  </div>
                  {/* Type filter chips */}
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <button
                      onClick={() => { setConsultTypeFilter(''); setConsultPage(1); }}
                      className={cn('text-xs px-3 py-1.5 rounded-full font-semibold transition-all border', consultTypeFilter === '' ? 'bg-[var(--primary)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}
                    >
                      Toutes ({allConsultations.length})
                    </button>
                    {Object.entries(CONSULT_TYPE_CONFIG).map(([key, cfg]) => {
                      const Icon = cfg.icon;
                      const count = allConsultations.filter(c => c.type === key).length;
                      if (count === 0) return null;
                      return (
                        <button
                          key={key}
                          onClick={() => { setConsultTypeFilter(key); setConsultPage(1); }}
                          className={cn('flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-semibold transition-all border',
                            consultTypeFilter === key ? `${cfg.bg} ${cfg.color} ${cfg.border}` : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]',
                          )}
                        >
                          <Icon size={11} /> {cfg.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                </CardHeader>
                <CardBody className="p-0">
                  {!filteredConsults.length ? (
                    <div className="text-center py-14 text-[var(--text-muted)]">
                      <Stethoscope size={32} className="mx-auto mb-3 opacity-30" />
                      <p className="text-sm font-medium">{consultTypeFilter ? `Aucune consultation ${CONSULT_TYPE_CONFIG[consultTypeFilter]?.label ?? ''}` : 'Aucune consultation enregistrée'}</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {paginatedConsults.map((c, idx) => {
                        const plainPlainte = c.plaintes ? c.plaintes.replace(/<[^>]*>/g, '').trim() : '';
                        const plainDiag = c.diagnostic ? c.diagnostic.replace(/<[^>]*>/g, '').trim() : '';
                        const typeCfg = c.type ? CONSULT_TYPE_CONFIG[c.type] : null;
                        const auteurName = c.utilisateur ? `${c.utilisateur.prenom} ${c.utilisateur.nom}` : null;
                        return (
                          <motion.div
                            key={c.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: idx * 0.03 }}
                            className="px-6 py-4 hover:bg-[var(--card-hover)] cursor-pointer flex items-center justify-between transition-colors group"
                            onClick={() => router.push(`/consultations/${c.id}`)}
                          >
                            <div className="flex items-center gap-3">
                              <div className={cn('w-9 h-9 rounded-xl border flex items-center justify-center shrink-0', typeCfg ? `${typeCfg.bg} ${typeCfg.border}` : 'bg-[var(--primary-bg)] border-[var(--primary-border)]')}>
                                {typeCfg ? <typeCfg.icon size={14} className={typeCfg.color} /> : <Calendar size={14} className="text-[var(--primary)]" />}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-sm text-[var(--text)] truncate max-w-xs">{plainPlainte || 'Consultation'}</p>
                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                  <span className="text-xs text-[var(--text-muted)]">{formatDateTime(c.date)}</span>
                                  {auteurName && <span className="text-xs text-[var(--text-faint)] flex items-center gap-1"><User size={9} />{auteurName}</span>}
                                  {c.codePathologie && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/30">{c.codePathologie}</span>}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              {plainDiag && (
                                <span className="text-xs text-[var(--text-muted)] hidden sm:block max-w-48 truncate bg-[var(--card-hover)] px-2 py-0.5 rounded">
                                  <Stethoscope size={10} className="inline mr-1 text-[var(--text-faint)]" />{plainDiag}
                                </span>
                              )}
                              <ChevronRight size={16} className="text-[var(--text-faint)] group-hover:text-[var(--primary)] transition-colors" />
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                  {filteredConsults.length > CONSULT_PER_PAGE && (
                    <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                      <p className="text-xs text-[var(--text-muted)]">{(consultSafeP - 1) * CONSULT_PER_PAGE + 1}–{Math.min(consultSafeP * CONSULT_PER_PAGE, filteredConsults.length)} sur {filteredConsults.length}</p>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setConsultPage(Math.max(1, consultSafeP - 1))} disabled={consultSafeP <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                        {Array.from({ length: Math.min(consultTotalPages, 5) }, (_, i) => {
                          let pn: number;
                          if (consultTotalPages <= 5) pn = i + 1; else if (consultSafeP <= 3) pn = i + 1; else if (consultSafeP >= consultTotalPages - 2) pn = consultTotalPages - 4 + i; else pn = consultSafeP - 2 + i;
                          return <button key={pn} onClick={() => setConsultPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === consultSafeP ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                        })}
                        <button onClick={() => setConsultPage(Math.min(consultTotalPages, consultSafeP + 1))} disabled={consultSafeP >= consultTotalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                      </div>
                    </div>
                  )}
                </CardBody>
              </Card>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'hospitalisations' && (
            <motion.div key="hospitalisations" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-sm"><BedDouble size={15} /></div>
                      <CardTitle>Hospitalisations</CardTitle>
                      <span className="text-xs bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 px-2.5 py-1 rounded-full font-semibold border border-rose-200 dark:border-rose-800/30">{hospitalisations.length}</span>
                    </div>
                    {canEdit && (
                      <Button size="sm" onClick={() => { setHospForm({ motif: '', structure: '', dateEntree: '', dateSortie: '', notes: '' }); setHospModalOpen(true); }}>
                        <Plus size={14} /> Ajouter
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardBody className="p-0">
                  {hospitalisations.length === 0 ? (
                    <div className="text-center py-10 text-[var(--text-muted)]"><BedDouble size={28} className="mx-auto mb-2 opacity-30" /><p className="text-sm">Aucune hospitalisation enregistrée</p></div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {hospitalisations.map((h, idx) => {
                        const nuits = h.dateSortie ? Math.max(0, Math.round((new Date(h.dateSortie).getTime() - new Date(h.dateEntree).getTime()) / 86400000)) : null;
                        const enCours = !h.dateSortie;
                        return (
                          <motion.div key={h.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.04 }}
                            className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[var(--card-hover)] transition-colors">
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/30 flex items-center justify-center shrink-0 mt-0.5"><Building2 size={14} className="text-rose-500" /></div>
                              <div>
                                <p className="text-sm font-semibold text-[var(--text)]">{h.motif}</p>
                                <p className="text-xs text-[var(--text-muted)] mt-0.5">{h.structure}</p>
                                <div className="flex items-center gap-3 mt-1.5 text-xs text-[var(--text-faint)] flex-wrap">
                                  <span className="flex items-center gap-1"><Calendar size={10} />Entrée : {formatDate(h.dateEntree)}</span>
                                  {h.dateSortie && <span className="flex items-center gap-1"><Calendar size={10} />Sortie : {formatDate(h.dateSortie)}</span>}
                                  {nuits !== null && <span className="px-1.5 py-0.5 rounded bg-[var(--card-hover)] border border-[var(--border)]">{nuits} nuit{nuits > 1 ? 's' : ''}</span>}
                                  {enCours && <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/30 font-semibold">En cours</span>}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                              <button onClick={() => router.push(`/hospitalisations/${h.id}`)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--primary)] bg-[var(--primary)]/8 hover:bg-[var(--primary)]/15 transition-colors">
                                <Eye size={11} /> Dossier
                              </button>
                              {canEdit && (
                                <button onClick={() => { if (confirm('Supprimer cette hospitalisation ?')) deleteHospMutation.mutate(h.id); }}
                                  className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors">
                                  <X size={13} />
                                </button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </CardBody>
              </Card>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'chronologie' && (
            <motion.div key="chronologie" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm"><GitCommitHorizontal size={15} /></div>
                    <CardTitle>Chronologie médicale</CardTitle>
                    {timeline && (
                      <div className="flex items-center gap-2 ml-2">
                        <span className="text-xs text-[var(--text-faint)]">{timeline.totaux.consultations} consultations · {timeline.totaux.hospitalisations} hospitalisations · {timeline.totaux.prescriptions} prescriptions</span>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardBody className="p-6">
                  {timelineLoading ? (
                    <div className="flex items-center justify-center py-12"><span className="w-6 h-6 border-2 border-[var(--primary)]/30 border-t-[var(--primary)] rounded-full animate-spin" /></div>
                  ) : !timeline?.events.length ? (
                    <div className="text-center py-10 text-[var(--text-muted)]"><GitCommitHorizontal size={28} className="mx-auto mb-2 opacity-30" /><p className="text-sm">Aucun événement médical enregistré</p></div>
                  ) : (
                    <div className="space-y-0">
                      {timeline.events.map((ev, idx) => {
                        const isLast = idx === timeline.events.length - 1;
                        if (ev.type === 'CONSULTATION') {
                          const c = ev.data;
                          const typeCfg = c.type ? CONSULT_TYPE_CONFIG[c.type] : null;
                          const TypeIcon2 = typeCfg?.icon ?? Stethoscope;
                          const auteur = c.utilisateur ? `Dr. ${c.utilisateur.prenom} ${c.utilisateur.nom}` : null;
                          const plainte = c.plaintes ? c.plaintes.replace(/<[^>]*>/g, '').trim() : '';
                          return (
                            <div key={`c-${c.id}`} className="relative flex gap-4 pb-5 cursor-pointer group" onClick={() => router.push(`/consultations/${c.id}`)}>
                              {!isLast && <div className="absolute left-[15px] top-[36px] bottom-0 w-0.5 bg-[var(--border)]" />}
                              <div className={cn('w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0 z-10 border-2 border-[var(--card)] shadow-sm', typeCfg ? typeCfg.bg : 'bg-blue-500')}>
                                <TypeIcon2 size={13} className={typeCfg?.color ?? 'text-white'} />
                              </div>
                              <div className="flex-1 rounded-xl border border-[var(--border)] p-3.5 hover:border-[var(--primary)]/30 hover:shadow-sm transition-all">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="text-xs font-semibold text-[var(--primary)]">Consultation</span>
                                    {typeCfg && <span className={cn('ml-2 text-[10px] px-2 py-0.5 rounded-full font-semibold', typeCfg.bg, typeCfg.color)}>{typeCfg.label}</span>}
                                    <p className="text-sm font-bold text-[var(--text)] mt-0.5">{plainte || 'Consultation médicale'}</p>
                                    {c.diagnostic && <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">{c.diagnostic.replace(/<[^>]*>/g, '').trim()}</p>}
                                    {auteur && <p className="text-xs text-[var(--text-faint)] mt-1 flex items-center gap-1"><User size={9} />{auteur}</p>}
                                    {c.codePathologie && <span className="inline-block mt-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400">{c.codePathologie}</span>}
                                  </div>
                                  <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap flex items-center gap-1 shrink-0"><Clock size={9} />{formatDate(c.date)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        if (ev.type === 'HOSPITALISATION') {
                          const h = ev.data;
                          return (
                            <div key={`h-${h.id}`} className="relative flex gap-4 pb-5 cursor-pointer group" onClick={() => router.push(`/hospitalisations/${h.id}`)}>
                              {!isLast && <div className="absolute left-[15px] top-[36px] bottom-0 w-0.5 bg-[var(--border)]" />}
                              <div className="w-8 h-8 rounded-full bg-rose-500 flex items-center justify-center text-white shrink-0 z-10 border-2 border-[var(--card)] shadow-sm"><BedDouble size={13} /></div>
                              <div className="flex-1 rounded-xl border border-[var(--border)] p-3.5 hover:border-rose-300/50 hover:shadow-sm transition-all">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="text-xs font-semibold text-rose-500">Hospitalisation</span>
                                    {!h.dateSortie && <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">En cours</span>}
                                    <p className="text-sm font-bold text-[var(--text)] mt-0.5">{h.motif}</p>
                                    <p className="text-xs text-[var(--text-muted)]">{h.structure}</p>
                                    {h.diagnostic && <p className="text-xs text-[var(--text-faint)] mt-0.5 line-clamp-1">{h.diagnostic}</p>}
                                  </div>
                                  <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap flex items-center gap-1 shrink-0"><Clock size={9} />{formatDate(h.dateEntree)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        if (ev.type === 'PRESCRIPTION') {
                          const p = ev.data;
                          const statutColor = p.statut === 'DELIVREE' ? 'text-emerald-600' : p.statut === 'ANNULEE' ? 'text-red-500' : 'text-amber-600';
                          return (
                            <div key={`p-${p.id}`} className="relative flex gap-4 pb-5">
                              {!isLast && <div className="absolute left-[15px] top-[36px] bottom-0 w-0.5 bg-[var(--border)]" />}
                              <div className="w-8 h-8 rounded-full bg-violet-500 flex items-center justify-center text-white shrink-0 z-10 border-2 border-[var(--card)] shadow-sm"><FileText size={13} /></div>
                              <div className="flex-1 rounded-xl border border-[var(--border)] p-3.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="text-xs font-semibold text-violet-500">Prescription</span>
                                    {p.estUrgente && <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400">Urgente</span>}
                                    <p className="text-sm font-bold text-[var(--text)] mt-0.5 font-mono">{p.numero}</p>
                                    <p className={cn('text-xs mt-0.5', statutColor)}>{p.statut}</p>
                                  </div>
                                  <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap flex items-center gap-1 shrink-0"><Clock size={9} />{formatDate(p.datePrescription)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}
                </CardBody>
              </Card>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'documents' && (
            <motion.div key="documents" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-sm"><FileText size={15} /></div>
                    <CardTitle>Documents & Examens</CardTitle>
                    <span className="text-xs bg-cyan-50 dark:bg-cyan-950/20 text-cyan-600 dark:text-cyan-400 px-2.5 py-1 rounded-full font-semibold border border-cyan-200 dark:border-cyan-800/30">{documents.length}</span>
                  </div>
                </CardHeader>
                <CardBody className="p-5 space-y-4">
                  {canEdit && (
                    <div className="p-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--card-hover)] space-y-3">
                      <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Ajouter un document</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-[var(--text-faint)] mb-1 block">Type</label>
                          <select value={docType} onChange={e => setDocType(e.target.value)} className="w-full text-sm rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20">
                            {Object.entries(TYPE_DOC_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-[var(--text-faint)] mb-1 block">Nom du document (optionnel)</label>
                          <input value={docNom} onChange={e => setDocNom(e.target.value)} placeholder="Ex: Analyse sanguine mai 2026" className="w-full text-sm rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 placeholder:text-[var(--text-faint)]" />
                        </div>
                      </div>
                      <label className={cn('flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-all border', docUploading ? 'opacity-50 cursor-not-allowed border-[var(--border)] text-[var(--text-muted)]' : 'border-[var(--primary)]/30 text-[var(--primary)] hover:bg-[var(--primary)]/5 bg-[var(--primary)]/5')}>
                        {docUploading ? <><span className="w-4 h-4 border-2 border-[var(--primary)]/30 border-t-[var(--primary)] rounded-full animate-spin" /> Chargement…</> : <><Upload size={14} /> Choisir un fichier (PDF, image — max 10 Mo)</>}
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp" className="hidden" disabled={docUploading} onChange={handleFileUpload} />
                      </label>
                      {docUploadError && <p className="text-xs text-red-500 flex items-center gap-1"><AlertTriangle size={12} /> {docUploadError}</p>}
                    </div>
                  )}
                  {documents.length === 0 ? (
                    <div className="text-center py-8 text-[var(--text-muted)]"><FileText size={24} className="mx-auto mb-2 opacity-30" /><p className="text-sm">Aucun document enregistré</p></div>
                  ) : (
                    <div className="space-y-2">
                      {documents.map((doc, idx) => {
                        const td = TYPE_DOC_LABELS[doc.type] ?? TYPE_DOC_LABELS.AUTRE;
                        const sizeKb = Math.round(doc.taille / 1024);
                        return (
                          <motion.div key={doc.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.04 }}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] hover:bg-[var(--card-hover)] transition-colors">
                            <div className="flex items-center gap-3">
                              <div className={cn('px-2 py-0.5 rounded text-[10px] font-bold shrink-0', td.color)}>{td.label}</div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[var(--text)] truncate">{doc.nom}</p>
                                <p className="text-xs text-[var(--text-faint)]">{sizeKb} Ko · {formatDate(doc.createdAt)}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button onClick={() => handleDocView(doc.id)} className="flex items-center gap-1 text-xs text-[var(--primary)] bg-[var(--primary)]/5 hover:bg-[var(--primary)]/10 px-2 py-1 rounded-lg transition-colors font-medium"><Download size={11} /> Télécharger</button>
                              {canEdit && <button onClick={() => { if (confirm('Supprimer ce document ?')) deleteDocMutation.mutate(doc.id); }} className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"><X size={13} /></button>}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </CardBody>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Hospitalisation modal ──────────────────────────────────────────────── */}
      <Modal open={hospModalOpen} onClose={() => setHospModalOpen(false)} title="Ajouter une hospitalisation" size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            <div><label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Motif *</label><input value={hospForm.motif} onChange={e => setHospForm(f => ({ ...f, motif: e.target.value }))} placeholder="Ex: Fièvre typhoïde, Fracture du bras…" className="w-full text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 placeholder:text-[var(--text-faint)]" /></div>
            <div><label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Structure d'accueil *</label><input value={hospForm.structure} onChange={e => setHospForm(f => ({ ...f, structure: e.target.value }))} placeholder="Ex: CHR de Ziguinchor, Clinique Madeleine…" className="w-full text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 placeholder:text-[var(--text-faint)]" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Date d'entrée *</label><input type="date" value={hospForm.dateEntree} onChange={e => setHospForm(f => ({ ...f, dateEntree: e.target.value }))} className="w-full text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20" /></div>
              <div><label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Date de sortie</label><input type="date" value={hospForm.dateSortie} onChange={e => setHospForm(f => ({ ...f, dateSortie: e.target.value }))} className="w-full text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20" /></div>
            </div>
            <div><label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Notes</label><textarea value={hospForm.notes} onChange={e => setHospForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Informations complémentaires…" className="w-full text-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 placeholder:text-[var(--text-faint)] resize-none" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setHospModalOpen(false)}>Annuler</Button>
            <Button loading={addHospMutation.isPending} disabled={!hospForm.motif.trim() || !hospForm.structure.trim() || !hospForm.dateEntree} onClick={() => addHospMutation.mutate(hospForm)}><BedDouble size={14} /> Enregistrer</Button>
          </div>
        </div>
      </Modal>

      {/* ── Delete modal ───────────────────────────────────────────────────────── */}
      <Modal open={openDelete} onClose={() => setOpenDelete(false)} title="Supprimer le dossier" size="sm">
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--danger-bg)] flex items-center justify-center"><AlertTriangle size={26} className="text-[var(--danger)]" /></div>
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Supprimer le dossier de <span className="text-[var(--danger)]">{displayName}</span> ?</p>
            <p className="text-xs text-[var(--text-muted)] mt-1.5">Cette action est irréversible. Toutes les consultations et prescriptions associées seront également supprimées.</p>
          </div>
          {deleteError && <p className="text-xs text-[var(--danger)] bg-[var(--danger-bg)] px-3 py-2 rounded-lg w-full">{deleteError}</p>}
          <div className="flex gap-2 w-full pt-1">
            <Button variant="secondary" className="flex-1" onClick={() => setOpenDelete(false)}>Annuler</Button>
            <Button variant="danger" className="flex-1" loading={deleteDossier.isPending} onClick={() => deleteDossier.mutate()}><Trash2 size={14} /> Supprimer</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function DossierStatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string | number; color: string }) {
  const g: Record<string, string> = { blue: 'from-blue-500 to-cyan-600', emerald: 'from-emerald-500 to-teal-600', red: 'from-red-500 to-rose-600', violet: 'from-violet-500 to-purple-600', amber: 'from-amber-500 to-orange-600' };
  const t: Record<string, string> = { blue: 'text-blue-600 dark:text-blue-400', emerald: 'text-emerald-600 dark:text-emerald-400', red: 'text-red-600 dark:text-red-400', violet: 'text-violet-600 dark:text-violet-400', amber: 'text-amber-600 dark:text-amber-400' };
  return (
    <Card><CardBody className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', g[color])}><Icon size={18} /></div>
        <div className="min-w-0"><p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium truncate">{label}</p><p className={cn('text-lg font-black truncate', t[color])}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}

function InfoField({ icon: Icon, label, value, mono }: { icon: React.ElementType; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-lg bg-[var(--card-hover)] flex items-center justify-center shrink-0 mt-0.5"><Icon size={13} className="text-[var(--text-muted)]" /></div>
      <div className="min-w-0">
        <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wide">{label}</p>
        <p className={`text-sm font-medium text-[var(--text)] truncate ${mono ? 'font-mono' : ''}`}>{value}</p>
      </div>
    </div>
  );
}
