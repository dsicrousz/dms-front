'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Printer, X } from 'lucide-react';
import QRCode from 'react-qr-code';

// ─── Types ────────────────────────────────────────────────────────────────────

type TypeConsultation = 'MEDICALE' | 'DENTAIRE' | 'PSYCHO_SOCIALE';

const VISIT_LABELS: Record<TypeConsultation, string> = {
  MEDICALE: 'consultation médicale',
  DENTAIRE: 'consultation dentaire',
  PSYCHO_SOCIALE: 'consultation psycho-sociale',
};

const ATTEST_LABELS: Record<TypeConsultation, string> = {
  MEDICALE: 'Attestation de Visite Médicale',
  DENTAIRE: 'Attestation de Visite Dentaire',
  PSYCHO_SOCIALE: 'Attestation de Consultation Psycho-sociale',
};

interface ConsultMinimal {
  id: number;
  type?: TypeConsultation;
  date: string;
  dossier?: { id: number; ncs?: string | null; patient?: { nom: string; prenom: string } | null } | null;
}

interface DossierMinimal {
  id: number;
  ncs?: string | null;
  prenomEtudiant?: string | null;
  nomEtudiant?: string | null;
  genreEtudiant?: string | null;
  dateNaissanceEtudiant?: string | null;
  cniEtudiant?: string | null;
  formation?: string | null;
  patient?: {
    nom: string; prenom: string; sexe?: string | null;
    dateNaissance?: string | null; nin?: string | null; type?: string;
  } | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const today = () =>
  new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

// ─── Watermark SVG tile ────────────────────────────────────────────────────────

const watermarkUrl = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220">
    <text x="160" y="95" fill="rgba(21,92,50,0.055)" font-family="Arial,sans-serif" font-size="17" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 95)" letter-spacing="5">DOCUMENT OFFICIEL</text>
    <text x="160" y="145" fill="rgba(21,92,50,0.04)" font-family="Arial,sans-serif" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 145)" letter-spacing="4">CROUS/Z • SERVICE MÉDICAL</text>
  </svg>`
)}")`;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AttestationPage() {
  const { id } = useParams<{ id: string }>();
  const [verifyUrl, setVerifyUrl] = useState('');

  useEffect(() => {
    setVerifyUrl(`${window.location.origin}/consultations/${id}`);
  }, [id]);

  const { data: consult, isLoading: cLoad } = useQuery({
    queryKey: ['print-consult', id],
    queryFn: async () => {
      const res = await api.get(`/consultations/${id}`);
      return (res.data?.data ?? res.data) as ConsultMinimal;
    },
  });

  const dossierId = consult?.dossier?.id;

  const { data: dossier, isLoading: dLoad } = useQuery({
    queryKey: ['print-dossier', dossierId],
    queryFn: async () => {
      const res = await api.get(`/dossiers/${dossierId}`);
      return (res.data?.data ?? res.data) as DossierMinimal;
    },
    enabled: !!dossierId,
  });

  if (cLoad || dLoad) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e5e7eb' }}>
        <p style={{ color: '#6b7280', fontFamily: 'Georgia, serif', fontSize: '14px' }}>Chargement du document…</p>
      </div>
    );
  }

  const isEtudiant = !!dossier?.ncs;
  const prenom = isEtudiant ? (dossier?.prenomEtudiant ?? '') : (dossier?.patient?.prenom ?? '');
  const nom    = isEtudiant ? (dossier?.nomEtudiant    ?? '') : (dossier?.patient?.nom    ?? '');
  const genre  = isEtudiant ? dossier?.genreEtudiant   : dossier?.patient?.sexe;
  const civilite = genre === 'M' || genre === 'MASCULIN' ? 'M.'
    : genre === 'F' || genre === 'FEMININ' ? 'Mme' : 'M./Mme';
  const identifiant = isEtudiant
    ? `NCS : ${dossier?.ncs}`
    : dossier?.patient?.nin ? `NIN : ${dossier.patient.nin}` : '';
  const cni = isEtudiant ? (dossier?.cniEtudiant ?? null) : null;
  const dateNaiss = isEtudiant ? dossier?.dateNaissanceEtudiant : dossier?.patient?.dateNaissance;
  const genreLabel = genre === 'M' || genre === 'MASCULIN' ? 'Masculin'
    : genre === 'F' || genre === 'FEMININ' ? 'Féminin' : null;
  const typeLabel = isEtudiant ? 'Étudiant(e)'
    : dossier?.patient?.type === 'PERSONNEL' ? 'Personnel universitaire' : 'Patient externe';
  const pronoun  = genre === 'M' || genre === 'MASCULIN' ? 'il'
    : genre === 'F' || genre === 'FEMININ' ? 'elle' : 'il/elle';
  const participe = genre === 'F' || genre === 'FEMININ' ? 'déclarée' : 'déclaré(e)';

  const ref = `CROUS/Z-MED-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .doc-page { box-shadow: none !important; }
        }
        * { box-sizing: border-box; }
        body { margin: 0; padding: 0; }
      `}</style>

      {/* ── Toolbar ── */}
      <div className="no-print" style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: '#1a1a1a', padding: '12px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
      }}>
        <span style={{ color: '#9ca3af', fontSize: '13px', fontFamily: 'Arial, sans-serif', fontWeight: '600' }}>
          {ATTEST_LABELS[consult?.type ?? 'MEDICALE']} — Consultation #{id}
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
      <div style={{ background: '#c8c8c8', padding: '32px 16px', minHeight: 'calc(100vh - 53px)' }}>

        {/* ── A4 Document ── */}
        <div className="doc-page" style={{
          position: 'relative',
          width: '210mm', minHeight: '297mm', background: 'white',
          margin: '0 auto', boxShadow: '0 12px 40px rgba(0,0,0,0.22)',
          display: 'flex', flexDirection: 'column',
          fontFamily: 'Georgia, "Times New Roman", serif',
        }}>

          {/* ── Watermark ── */}
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            pointerEvents: 'none', overflow: 'hidden',
            backgroundImage: watermarkUrl,
            backgroundRepeat: 'repeat',
            backgroundSize: '320px 220px',
          }} />

          {/* ── Compact header: image left + ref/date right ── */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 36px 0', gap: '16px' }}>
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
          <div style={{ position: 'relative', margin: '20px 36px 0', padding: '11px 0', background: '#155c32', borderRadius: '5px', textAlign: 'center' }}>
            <p style={{ color: 'white', fontWeight: '900', fontSize: '14.5px', letterSpacing: '0.14em', fontFamily: 'Arial, sans-serif', margin: 0, textTransform: 'uppercase' }}>
              {ATTEST_LABELS[consult?.type ?? 'MEDICALE']}
            </p>
          </div>

          {/* ── Body ── */}
          <div style={{ position: 'relative', padding: '26px 44px 0', flex: 1, color: '#1a1a1a', lineHeight: '1.9', fontSize: '12px' }}>

            <p>
              Je soussigné, le Docteur <strong>Amadou P. K. KOITA</strong>, Médecin Chef du Centre Régional
              des Œuvres Universitaires Sociales de Ziguinchor (CROUS/Z), certifie que :
            </p>

            {/* Patient info box */}
            <div style={{
              border: '1.5px solid #155c32', borderRadius: '6px',
              padding: '14px 20px', margin: '18px 0', background: '#f7fdf9',
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: '700', color: '#155c32', width: '140px', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                      Nom &amp; Prénom :
                    </td>
                    <td style={{ fontWeight: '800', fontSize: '13px', letterSpacing: '0.03em' }}>
                      {civilite}&nbsp;{prenom.toUpperCase()}&nbsp;{nom.toUpperCase()}
                    </td>
                  </tr>
                  {dossier?.ncs && (
                    <tr>
                      <td style={{ fontWeight: '700', color: '#155c32', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                        NCS :
                      </td>
                      <td style={{ fontFamily: 'Courier New, monospace', fontWeight: '700' }}>
                        {dossier.ncs}
                      </td>
                    </tr>
                  )}
                  {cni && (
                    <tr>
                      <td style={{ fontWeight: '700', color: '#155c32', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                        CNI :
                      </td>
                      <td style={{ fontFamily: 'Courier New, monospace', fontWeight: '700' }}>
                        {cni}
                      </td>
                    </tr>
                  )}
                  {genreLabel && (
                    <tr>
                      <td style={{ fontWeight: '700', color: '#155c32', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                        Genre :
                      </td>
                      <td>{genreLabel}</td>
                    </tr>
                  )}
                  {dateNaiss && (
                    <tr>
                      <td style={{ fontWeight: '700', color: '#155c32', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                        Date de naissance :
                      </td>
                      <td>{fmtDate(dateNaiss)}</td>
                    </tr>
                  )}
                  {dossier?.formation && (
                    <tr>
                      <td style={{ fontWeight: '700', color: '#155c32', paddingBottom: '6px', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                        Formation :
                      </td>
                      <td style={{ fontSize: '11px' }}>{dossier.formation}</td>
                    </tr>
                  )}
                  <tr>
                    <td style={{ fontWeight: '700', color: '#155c32', fontFamily: 'Arial, sans-serif', fontSize: '11px', verticalAlign: 'top' }}>
                      Qualité :
                    </td>
                    <td>{typeLabel}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p style={{ textAlign: 'justify' }}>
              a été <strong>reçu(e) en {VISIT_LABELS[consult?.type ?? 'MEDICALE']}</strong> au Service Médical du CROUS/Z,
              en date du{' '}
              <strong style={{ color: '#155c32', textDecoration: 'underline' }}>
                {consult?.date ? fmtDate(consult.date) : '—'}
              </strong>.
            </p>

            <p style={{ marginTop: '14px' }}>
              Par conséquent, {pronoun} est <strong>{participe} apte</strong>.
            </p>

            <p style={{ textAlign: 'justify', marginTop: '14px' }}>
              En foi de quoi, la présente attestation est délivrée à l&apos;intéressé(e) sur sa demande,
              pour lui servir et valoir ce que de droit.
            </p>

            {/* Signature block */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '100px' }}>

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
                <p style={{ fontWeight: '800', fontFamily: 'Arial, sans-serif', fontSize: '12px', margin: 0 }}>
                  Le Médecin Chef
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/cachet_signature_transparent.png"
                  alt="Signature et cachet du Médecin Chef"
                  style={{ width: '200px', marginTop: '6px', display: 'block', marginLeft: 'auto', marginRight: 'auto' }}
                />
              </div>
            </div>
          </div>

          {/* ── Footer ── */}
          <div style={{ position: 'relative', marginTop: '32px' }}>
            <div style={{ height: '3px', background: '#155c32' }} />
            <div style={{
              background: '#1a1a1a', padding: '7px 36px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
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
              <span style={{ fontSize: '8px', color: '#9ca3af', fontFamily: 'Arial', textAlign: 'right' }}>
                Université Assane Seck de Ziguinchor — Diabir
              </span>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}
