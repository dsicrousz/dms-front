'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Printer, X } from 'lucide-react';
import QRCode from 'react-qr-code';

// ─── Types ────────────────────────────────────────────────────────────────────

type TypeConsultation = 'MEDICALE' | 'DENTAIRE' | 'PSYCHO_SOCIALE';

const TYPE_LABELS: Record<TypeConsultation, string> = {
  MEDICALE: 'Consultation Médicale',
  DENTAIRE: 'Consultation Dentaire',
  PSYCHO_SOCIALE: 'Consultation Psycho-sociale',
};

interface ConsultationFull {
  id: number;
  type?: TypeConsultation;
  date: string;
  plaintes?: string | null;
  examens?: string | null;
  diagnostic?: string | null;
  temperature?: number | null;
  pressionArterielle?: string | null;
  frequenceCardiaque?: number | null;
  frequenceRespiratoire?: number | null;
  saturationEnOxygene?: number | null;
  glycemie?: number | null;
  poids?: number | null;
  taille?: number | null;
  etatDeConscience?: string | null;
  scoreDeDouleur?: number | null;
  // Dentaire
  examenDentaire?: string | null;
  dentsTraitees?: string | null;
  typeSoinDentaire?: string | null;
  etatGencives?: string | null;
  indicePlaque?: string | null;
  notesDentaire?: string | null;
  // Psycho-sociale
  motifPsychoSocial?: string | null;
  evaluationPsychologique?: string | null;
  antecedentsPsy?: string | null;
  recommandations?: string | null;
  suiviPropose?: string | null;
  orientationExterne?: string | null;
  prochainRdv?: string | null;
  scoreBienEtre?: number | null;
  dossier?: {
    id: number;
    ncs?: string | null;
    patient?: { nom: string; prenom: string } | null;
  } | null;
  prescriptions?: {
    id: number;
    numero: string;
    datePrescription: string;
    estUrgente: boolean;
    lignes: { medicament: string; dosage?: string; posologie?: string; duree?: number }[];
  }[];
}

