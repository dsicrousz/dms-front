'use client';

import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import {
  AlertCircle, Stethoscope, ArrowLeft,
} from 'lucide-react';
import { ConsultationForm, type ConsultationFormData } from '@/components/consultations/ConsultationForm';
import { CONSULTATION_TYPES, type TypeConsultation } from '@/components/consultations/consultationTypes';

// ─── Types ────────────────────────────────────────────────────────────────────

interface DossierInfo {
  id: number;
  ncs?: string | null;
  prenomEtudiant?: string | null;
  nomEtudiant?: string | null;
  patient?: { nom: string; prenom: string; type: string } | null;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NouvelleConsultationPage() {
  return (
    <Suspense fallback={<><Header title="Nouvelle consultation" /><PageSpinner /></>}>
      <NouvelleConsultationContent />
    </Suspense>
  );
}

function NouvelleConsultationContent() {
  const searchParams = useSearchParams();
  const dossierId = searchParams.get('dossierId');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [selectedType, setSelectedType] = useState<TypeConsultation | null>(null);

  const { data: dossier, isLoading: dossierLoading } = useQuery({
    queryKey: ['dossier-info', dossierId],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${dossierId}`);
      return (res.data?.data ?? res.data) as DossierInfo;
    },
    enabled: !!dossierId,
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/consultations', payload),
    onSuccess: (res) => {
      toast.success('Consultation créée', 'La consultation a été enregistrée avec succès.');
      qc.invalidateQueries({ queryKey: ['dossier', dossierId] });
      qc.invalidateQueries({ queryKey: ['consultations'] });
      const id = (res.data?.data ?? res.data)?.id;
      if (id) router.push(`/consultations/${id}`);
      else router.push(`/dossiers/${dossierId}`);
    },
    onError: (err) => {
      toast.error('Erreur', getErrorMessage(err));
    },
  });

  if (!dossierId) {
    return (
      <>
        <Header title="Erreur" />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <AlertCircle size={40} className="mx-auto mb-3 text-[var(--danger)]" />
            <p className="text-[var(--text-muted)]">Aucun dossier sélectionné</p>
            <Button variant="secondary" className="mt-4" onClick={() => router.back()}>Retour</Button>
          </div>
        </div>
      </>
    );
  }

  if (dossierLoading) {
    return <><Header title="Nouvelle consultation" /><PageSpinner /></>;
  }

  const patientName = dossier?.patient
    ? `${dossier.patient.prenom} ${dossier.patient.nom}`
    : dossier?.prenomEtudiant
      ? `${dossier.prenomEtudiant} ${dossier.nomEtudiant ?? ''}`
      : `NCS: ${dossier?.ncs}`;

  function handleSubmit(data: ConsultationFormData, painScore: number | undefined) {
    const numericFields = ['temperature', 'frequenceCardiaque', 'frequenceRespiratoire', 'poids', 'taille', 'saturationEnOxygene', 'glycemie'];
    const payload: Record<string, unknown> = {
      dossierId: Number(dossierId),
      type: selectedType,
    };
    Object.entries(data).forEach(([k, v]) => {
      if (v === '' || v === undefined || v === null) return;
      payload[k] = numericFields.includes(k) ? Number(v) : v;
    });
    if (painScore !== undefined) payload.scoreDeDouleur = painScore;
    createMutation.mutate(payload);
  }

  // ── Type selector step ──────────────────────────────────────────────────────
  if (!selectedType) {
    return (
      <div className="flex flex-col h-screen overflow-hidden">
        <Header title="Nouvelle consultation" subtitle={patientName} />
        <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-3xl"
          >
            {/* Patient chip */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {patientName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-[var(--text)]">{patientName}</p>
                  <p className="text-xs text-[var(--text-faint)]">Dossier #{dossier?.id ?? dossierId}</p>
                </div>
              </div>
            </div>

            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 mb-3">
                <Stethoscope size={22} className="text-[var(--primary)]" />
                <h1 className="text-2xl font-black text-[var(--text)]">Type de consultation</h1>
              </div>
              <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                Sélectionnez le type de consultation à effectuer. Le formulaire sera adapté en conséquence.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {CONSULTATION_TYPES.map((ct, idx) => {
                const Icon = ct.icon;
                return (
                  <motion.button
                    key={ct.value}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 + idx * 0.1 }}
                    onClick={() => setSelectedType(ct.value)}
                    className="group relative p-6 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] hover:shadow-lg transition-all duration-300 text-left cursor-pointer"
                  >
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${ct.gradient} flex items-center justify-center shadow-lg mb-4 group-hover:scale-110 transition-transform duration-300`}>
                      <Icon size={26} className="text-white" />
                    </div>
                    <h3 className="text-lg font-bold text-[var(--text)] mb-1">{ct.label}</h3>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">{ct.description}</p>
                    <div className="absolute top-4 right-4 w-6 h-6 rounded-full border-2 border-[var(--border)] group-hover:border-[var(--primary)] group-hover:bg-[var(--primary)] transition-all duration-300 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-transparent group-hover:bg-white transition-all duration-300" />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            <div className="text-center mt-8">
              <Button variant="ghost" onClick={() => router.back()}>
                <ArrowLeft size={16} /> Retour
              </Button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // ── Consultation form step ──────────────────────────────────────────────────
  const typeConfig = CONSULTATION_TYPES.find(ct => ct.value === selectedType)!;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header
        title={`Nouvelle consultation — ${typeConfig.label}`}
        subtitle={patientName}
      />
      <ConsultationForm
        mode="create"
        consultationType={selectedType}
        patientName={patientName}
        dossierId={dossier?.id ?? dossierId}
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending}
        onChangeType={() => setSelectedType(null)}
      />
    </div>
  );
}
