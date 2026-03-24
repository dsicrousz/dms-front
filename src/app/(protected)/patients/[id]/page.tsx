'use client';

import { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { formatDate } from '@/lib/utils';
import {
  User, Phone, Mail, MapPin, Calendar, Briefcase,
  Globe, FileText, Plus, ExternalLink, ArrowLeft,
} from 'lucide-react';

interface PatientDetail {
  id: number;
  nom: string;
  prenom: string;
  type: 'PERSONNEL' | 'EXTERNE';
  sexe: string;
  nin: string;
  dateNaissance: string;
  email?: string;
  telephone?: string;
  adresse?: string;
  profession?: string;
  fonction?: string;
  departement?: string;
  dossier?: { id: number; apte: boolean; groupeSanguin?: string; createdAt: string; consultations: { id: number }[] };
}

const typeConfig = {
  PERSONNEL: { label: 'Personnel', icon: Briefcase, color: 'emerald', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  EXTERNE:   { label: 'Externe',   icon: Globe,     color: 'amber',   badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
};

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', id],
    queryFn: async () => {
      const res = await api.get(`/patients/${id}`);
      return (res.data?.data ?? res.data) as PatientDetail;
    },
  });


  if (isLoading) {
    return (
      <>
        <div className="flex-1 flex items-center justify-center">
          <PageSpinner />
        </div>
      </>
    );
  }

  if (!patient) {
    return (
      <>
        <div className="flex-1 flex items-center justify-center text-[var(--text-muted)]">
          Patient introuvable
        </div>
      </>
    );
  }

  const cfg = typeConfig[patient.type];
  const Icon = cfg.icon;
  const initials = `${patient.prenom[0]}${patient.nom[0]}`.toUpperCase();

  return (
    <>
      <Header
        title={`${patient.prenom} ${patient.nom}`}
        subtitle={cfg.label}
        breadcrumbs={[
          { label: 'Patients', href: '/patients' },
          { label: `${patient.prenom} ${patient.nom}` },
        ]}
      />
      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-4xl mx-auto space-y-6"
        >
          {/* Back button */}
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors"
          >
            <ArrowLeft size={15} /> Retour aux patients
          </button>

          {/* Patient hero card */}
          <Card>
            <CardBody className="p-6">
              <div className="flex items-start gap-5">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-500/25 shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-xl font-bold text-[var(--text)]">{patient.prenom} {patient.nom}</h2>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.badge}`}>
                      <Icon size={11} /> {cfg.label}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-muted)] mt-1 font-mono">NIN: {patient.nin}</p>
                  {patient.fonction && (
                    <p className="text-sm text-[var(--text-muted)] mt-0.5">{patient.fonction}{patient.departement ? ` · ${patient.departement}` : ''}</p>
                  )}
                  {patient.profession && (
                    <p className="text-sm text-[var(--text-muted)] mt-0.5">{patient.profession}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[var(--border)]">
                <InfoField icon={Calendar} label="Date de naissance" value={formatDate(patient.dateNaissance)} />
                <InfoField icon={User} label="Sexe" value={patient.sexe === 'MASCULIN' ? 'Masculin' : 'Féminin'} />
                {patient.telephone && <InfoField icon={Phone} label="Téléphone" value={patient.telephone} />}
                {patient.email && <InfoField icon={Mail} label="Email" value={patient.email} />}
                {patient.adresse && <InfoField icon={MapPin} label="Adresse" value={patient.adresse} />}
              </div>
            </CardBody>
          </Card>

          {/* Dossier section */}
          <Card>
            <CardHeader>
              <CardTitle>Dossier médical</CardTitle>
            </CardHeader>
            <CardBody className="p-6">
              {patient.dossier ? (
                <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--primary-bg)] flex items-center justify-center text-[var(--primary)]">
                      <FileText size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">Dossier #{patient.dossier.id}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {patient.dossier.consultations.length} consultation{patient.dossier.consultations.length !== 1 ? 's' : ''}
                        {patient.dossier.groupeSanguin && ` · Groupe ${patient.dossier.groupeSanguin}`}
                        {' · Créé le '}{formatDate(patient.dossier.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => router.push(`/dossiers/${patient.dossier!.id}`)}>
                    <ExternalLink size={14} /> Voir le dossier
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center py-8 gap-4 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--card-hover)] flex items-center justify-center">
                    <FileText size={24} className="text-[var(--text-faint)]" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--text)]">Aucun dossier médical</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">Ce patient n'a pas encore de dossier médical</p>
                  </div>
                  <Button onClick={() => router.push(`/dossiers/nouveau?patientId=${id}`)}>
                    <Plus size={15} /> Créer le dossier médical
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </>
  );
}

function InfoField({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-lg bg-[var(--card-hover)] flex items-center justify-center shrink-0 mt-0.5">
        <Icon size={13} className="text-[var(--text-muted)]" />
      </div>
      <div>
        <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wide">{label}</p>
        <p className="text-sm font-medium text-[var(--text)]">{value}</p>
      </div>
    </div>
  );
}