interface DossierMinimal {
  id: number;
  ncs?: string | null;
  prenomEtudiant?: string | null;
  nomEtudiant?: string | null;
  genreEtudiant?: string | null;
  dateNaissanceEtudiant?: string | null;
  groupeSanguin?: string | null;
  antecedentsMedicaux?: string[];
  allergies?: string[];
  patient?: {
    nom: string; prenom: string; sexe?: string | null;
    dateNaissance?: string | null; nin?: string | null; type?: string;
    telephone?: string | null; email?: string | null;
  } | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString('fr-FR', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

const today = () =>
  new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const painLabel = (s: number) =>
  s === 0 ? 'Aucune douleur'
  : s <= 3 ? 'Légère'
  : s <= 6 ? 'Modérée'
  : s <= 8 ? 'Intense'
  : 'Insupportable';

// ─── Watermark SVG tile ────────────────────────────────────────────────────────

const watermarkUrl = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220">
    <text x="160" y="95" fill="rgba(21,92,50,0.055)" font-family="Arial,sans-serif" font-size="17" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 95)" letter-spacing="5">DOCUMENT OFFICIEL</text>
    <text x="160" y="145" fill="rgba(21,92,50,0.04)" font-family="Arial,sans-serif" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 145)" letter-spacing="4">CROUS/Z • SERVICE MÉDICAL</text>
  </svg>`
)}")`;

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '18px 0 8px' }}>
      <div style={{ width: '4px', height: '16px', background: '#155c32', borderRadius: '2px' }} />
      <p style={{ fontWeight: '800', fontSize: '11px', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase', margin: 0 }}>
        {children}
      </p>
      <div style={{ flex: 1, height: '1px', background: '#d1d5db' }} />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <tr>
      <td style={{ fontWeight: '600', color: '#555', fontSize: '10.5px', fontFamily: 'Arial, sans-serif', width: '150px', paddingBottom: '4px', verticalAlign: 'top' }}>{label}</td>
      <td style={{ fontSize: '11px', paddingBottom: '4px' }}>{value}</td>
    </tr>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RapportPage() {
  const { id } = useParams<{ id: string }>();
  const [verifyUrl, setVerifyUrl] = useState('');

  useEffect(() => {
    setVerifyUrl(`${window.location.origin}/consultations/${id}`);
  }, [id]);

  const { data: consult, isLoading: cLoad } = useQuery({
    queryKey: ['print-rapport-consult', id],
    queryFn: async () => {
      const res = await api.get(`/consultations/${id}`);
      return (res.data?.data ?? res.data) as ConsultationFull;
    },
  });

  const dossierId = consult?.dossier?.id;

  const { data: dossier, isLoading: dLoad } = useQuery({
    queryKey: ['print-rapport-dossier', dossierId],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${dossierId}`);
      return (res.data?.data ?? res.data) as DossierMinimal;
    },
    enabled: !!dossierId,
  });

  if (cLoad || dLoad) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e5e7eb' }}>
        <p style={{ color: '#6b7280', fontFamily: 'Georgia, serif', fontSize: '14px' }}>Chargement du rapport…</p>
      </div>
    );
  }

  // Identity
  const isEtudiant = !!dossier?.ncs;
  const prenom = isEtudiant ? (dossier?.prenomEtudiant ?? '') : (dossier?.patient?.prenom ?? '');
  const nom    = isEtudiant ? (dossier?.nomEtudiant    ?? '') : (dossier?.patient?.nom    ?? '');
  const genre  = isEtudiant ? dossier?.genreEtudiant   : dossier?.patient?.sexe;
  const civilite = genre === 'M' || genre === 'MASCULIN' ? 'M.' : genre === 'F' || genre === 'FEMININ' ? 'Mme' : '';
  const genreLabel = genre === 'M' || genre === 'MASCULIN' ? 'Masculin' : genre === 'F' || genre === 'FEMININ' ? 'Féminin' : genre ?? '—';
  const dateNaiss = isEtudiant ? dossier?.dateNaissanceEtudiant : dossier?.patient?.dateNaissance;
  const nin = dossier?.patient?.nin;
  const typeLabel = isEtudiant ? 'Étudiant(e)' : dossier?.patient?.type === 'PERSONNEL' ? 'Personnel universitaire' : 'Patient externe';

  const ref = `CROUS/Z-RPT-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;

  // BMI
  const bmi = consult?.poids && consult?.taille
    ? (consult.poids / ((consult.taille / 100) ** 2)).toFixed(1)
    : null;

  const hasVitals = consult && (
    consult.temperature || consult.pressionArterielle || consult.frequenceCardiaque ||
    consult.frequenceRespiratoire || consult.saturationEnOxygene || consult.glycemie ||
    consult.poids || consult.taille || consult.etatDeConscience
  );

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm 15mm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; }
          .no-print { display: none !important; }
          .print-outer { background: white !important; padding: 0 !important; min-height: 0 !important; }
          .doc-page { width: 100% !important; min-height: 0 !important; box-shadow: none !important; margin: 0 !important; display: block !important; }
          .watermark { position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; overflow: visible !important; }
          .avoid-break { page-break-inside: avoid; }
        }
        * { box-sizing: border-box; }
        body { margin: 0; padding: 0; }
        .prose-doc p { margin: 0 0 6px 0; font-size: 12px; line-height: 1.5; color: #1a1a1a; text-align: justify; }
        .prose-doc ul { list-style: disc; padding-left: 18px; margin: 6px 0; }
        .prose-doc ol { list-style: decimal; padding-left: 18px; margin: 6px 0; }
        .prose-doc li { font-size: 12px; line-height: 1.5; color: #1a1a1a; margin-bottom: 3px; }
        .prose-doc h2 { font-size: 13.5px; font-weight: 700; margin: 8px 0 4px; }
        .prose-doc h3 { font-size: 12.5px; font-weight: 600; margin: 6px 0 3px; }
        .prose-doc strong { font-weight: 700; }
        .prose-doc em { font-style: italic; }
      `}</style>

      {/* ── Toolbar ── */}
      <div className="no-print" style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: '#1a1a1a', padding: '12px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
      }}>
        <span style={{ color: '#9ca3af', fontSize: '13px', fontFamily: 'Arial, sans-serif', fontWeight: '600' }}>
          Rapport de {TYPE_LABELS[consult?.type ?? 'MEDICALE']} — #{id}
        </span>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => window.print()} style={{
            display: 'flex', alignItems: 'center', gap: '7px',
            padding: '8px 20px', background: '#155c32', color: 'white',
            border: 'none', borderRadius: '7px', fontWeight: '700', fontSize: '13px', cursor: 'pointer',
          }}>
            <Printer size={15} /> Imprimer
          </button>
          <button onClick={() => window.close()} style={{
            display: 'flex', alignItems: 'center', gap: '7px',
            padding: '8px 16px', background: '#374151', color: '#d1d5db',
            border: 'none', borderRadius: '7px', fontWeight: '600', fontSize: '13px', cursor: 'pointer',
          }}>
            <X size={15} /> Fermer
          </button>
        </div>
      </div>

      {/* ── Page wrapper ── */}
      <div className="print-outer" style={{ background: '#c8c8c8', padding: '32px 16px', minHeight: 'calc(100vh - 53px)' }}>

        {/* ── A4 Document ── */}
        <div className="doc-page" style={{
          position: 'relative',
          width: '210mm', minHeight: '297mm', background: 'white',
          margin: '0 auto', boxShadow: '0 12px 40px rgba(0,0,0,0.22)',
          display: 'flex', flexDirection: 'column',
          fontFamily: '"Times New Roman", Georgia, serif',
        }}>

          {/* ── Watermark ── */}
          <div className="watermark" style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            pointerEvents: 'none', overflow: 'hidden',
            backgroundImage: watermarkUrl,
            backgroundRepeat: 'repeat',
            backgroundSize: '320px 220px',
          }} />

          {/* ── Compact header: image left + ref/date right ── */}
          <div className="avoid-break" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 36px 0', gap: '16px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0' }}>
              <div style={{ overflow: 'hidden', height: '260px', lineHeight: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/En-tete%20Officielle%20CROUSZ.png"
                  alt="En-tête officielle CROUS/Z"
                  style={{ height: '300px', width: 'auto', display: 'block' }}
                />
              </div>
              <p style={{ fontSize: '10px', fontWeight: '800', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.12em', textTransform: 'uppercase', margin: 0 }}>
                Division Médico-Social
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '9.5px', fontFamily: 'Arial, sans-serif', color: '#555', fontStyle: 'italic', margin: 0 }}>
                Ziguinchor, le {today()}
              </p>
              <p style={{ fontSize: '9.5px', fontFamily: 'Arial, sans-serif', color: '#555', margin: '4px 0 0' }}>
                N°&nbsp;<span style={{ fontFamily: 'Courier New, monospace', fontWeight: '700', color: '#222' }}>{ref}</span>
              </p>
            </div>
          </div>

          {/* ── Green separator ── */}
          <div style={{ position: 'relative', height: '3.5px', background: 'linear-gradient(to right, #0d3d20, #155c32, #2d9e5f, #155c32, #0d3d20)', margin: '10px 36px 0', borderRadius: '2px' }} />

          {/* ── Title Banner ── */}
          <div style={{ position: 'relative', margin: '16px 36px 0', padding: '11px 0', background: '#155c32', borderRadius: '5px', textAlign: 'center' }}>
            <p style={{ color: 'white', fontWeight: '900', fontSize: '14.5px', letterSpacing: '0.14em', fontFamily: 'Arial, sans-serif', margin: 0, textTransform: 'uppercase' }}>
              Rapport de {TYPE_LABELS[consult?.type ?? 'MEDICALE']}
            </p>
          </div>

          {/* ── Body ── */}
          <div style={{ position: 'relative', padding: '16px 36px', flex: 1, color: '#1a1a1a', fontSize: '11.5px' }}>

            {/* ── 1. Identification ── */}
            <SectionTitle>Identification du patient</SectionTitle>
            <div style={{ background: '#f7fdf9', border: '1px solid #c6e8d2', borderRadius: '6px', padding: '10px 16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  <InfoRow label="Nom & Prénom" value={`${civilite} ${prenom.toUpperCase()} ${nom.toUpperCase()}`.trim()} />
                  {isEtudiant && dossier?.ncs && <InfoRow label="NCS" value={dossier.ncs} />}
                  {!isEtudiant && nin && <InfoRow label="NIN" value={nin} />}
                  <InfoRow label="Genre" value={genreLabel} />
                  {dateNaiss && <InfoRow label="Date de naissance" value={fmtDate(dateNaiss)} />}
                  <InfoRow label="Qualité" value={typeLabel} />
                  {dossier?.groupeSanguin && <InfoRow label="Groupe sanguin" value={dossier.groupeSanguin} />}
                  {dossier?.patient?.telephone && <InfoRow label="Téléphone" value={dossier.patient.telephone} />}
                </tbody>
              </table>
            </div>

            {/* Antécédents & Allergies inline */}
            {((dossier?.antecedentsMedicaux?.length ?? 0) > 0 || (dossier?.allergies?.length ?? 0) > 0) && (
              <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                {(dossier?.antecedentsMedicaux?.length ?? 0) > 0 && (
                  <div style={{ flex: 1, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '5px', padding: '8px 12px' }}>
                    <p style={{ fontSize: '9.5px', fontWeight: '700', color: '#3b82f6', fontFamily: 'Arial', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>Antécédents médicaux</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {dossier!.antecedentsMedicaux!.map((a, i) => (
                        <span key={i} style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '20px', background: '#dbeafe', color: '#1e40af', fontFamily: 'Arial' }}>{a}</span>
                      ))}
                    </div>
                  </div>
                )}
                {(dossier?.allergies?.length ?? 0) > 0 && (
                  <div style={{ flex: 1, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '5px', padding: '8px 12px' }}>
                    <p style={{ fontSize: '9.5px', fontWeight: '700', color: '#ef4444', fontFamily: 'Arial', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>Allergies</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {dossier!.allergies!.map((a, i) => (
                        <span key={i} style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '20px', background: '#fee2e2', color: '#991b1b', fontFamily: 'Arial' }}>{a}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── 2. Consultation context ── */}
            <SectionTitle>Informations de la consultation</SectionTitle>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', padding: '8px 12px', background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '5px' }}>
              <div>
                <p style={{ fontSize: '9.5px', fontFamily: 'Arial', color: '#888', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date &amp; heure</p>
                <p style={{ fontSize: '12px', fontWeight: '700', margin: '2px 0 0', color: '#155c32' }}>
                  {consult?.date ? fmtDateTime(consult.date) : '—'}
                </p>
              </div>
              <div style={{ width: '1px', height: '32px', background: '#e5e7eb' }} />
              <div>
                <p style={{ fontSize: '9.5px', fontFamily: 'Arial', color: '#888', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>N° de dossier</p>
                <p style={{ fontSize: '12px', fontWeight: '700', margin: '2px 0 0', fontFamily: 'Courier New, monospace' }}>#{dossierId}</p>
              </div>
              {consult?.scoreDeDouleur != null && (
                <>
                  <div style={{ width: '1px', height: '32px', background: '#e5e7eb' }} />
                  <div>
                    <p style={{ fontSize: '9.5px', fontFamily: 'Arial', color: '#888', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Score de douleur</p>
                    <p style={{ fontSize: '12px', fontWeight: '700', margin: '2px 0 0', color: consult.scoreDeDouleur <= 3 ? '#16a34a' : consult.scoreDeDouleur <= 6 ? '#d97706' : '#dc2626' }}>
                      {consult.scoreDeDouleur}/10 — {painLabel(consult.scoreDeDouleur)}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* ── 3. Signes Vitaux ── */}
            {hasVitals && (
              <>
                <SectionTitle>Signes vitaux</SectionTitle>
                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '5px', overflow: 'hidden' }}>
                  <thead>
                    <tr style={{ background: '#155c32' }}>
                      <th style={{ padding: '6px 10px', fontSize: '9.5px', color: 'white', fontFamily: 'Arial', textAlign: 'left', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Paramètre</th>
                      <th style={{ padding: '6px 10px', fontSize: '9.5px', color: 'white', fontFamily: 'Arial', textAlign: 'left', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Valeur</th>
                      <th style={{ padding: '6px 10px', fontSize: '9.5px', color: 'white', fontFamily: 'Arial', textAlign: 'left', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Paramètre</th>
                      <th style={{ padding: '6px 10px', fontSize: '9.5px', color: 'white', fontFamily: 'Arial', textAlign: 'left', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Valeur</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>Température</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a', borderRight: '1px solid #e5e7eb' }}>
                        {consult?.temperature != null ? <>{consult.temperature} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>°C</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>Pression artérielle</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a' }}>
                        {consult?.pressionArterielle ?? <span style={{ color: '#bbb' }}>—</span>} {consult?.pressionArterielle && <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>mmHg</span>}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>Fréq. cardiaque</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a', borderRight: '1px solid #e5e7eb' }}>
                        {consult?.frequenceCardiaque != null ? <>{consult.frequenceCardiaque} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>bpm</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>Fréq. respiratoire</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a' }}>
                        {consult?.frequenceRespiratoire != null ? <>{consult.frequenceRespiratoire} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>/min</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>SpO₂</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a', borderRight: '1px solid #e5e7eb' }}>
                        {consult?.saturationEnOxygene != null ? <>{consult.saturationEnOxygene} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>%</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', borderBottom: '1px solid #e5e7eb', color: '#555', borderRight: '1px solid #e5e7eb' }}>Glycémie</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', borderBottom: '1px solid #e5e7eb', color: '#1a1a1a' }}>
                        {consult?.glycemie != null ? <>{consult.glycemie} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>g/L</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', color: '#555', borderRight: '1px solid #e5e7eb' }}>Poids</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', color: '#1a1a1a', borderRight: '1px solid #e5e7eb' }}>
                        {consult?.poids != null ? <>{consult.poids} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>kg</span></> : <span style={{ color: '#bbb' }}>—</span>}
                        {bmi && <span style={{ marginLeft: '8px', fontSize: '10px', color: '#888' }}>(IMC: {bmi})</span>}
                      </td>
                      <td style={{ padding: '5px 10px', fontSize: '10.5px', fontFamily: 'Arial', color: '#555', borderRight: '1px solid #e5e7eb' }}>Taille</td>
                      <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '700', color: '#1a1a1a' }}>
                        {consult?.taille != null ? <>{consult.taille} <span style={{ fontWeight: '400', fontSize: '10px', color: '#777' }}>cm</span></> : <span style={{ color: '#bbb' }}>—</span>}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {consult?.etatDeConscience && (
                  <p style={{ fontSize: '10.5px', marginTop: '4px', color: '#555' }}>
                    <strong style={{ fontFamily: 'Arial' }}>État de conscience :</strong> {consult.etatDeConscience}
                  </p>
                )}
              </>
            )}

            {/* ── 4. Plaintes ── */}
            {consult?.plaintes && (
              <>
                <SectionTitle>Motif de consultation / Plaintes</SectionTitle>
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '5px', padding: '10px 14px' }}>
                  <div className="prose-doc" dangerouslySetInnerHTML={{ __html: consult.plaintes }} />
                </div>
              </>
            )}

            {/* ── 5. Diagnostic ── */}
            {consult?.diagnostic && (
              <>
                <SectionTitle>Diagnostic</SectionTitle>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '5px', padding: '10px 14px' }}>
                  <div className="prose-doc" dangerouslySetInnerHTML={{ __html: consult.diagnostic }} />
                </div>
              </>
            )}

            {/* ── 6. Examens ── */}
            {consult?.examens && (
              <>
                <SectionTitle>Examens &amp; Observations</SectionTitle>
                <div style={{ background: '#fafafa', border: '1px solid #e5e7eb', borderRadius: '5px', padding: '10px 14px' }}>
                  <div className="prose-doc" dangerouslySetInnerHTML={{ __html: consult.examens }} />
                </div>
              </>
            )}

            {/* ── 7. Prescriptions ── */}
            {(consult?.prescriptions?.length ?? 0) > 0 && (
              <>
                <SectionTitle>Ordonnance(s)</SectionTitle>
                {consult!.prescriptions!.map((rx) => (
                  <div key={rx.id} style={{ border: '1px solid #d1d5db', borderRadius: '5px', marginBottom: '8px', overflow: 'hidden' }}>
                    <div style={{ background: '#f9fafb', padding: '6px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e5e7eb' }}>
                      <span style={{ fontSize: '10.5px', fontWeight: '700', fontFamily: 'Courier New, monospace' }}>{rx.numero}</span>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {rx.estUrgente && (
                          <span style={{ fontSize: '9px', padding: '2px 8px', borderRadius: '20px', background: '#fee2e2', color: '#dc2626', fontFamily: 'Arial', fontWeight: '700' }}>URGENT</span>
                        )}
                        <span style={{ fontSize: '9.5px', color: '#888', fontFamily: 'Arial' }}>{fmtDate(rx.datePrescription)}</span>
                      </div>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: '#f1f5f9' }}>
                          <th style={{ padding: '5px 10px', fontSize: '9.5px', fontFamily: 'Arial', textAlign: 'left', color: '#666', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #e5e7eb' }}>Médicament</th>
                          <th style={{ padding: '5px 10px', fontSize: '9.5px', fontFamily: 'Arial', textAlign: 'left', color: '#666', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #e5e7eb' }}>Dosage</th>
                          <th style={{ padding: '5px 10px', fontSize: '9.5px', fontFamily: 'Arial', textAlign: 'left', color: '#666', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #e5e7eb' }}>Posologie</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rx.lignes.map((l, i) => (
                          <tr key={i}>
                            <td style={{ padding: '5px 10px', fontSize: '11px', fontWeight: '600', borderBottom: '1px solid #f3f4f6' }}>{l.medicament}</td>
                            <td style={{ padding: '5px 10px', fontSize: '10.5px', color: '#555', borderBottom: '1px solid #f3f4f6' }}>{l.dosage ?? '—'}</td>
                            <td style={{ padding: '5px 10px', fontSize: '10.5px', color: '#555', borderBottom: '1px solid #f3f4f6' }}>{l.posologie ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </>
            )}

            {/* ── Signature ── */}
            <div className="avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '60px', paddingTop: '20px', borderTop: '1px solid #e5e7eb' }}>

              {/* Left: date + QR */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '11px', color: '#444' }}>
                  <p style={{ margin: 0 }}>Fait à <strong>Ziguinchor</strong>,</p>
                  <p style={{ margin: '2px 0 0' }}>le {today()}</p>
                </div>
                {verifyUrl && (
                  <div style={{
                    display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '5px',
                    padding: '8px', border: '1px solid #d1fae5', borderRadius: '6px',
                    background: '#f7fdf9',
                  }}>
                    <QRCode
                      value={verifyUrl}
                      size={72}
                      fgColor="#155c32"
                      bgColor="transparent"
                      level="M"
                    />
                    <p style={{ fontSize: '6.5px', color: '#888', fontFamily: 'Arial', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, textAlign: 'center' }}>
                      Vérifier l&apos;authenticité
                    </p>
                  </div>
                )}
              </div>

              {/* Right: signature */}
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: '800', fontFamily: 'Arial, sans-serif', fontSize: '12px', margin: 0 }}>Le Médecin Chef</p>
                <p style={{ fontSize: '10px', color: '#666', fontStyle: 'italic', marginTop: '3px' }}>Signature &amp; Cachet Officiel</p>
                <div style={{ width: '120px', height: '120px', borderRadius: '50%', border: '1.5px dashed #bbb', margin: '12px auto 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <p style={{ fontSize: '8px', color: '#ccc', fontFamily: 'Arial', textAlign: 'center', lineHeight: 1.4, margin: 0 }}>CACHET<br />OFFICIEL</p>
                </div>
                <div style={{ borderBottom: '1px solid #666', width: '200px', margin: '16px auto 0' }} />
                <p style={{ fontSize: '9px', color: '#777', marginTop: '4px', fontFamily: 'Arial, sans-serif' }}>Service Médical — CROUS/Z</p>
              </div>
            </div>

          </div>

          {/* ── Footer ── */}
          <div style={{ position: 'relative' }}>
            <div style={{ height: '3px', background: '#155c32', margin: '0 36px' }} />
            <div style={{ background: '#1a1a1a', padding: '7px 36px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '26px', height: '26px', borderRadius: '50%', border: '1.5px solid #4ade80', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '6.5px', fontWeight: '900', color: '#4ade80', fontFamily: 'Arial' }}>C/Z</span>
                </div>
                <span style={{ fontSize: '9px', color: '#9ca3af', fontWeight: '700', fontFamily: 'Arial' }}>CROUS/Z</span>
              </div>
              <div style={{ display: 'flex', gap: '18px' }}>
                <span style={{ fontSize: '8px', color: '#9ca3af', fontFamily: 'Arial' }}>(+221) 33 990 17 35</span>
                <span style={{ fontSize: '8px', color: '#9ca3af', fontFamily: 'Arial' }}>www.crousz.sn</span>
                <span style={{ fontSize: '8px', color: '#9ca3af', fontFamily: 'Arial' }}>contact@crousz.sn</span>
              </div>
              <span style={{ fontSize: '8px', color: '#9ca3af', fontFamily: 'Arial', textAlign: 'right' }}>Université Assane Seck de Ziguinchor — Diabir</span>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}
