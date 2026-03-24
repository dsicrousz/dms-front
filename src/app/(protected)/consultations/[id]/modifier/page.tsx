'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ConsultationForm, type ConsultationFormData } from '@/components/consultations/ConsultationForm';
import { getTypeConfig, type TypeConsultation } from '@/components/consultations/consultationTypes';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConsultationDetail {
  id: number;
  type?: TypeConsultation;
  date: string;
  plaintes?: string;
  examens?: string;
  diagnostic?: string;
  temperature?: number;
  pressionArterielle?: string;
  frequenceCardiaque?: number;
  frequenceRespiratoire?: number;
  poids?: number;
  taille?: number;
  saturationEnOxygene?: number;
  glycemie?: number;
  scoreDeDouleur?: number;
  etatDeConscience?: string;
  // Dentaire
  examenDentaire?: string;
  dentsTraitees?: string;
  typeSoinDentaire?: string;
  etatGencives?: string;
  indicePlaque?: string;
  notesDentaire?: string;
  // Psycho-sociale
  motifPsychoSocial?: string;
  evaluationPsychologique?: string;
  antecedentsPsy?: string;
  recommandations?: string;
  suiviPropose?: string;
  orientationExterne?: string;
  prochainRdv?: string;
  scoreBienEtre?: number;
  dossier?: {
    id: number;
    ncs?: string;
    patient?: { nom: string; prenom: string };
    prenomEtudiant?: string;
    nomEtudiant?: string;
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ModifierConsultationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const { data: consultation, isLoading } = useQuery({
    queryKey: ['consultation', id],
    queryFn: async () => {
      const res = await api.get(`/consultations/${id}`);
      return (res.data?.data ?? res.data) as ConsultationDetail;
    },
  });

  const editMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch(`/consultations/${id}`, payload),
    onSuccess: () => {
      toast.success('Consultation modifiée', 'Les modifications ont été enregistrées.');
      qc.invalidateQueries({ queryKey: ['consultation', id] });
      qc.invalidateQueries({ queryKey: ['consultations'] });
      router.push(`/consultations/${id}`);
    },
    onError: (err) => {
      toast.error('Erreur', getErrorMessage(err));
    },
  });

  if (isLoading) {
    return <><Header title="Modifier la consultation" /><PageSpinner /></>;
  }

  if (!consultation) {
    return <><Header title="Consultation introuvable" /></>;
  }

  const consultType: TypeConsultation = consultation.type ?? 'MEDICALE';
  const typeConf = getTypeConfig(consultType);

  const patientName = consultation.dossier?.patient
    ? `${consultation.dossier.patient.prenom} ${consultation.dossier.patient.nom}`
    : consultation.dossier?.prenomEtudiant
      ? `${consultation.dossier.prenomEtudiant} ${consultation.dossier.nomEtudiant ?? ''}`
      : `NCS: ${consultation.dossier?.ncs}`;

  // Map numeric fields back to strings for the form
  const defaultValues: Partial<ConsultationFormData> = {
    plaintes:              consultation.plaintes             ?? '',
    examens:               consultation.examens              ?? '',
    diagnostic:            consultation.diagnostic           ?? '',
    pressionArterielle:    consultation.pressionArterielle   ?? '',
    etatDeConscience:      consultation.etatDeConscience     ?? '',
    temperature:           consultation.temperature          != null ? String(consultation.temperature)          : '',
    frequenceCardiaque:    consultation.frequenceCardiaque   != null ? String(consultation.frequenceCardiaque)   : '',
    frequenceRespiratoire: consultation.frequenceRespiratoire != null ? String(consultation.frequenceRespiratoire) : '',
    poids:                 consultation.poids                != null ? String(consultation.poids)                : '',
    taille:                consultation.taille               != null ? String(consultation.taille)               : '',
    saturationEnOxygene:   consultation.saturationEnOxygene  != null ? String(consultation.saturationEnOxygene)  : '',
    glycemie:              consultation.glycemie             != null ? String(consultation.glycemie)             : '',
    // Dentaire
    examenDentaire:        consultation.examenDentaire       ?? '',
    dentsTraitees:         consultation.dentsTraitees        ?? '',
    typeSoinDentaire:      consultation.typeSoinDentaire     ?? '',
    etatGencives:          consultation.etatGencives         ?? '',
    indicePlaque:          consultation.indicePlaque         ?? '',
    notesDentaire:         consultation.notesDentaire        ?? '',
    // Psycho-sociale
    motifPsychoSocial:     consultation.motifPsychoSocial   ?? '',
    evaluationPsychologique: consultation.evaluationPsychologique ?? '',
    antecedentsPsy:        consultation.antecedentsPsy       ?? '',
    recommandations:       consultation.recommandations      ?? '',
    suiviPropose:          consultation.suiviPropose         ?? '',
    orientationExterne:    consultation.orientationExterne   ?? '',
    prochainRdv:           consultation.prochainRdv ? consultation.prochainRdv.slice(0, 10) : '',
  };

  function handleSubmit(data: ConsultationFormData, painScore: number | undefined) {
    const numericFields = ['temperature', 'frequenceCardiaque', 'frequenceRespiratoire', 'poids', 'taille', 'saturationEnOxygene', 'glycemie'];
    const payload: Record<string, unknown> = {};
    Object.entries(data).forEach(([k, v]) => {
      if (v === '' || v === undefined || v === null) return;
      payload[k] = numericFields.includes(k) ? Number(v) : v;
    });
    if (painScore !== undefined) payload.scoreDeDouleur = painScore;
    if (data.scoreBienEtre !== undefined) payload.scoreBienEtre = data.scoreBienEtre;
    editMutation.mutate(payload);
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header
        title={`Modifier — ${typeConf.shortLabel}`}
        subtitle={patientName}
      />
      <ConsultationForm
        mode="edit"
        consultationType={consultType}
        patientName={patientName}
        dossierId={consultation.dossier?.id ?? ''}
        defaultValues={defaultValues}
        initialPainScore={consultation.scoreDeDouleur}
        initialWellbeingScore={consultation.scoreBienEtre}
        onSubmit={handleSubmit}
        isSubmitting={editMutation.isPending}
      />
    </div>
  );
}
