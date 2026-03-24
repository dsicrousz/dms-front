'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { formatDate, formatDateTime, STATUT_PRESCRIPTION } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  ArrowLeft, Plus, Pill, AlertTriangle, Calendar,
  Thermometer, HeartPulse, Activity, Weight, Ruler,
  Gauge, Droplets, Wind, Brain, Stethoscope, FileText,
  Eye, ClipboardList, Frown, Meh, Smile, Printer,
  Pencil, Trash2, ChevronRight, X, Search, PackageX, Package,
  SmilePlus, HeartHandshake, MapPin, Send, CheckCircle2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getTypeConfig, type TypeConsultation } from '@/components/consultations/consultationTypes';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';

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
  poids?: number;
  taille?: number;
  saturationEnOxygene?: number;
  glycemie?: number;
  scoreDeDouleur?: number;
  frequenceRespiratoire?: number;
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
  codePathologie?: string | null;
  categoriePathologie?: string | null;
  dossier?: {
    id: number; ncs?: string;
    nomEtudiant?: string | null; prenomEtudiant?: string | null;
    genreEtudiant?: string | null; dateNaissanceEtudiant?: string | null;
    patient?: { nom: string; prenom: string; sexe?: string | null; dateNaissance?: string | null; telephone?: string | null };
  };
  prescriptions?: Prescription[];
  utilisateur?: { id: number; nom: string; prenom: string; role?: string } | null;
}

interface LignePrescription {
  medicament: string;
  dosage?: string;
  posologie?: string;
  duree?: number;
  quantite?: number;
  instructions?: string;
}

interface Prescription {
  id: number;
  numero: string;
  datePrescription: string;
  statut: string;
  estUrgente: boolean;
  aRenouveler: boolean;
  notes?: string;
  lignes: LignePrescription[];
}

// ── Print ordonnance ──────────────────────────────────────────────────────────

function printOrdonnance(p: Prescription, consultation: ConsultationDetail | undefined) {
  const patient = consultation?.dossier?.patient;
  const dossier = consultation?.dossier;
  const patientName = patient
    ? `${patient.prenom} ${patient.nom}`
    : (dossier?.prenomEtudiant || dossier?.nomEtudiant)
      ? `${dossier.prenomEtudiant ?? ''} ${dossier.nomEtudiant ?? ''}`.trim()
      : '—';
  const ncs = consultation?.dossier?.ncs ?? `Dossier #${consultation?.dossier?.id ?? ''}`;
  const dateP = new Date(p.datePrescription).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

  const lignesHtml = p.lignes.map((l, i) => `
    <div class="ligne">
      <div class="ligne-num">${i + 1}</div>
      <div class="ligne-body">
        <div class="med-name">${l.medicament}${l.dosage ? ` <span class="dosage">${l.dosage}</span>` : ''}</div>
        <div class="med-detail">
          ${l.posologie ? `<span>Posologie : <b>${l.posologie}</b></span>` : ''}
          ${l.duree ? `<span>Durée : <b>${l.duree} jour${l.duree > 1 ? 's' : ''}</b></span>` : ''}
          ${l.quantite ? `<span>Quantité : <b>${l.quantite}</b></span>` : ''}
        </div>
        ${l.instructions ? `<div class="instructions">↳ ${l.instructions}</div>` : ''}
      </div>
    </div>
  `).join('');

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<title>Ordonnance ${p.numero}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Georgia', serif; font-size: 13px; color: #1a1a2e; background: #fff; padding: 24px 32px; }
  .page { max-width: 720px; margin: 0 auto; }

  /* Header */
  .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #155c32; padding-bottom: 12px; margin-bottom: 20px; }
  .header-left { display: flex; align-items: center; gap: 12px; }
  .header-img { height: 64px; width: auto; display: block; }
  .header-text { line-height: 1.4; }
  .header-title { font-size: 10px; font-weight: bold; color: #155c32; text-transform: uppercase; letter-spacing: 1px; }
  .header-sub { font-size: 10px; color: #555; }
  .header-right { text-align: right; }
  .doc-title { font-size: 14px; font-weight: bold; color: #155c32; letter-spacing: 2px; text-transform: uppercase; border: 2px solid #155c32; padding: 6px 16px; }
  .urgente-badge { background: #dc2626; color: white; font-size: 10px; font-weight: bold; padding: 3px 10px; border-radius: 4px; margin-top: 6px; display: inline-block; letter-spacing: 1px; }

  /* Meta */
  .meta-row { display: flex; gap: 32px; margin-bottom: 16px; font-size: 12px; }
  .meta-item label { color: #666; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; display: block; }
  .meta-item span { font-weight: bold; }

  /* Patient box */
  .patient-box { border: 1px solid #1a3c5e; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; background: #f0f6ff; }
  .patient-box-title { font-size: 10px; font-weight: bold; color: #1a3c5e; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
  .patient-fields { display: flex; gap: 40px; }
  .patient-field label { font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; display: block; }
  .patient-field span { font-size: 14px; font-weight: bold; color: #1a1a2e; }

  /* Lignes */
  .lignes-title { font-size: 11px; font-weight: bold; color: #1a3c5e; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; border-bottom: 1px solid #ccc; padding-bottom: 6px; }
  .ligne { display: flex; gap: 12px; margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px dotted #ddd; }
  .ligne:last-child { border-bottom: none; }
  .ligne-num { width: 22px; height: 22px; background: #1a3c5e; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: bold; flex-shrink: 0; margin-top: 1px; }
  .ligne-body { flex: 1; }
  .med-name { font-size: 14px; font-weight: bold; color: #1a1a2e; }
  .dosage { font-size: 12px; font-weight: normal; color: #555; }
  .med-detail { display: flex; gap: 20px; margin-top: 4px; font-size: 11px; color: #444; flex-wrap: wrap; }
  .med-detail b { color: #1a1a2e; }
  .instructions { font-size: 11px; color: #666; font-style: italic; margin-top: 3px; }

  /* Notes */
  .notes-box { background: #fffbeb; border: 1px solid #f59e0b; border-radius: 6px; padding: 10px 14px; margin-top: 16px; font-size: 12px; color: #92400e; }
  .notes-box strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }

  /* Validity */
  .validity { text-align: center; font-size: 11px; color: #666; margin: 18px 0; font-style: italic; }

  /* Footer */
  .footer { display: flex; justify-content: flex-end; margin-top: 32px; padding-top: 20px; border-top: 1px solid #ccc; }
  .signature-block { text-align: center; width: 220px; }
  .signature-block p { font-size: 11px; color: #666; }
  .signature-line { border-bottom: 1px solid #333; height: 48px; margin: 10px 0; }
  .signature-block small { font-size: 10px; color: #888; }

  /* Print actions */
  .actions { display: flex; gap: 12px; justify-content: center; margin-bottom: 24px; }
  .btn { padding: 8px 20px; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: bold; }
  .btn-print { background: #1a3c5e; color: white; }
  .btn-close { background: #f1f5f9; color: #333; border: 1px solid #ccc; }
  @media print { .actions { display: none !important; } }
</style>
</head>
<body>
<div class="page">
  <div class="actions">
    <button class="btn btn-print" onclick="window.print()">🖨 Imprimer</button>
    <button class="btn btn-close" onclick="window.close()">✕ Fermer</button>
  </div>

  <div class="header">
    <div class="header-left">
      <img class="header-img" src="${baseUrl}/En-tete%20Officielle%20CROUSZ.png" alt="CROUS/Z" />
      <div class="header-text">
        <div class="header-title">Service Médical — CROUS/Z</div>
        <div class="header-sub">Université Assane Seck de Ziguinchor</div>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">Ordonnance Médicale</div>
      ${p.estUrgente ? '<div class="urgente-badge">⚠ URGENTE</div>' : ''}
    </div>
  </div>

  <div class="meta-row">
    <div class="meta-item"><label>N° Ordonnance</label><span>${p.numero}</span></div>
    <div class="meta-item"><label>Date</label><span>${dateP}</span></div>
    ${p.aRenouveler ? `<div class="meta-item"><label style="color:#2563eb">Renouvellement</label><span style="color:#2563eb">↺ À renouveler</span></div>` : ''}
  </div>

  <div class="patient-box">
    <div class="patient-box-title">Informations patient</div>
    <div class="patient-fields">
      <div class="patient-field"><label>Nom & Prénom</label><span>${patientName}</span></div>
      <div class="patient-field"><label>N° Dossier (NCS)</label><span>${ncs}</span></div>
    </div>
  </div>

  <div class="lignes-title">Prescriptions (${p.lignes.length} médicament${p.lignes.length > 1 ? 's' : ''})</div>
  ${lignesHtml}

  ${p.notes ? `<div class="notes-box"><strong>Notes du médecin</strong>${p.notes}</div>` : ''}

  ${p.aRenouveler ? `<div class="validity" style="color:#2563eb;font-style:normal;font-weight:bold">↺ Ordonnance renouvelable — à renouveler selon les instructions du médecin.</div>` : ''}

  <div class="footer">
    <div class="signature-block">
      <p>Signature et cachet du médecin</p>
      <div class="signature-line"></div>
      <small>Dr. ___________________________</small>
    </div>
  </div>
</div>
<script>
  window.onload = function() {
    setTimeout(function() { window.print(); }, 400);
  };
</script>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=800,height=900,scrollbars=yes');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

// ── Print consultation summary ─────────────────────────────────────────────────

function printConsultationSummary(c: ConsultationDetail) {
  const patient = c.dossier?.patient;
  const dossierS = c.dossier;
  const patientName = patient
    ? `${patient.prenom} ${patient.nom}`
    : (dossierS?.prenomEtudiant || dossierS?.nomEtudiant)
      ? `${dossierS.prenomEtudiant ?? ''} ${dossierS.nomEtudiant ?? ''}`.trim()
      : '—';
  const ncs = c.dossier?.ncs ?? `Dossier #${c.dossier?.id ?? ''}`;
  const dateC = new Date(c.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const auteur = c.utilisateur ? `${c.utilisateur.prenom} ${c.utilisateur.nom}` : '—';
  const TYPE_LABELS: Record<string, string> = { MEDICALE: 'Médicale', DENTAIRE: 'Dentaire', PSYCHO_SOCIALE: 'Psycho-sociale' };
  const typeLabel = TYPE_LABELS[c.type ?? 'MEDICALE'] ?? 'Médicale';
  const baseUrl2 = typeof window !== 'undefined' ? window.location.origin : '';

  const field = (label: string, val?: string | number | null) =>
    val != null && val !== '' ? `<tr><td class="field-label">${label}</td><td class="field-val">${val}</td></tr>` : '';

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"/>
<title>Résumé consultation #${c.id}</title>
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:'Georgia',serif; font-size:12px; color:#1a1a2e; background:#fff; padding:28px 36px; }
  .page { max-width:720px; margin:0 auto; }
  .hd { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #155c32; padding-bottom:12px; margin-bottom:16px; }
  .hd-left { display:flex; align-items:center; gap:10px; }
  .hd-img { height:60px; width:auto; display:block; }
  .hd-text .org { font-size:10px; font-weight:bold; color:#155c32; text-transform:uppercase; letter-spacing:1px; }
  .hd-text .sub { font-size:10px; color:#555; }
  .doc-type { font-size:14px; font-weight:bold; color:#155c32; border:2px solid #155c32; padding:5px 14px; letter-spacing:1px; text-transform:uppercase; }
  .patient-box { border:1px solid #1a3c5e; border-radius:6px; padding:10px 14px; margin-bottom:14px; background:#f0f6ff; }
  .patient-box .pb-title { font-size:10px; font-weight:bold; color:#1a3c5e; text-transform:uppercase; letter-spacing:1px; margin-bottom:6px; }
  .patient-box .pb-row { display:flex; gap:32px; }
  .patient-box .pb-item label { font-size:10px; color:#666; text-transform:uppercase; letter-spacing:0.5px; display:block; }
  .patient-box .pb-item span { font-size:13px; font-weight:bold; color:#1a1a2e; }
  h2 { font-size:11px; font-weight:bold; color:#1a3c5e; text-transform:uppercase; letter-spacing:1px; margin:14px 0 8px; border-bottom:1px solid #ccc; padding-bottom:4px; }
  table.fields { width:100%; border-collapse:collapse; margin-bottom:8px; }
  table.fields .field-label { width:35%; font-size:11px; color:#666; vertical-align:top; padding:4px 8px 4px 0; }
  table.fields .field-val { font-size:12px; color:#1a1a2e; padding:4px 0; }
  .actions { display:flex; gap:12px; justify-content:center; margin-bottom:20px; }
  .btn { padding:8px 20px; border:none; border-radius:6px; cursor:pointer; font-size:12px; font-weight:bold; }
  .btn-print { background:#1a3c5e; color:white; }
  .btn-close { background:#f1f5f9; color:#333; border:1px solid #ccc; }
  .footer { margin-top:28px; padding-top:14px; border-top:1px solid #ccc; display:flex; justify-content:flex-end; }
  .sig { text-align:center; width:200px; }
  .sig p { font-size:11px; color:#666; }
  .sig-line { border-bottom:1px solid #333; height:40px; margin:8px 0; }
  @media print { .actions { display:none!important; } }
</style>
</head><body><div class="page">
  <div class="actions">
    <button class="btn btn-print" onclick="window.print()">🖨 Imprimer</button>
    <button class="btn btn-close" onclick="window.close()">✕ Fermer</button>
  </div>
  <div class="hd">
    <div class="hd-left">
      <img class="hd-img" src="${baseUrl2}/En-tete%20Officielle%20CROUSZ.png" alt="CROUS/Z" />
      <div class="hd-text">
        <div class="org">Service Médical — CROUS/Z</div>
        <div class="sub">Université Assane Seck de Ziguinchor</div>
      </div>
    </div>
    <div class="doc-type">Résumé de Consultation</div>
  </div>
  <div class="patient-box">
    <div class="pb-title">Patient</div>
    <div class="pb-row">
      <div class="pb-item"><label>Nom complet</label><span>${patientName}</span></div>
      ${c.dossier?.ncs ? `<div class="pb-item"><label>NCS</label><span>${ncs}</span></div>` : `<div class="pb-item"><label>Dossier</label><span>${ncs}</span></div>`}
      <div class="pb-item"><label>Type</label><span>${typeLabel}</span></div>
      <div class="pb-item"><label>Date</label><span>${dateC}</span></div>
    </div>
  </div>
  ${c.plaintes ? `<h2>Motif / Plaintes</h2><p style="font-size:12px;color:#1a1a2e;line-height:1.6">${c.plaintes}</p>` : ''}
  ${c.examens ? `<h2>Examen clinique</h2><p style="font-size:12px;color:#1a1a2e;line-height:1.6">${c.examens}</p>` : ''}
  ${c.diagnostic ? `<h2>Diagnostic</h2><p style="font-size:13px;font-weight:bold;color:#1a1a2e;line-height:1.6">${c.diagnostic}</p>` : ''}
  ${c.codePathologie ? `<p style="font-size:11px;color:#555;margin-top:4px">Code pathologie : <b>${c.codePathologie}</b>${c.categoriePathologie ? ` — ${c.categoriePathologie}` : ''}</p>` : ''}
  ${c.recommandations ? `<h2>Recommandations</h2><p style="font-size:12px;color:#1a1a2e;line-height:1.6">${c.recommandations}</p>` : ''}
  ${c.prochainRdv ? `<h2>Prochain rendez-vous</h2><p style="font-size:12px;font-weight:bold;color:#1a3c5e">${new Date(c.prochainRdv).toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'})}</p>` : ''}
  <div class="footer">
    <div class="sig">
      <p>Signature du praticien</p>
      <div class="sig-line"></div>
      <p style="font-size:10px;color:#555">${c.utilisateur ? `${c.utilisateur.prenom} ${c.utilisateur.nom}` : 'Dr. ___________________________'}</p>
    </div>
  </div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();},400);};</script>
</body></html>`;

  const w = window.open('', '_blank', 'width=800,height=900,scrollbars=yes');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

interface MedResult {
  id: number;
  dci: string;
  nomCommercial?: string;
  dosage?: string;
  forme?: string;
  stockActuel: number;
  stockMinimal: number;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const prescriptionSchema = z.object({
  estUrgente: z.boolean().optional(),
  aRenouveler: z.boolean().optional(),
  notes: z.string().optional(),
  lignes: z.array(z.object({
    medicament: z.string().min(1, 'Médicament requis'),
    dosage: z.string().optional(),
    posologie: z.string().optional(),
    duree: z.string().optional(),
    quantite: z.string().optional(),
    instructions: z.string().optional(),
  })).min(1, 'Au moins une ligne requise'),
});
type PrescriptionForm = z.infer<typeof prescriptionSchema>;

const EMPTY_LIGNE = { medicament: '', dosage: '', posologie: '', duree: '', quantite: '', instructions: '' };

// ─── MedicamentCombobox ───────────────────────────────────────────────────────

function stockStatus(m: MedResult) {
  if (m.stockActuel === 0)
    return { label: 'Rupture', level: 'rupture' as const };
  if (m.stockActuel <= m.stockMinimal)
    return { label: 'Stock faible', level: 'faible' as const };
  return { label: 'En stock', level: 'ok' as const };
}

function MedicamentCombobox({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [query, setQuery]   = useState(value);
  const [open, setOpen]     = useState(false);
  const [stock, setStock]   = useState<{ actuel: number; minimum: number } | null>(null);
  const [debounced, setDebounced] = useState('');
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });
  const inputRef   = useRef<HTMLInputElement>(null);
  const dropRef    = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 280);
    return () => clearTimeout(t);
  }, [query]);

  const updateDropPos = useCallback(() => {
    if (!inputRef.current) return;
    const r = inputRef.current.getBoundingClientRect();
    setDropPos({ top: r.bottom + 4, left: r.left, width: r.width });
  }, []);

  // Close on outside click (checks both input wrapper and portal dropdown)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        inputRef.current?.parentElement?.contains(target) ||
        dropRef.current?.contains(target)
      ) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Reposition on scroll/resize
  useEffect(() => {
    if (!open) return;
    const handler = () => { updateDropPos(); };
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
  }, [open, updateDropPos]);

  const { data: suggestions = [], isFetching, isError: searchError } = useQuery<MedResult[]>({
    queryKey: ['med-search', debounced],
    queryFn: async () => {
      const res = await api.get(`/medicaments/search?q=${encodeURIComponent(debounced)}`);
      const raw = res.data?.data ?? res.data;
      return Array.isArray(raw) ? raw : [];
    },
    enabled: debounced.length >= 2,
    staleTime: 30_000,
    retry: false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    onChange(e.target.value);
    setStock(null);
    updateDropPos();
    setOpen(true);
  };

  const handleFocus = () => {
    updateDropPos();
    if (query.length >= 2) setOpen(true);
  };

  const handleSelect = (m: MedResult) => {
    const name = m.dosage ? `${m.dci} ${m.dosage}` : m.dci;
    setQuery(name);
    onChange(name);
    setStock({ actuel: m.stockActuel, minimum: m.stockMinimal });
    setOpen(false);
  };

  const rupture = stock?.actuel === 0;
  const faible  = stock != null && !rupture && stock.actuel <= stock.minimum;

  const showDropdown = open && debounced.length >= 2;

  const dropdown = showDropdown ? (
    <div
      ref={dropRef}
      style={{ position: 'fixed', top: dropPos.top, left: dropPos.left, width: dropPos.width, zIndex: 9999 }}
      className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto"
    >
      {isFetching && (
        <div className="flex items-center gap-2 px-4 py-3 text-xs text-[var(--text-muted)]">
          <div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin shrink-0" />
          Recherche en cours…
        </div>
      )}
      {!isFetching && searchError && (
        <div className="px-4 py-3 text-xs text-red-500">Erreur de recherche. Vérifiez la connexion.</div>
      )}
      {!isFetching && !searchError && suggestions.length === 0 && (
        <div className="px-4 py-3 text-xs text-[var(--text-muted)]">Aucun médicament trouvé pour « {debounced} »</div>
      )}
      {suggestions.map((m) => {
        const s = stockStatus(m);
        return (
          <button
            key={m.id}
            type="button"
            onMouseDown={(e) => { e.preventDefault(); handleSelect(m); }}
            className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[var(--card-hover)] transition-colors border-b border-[var(--border)] last:border-0"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--text)] truncate">{m.dci}</span>
                {m.dosage && <span className="text-xs text-[var(--text-muted)] shrink-0">{m.dosage}</span>}
                {m.forme && <span className="text-[10px] text-[var(--text-faint)] shrink-0">{m.forme}</span>}
              </div>
              {m.nomCommercial && (
                <p className="text-xs text-[var(--text-faint)] truncate mt-0.5">{m.nomCommercial}</p>
              )}
            </div>
            <span className={cn(
              'shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap',
              s.level === 'ok'      && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
              s.level === 'faible'  && 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
              s.level === 'rupture' && 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
            )}>
              {s.level === 'ok'      && `${m.stockActuel} en stock`}
              {s.level === 'faible'  && `${m.stockActuel} (faible)`}
              {s.level === 'rupture' && 'Rupture'}
            </span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div className="col-span-2">
      <label className="block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
        Médicament *
      </label>

      <div className="relative">
        <input
          ref={inputRef}
          value={query}
          onChange={handleChange}
          onFocus={handleFocus}
          placeholder="Rechercher dans le catalogue ou saisir manuellement…"
          className={cn(
            'block w-full rounded-xl border px-4 py-2.5 text-sm pr-9',
            'bg-[var(--surface)] dark:bg-[var(--card)] text-[var(--text)] placeholder:text-[var(--text-faint)]',
            'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
            'hover:border-[var(--border-hover)] transition-all',
            rupture ? 'border-red-400 dark:border-red-600'
            : faible  ? 'border-amber-400 dark:border-amber-600'
            : 'border-[var(--border)]',
          )}
        />
        {isFetching
          ? <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
          : <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
        }
      </div>

      {/* Stock warning (inline, below input) */}
      <AnimatePresence>
        {rupture && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium overflow-hidden">
            <PackageX size={12} className="shrink-0" />
            Rupture de stock — le patient devra s'approvisionner en pharmacie externe
          </motion.div>
        )}
        {faible && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium overflow-hidden">
            <Package size={12} className="shrink-0" />
            Stock faible — {stock.actuel} unité{stock.actuel > 1 ? 's' : ''} disponible{stock.actuel > 1 ? 's' : ''} en pharmacie
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dropdown rendered in a portal to escape modal overflow clipping */}
      {typeof document !== 'undefined' && createPortal(dropdown, document.body)}
    </div>
  );
}

// ─── Vital sign card config ───────────────────────────────────────────────────

const vitalConfig: { key: string; label: string; unit: string; icon: React.ElementType; color: string; gradient: string }[] = [
  { key: 'temperature',          label: 'Température',        unit: '°C',   icon: Thermometer, color: 'text-orange-500', gradient: 'from-orange-500 to-red-500' },
  { key: 'pressionArterielle',   label: 'Pression artérielle', unit: 'mmHg', icon: HeartPulse,  color: 'text-red-500',    gradient: 'from-red-500 to-rose-600' },
  { key: 'frequenceCardiaque',   label: 'Fréq. cardiaque',    unit: 'bpm',  icon: Activity,    color: 'text-rose-500',   gradient: 'from-rose-500 to-pink-600' },
  { key: 'frequenceRespiratoire', label: 'Fréq. respiratoire', unit: '/min', icon: Wind,        color: 'text-cyan-500',   gradient: 'from-cyan-500 to-blue-600' },
  { key: 'saturationEnOxygene',  label: 'SpO₂',               unit: '%',    icon: Gauge,       color: 'text-blue-500',   gradient: 'from-blue-500 to-indigo-600' },
  { key: 'glycemie',             label: 'Glycémie',           unit: 'g/L',  icon: Droplets,    color: 'text-purple-500', gradient: 'from-purple-500 to-violet-600' },
  { key: 'poids',                label: 'Poids',              unit: 'kg',   icon: Weight,      color: 'text-emerald-500', gradient: 'from-emerald-500 to-teal-600' },
  { key: 'taille',               label: 'Taille',             unit: 'cm',   icon: Ruler,       color: 'text-indigo-500', gradient: 'from-indigo-500 to-blue-600' },
  { key: 'etatDeConscience',     label: 'Conscience',         unit: '',     icon: Brain,       color: 'text-amber-500',  gradient: 'from-amber-500 to-orange-600' },
];

const clinicalSections = [
  { key: 'plaintes',    label: 'Plaintes & Motifs',       icon: ClipboardList, gradient: 'from-blue-500 to-indigo-600',   cardBg: 'bg-blue-50/60 dark:bg-blue-950/15',    cardBorder: 'border-blue-200/70 dark:border-blue-800/30' },
  { key: 'diagnostic',  label: 'Diagnostic',              icon: Stethoscope,   gradient: 'from-emerald-500 to-teal-600',   cardBg: 'bg-emerald-50/60 dark:bg-emerald-950/15', cardBorder: 'border-emerald-200/70 dark:border-emerald-800/30' },
  { key: 'examens',     label: 'Examens & Observations',  icon: Eye,           gradient: 'from-violet-500 to-purple-600',  cardBg: 'bg-violet-50/60 dark:bg-violet-950/15', cardBorder: 'border-violet-200/70 dark:border-violet-800/30' },
  // Dentaire
  { key: 'examenDentaire', label: 'Examen dentaire',      icon: SmilePlus,     gradient: 'from-emerald-500 to-teal-600',   cardBg: 'bg-emerald-50/60 dark:bg-emerald-950/15', cardBorder: 'border-emerald-200/70 dark:border-emerald-800/30' },
  { key: 'notesDentaire',  label: 'Notes dentaires',      icon: SmilePlus,     gradient: 'from-teal-500 to-cyan-600',      cardBg: 'bg-teal-50/60 dark:bg-teal-950/15',     cardBorder: 'border-teal-200/70 dark:border-teal-800/30' },
  // Psycho-sociale
  { key: 'motifPsychoSocial',       label: 'Motif psycho-social',     icon: HeartHandshake, gradient: 'from-violet-500 to-purple-600', cardBg: 'bg-violet-50/60 dark:bg-violet-950/15', cardBorder: 'border-violet-200/70 dark:border-violet-800/30' },
  { key: 'evaluationPsychologique',  label: 'Évaluation psychologique', icon: HeartHandshake, gradient: 'from-purple-500 to-pink-600',  cardBg: 'bg-purple-50/60 dark:bg-purple-950/15', cardBorder: 'border-purple-200/70 dark:border-purple-800/30' },
  { key: 'antecedentsPsy',           label: 'Antécédents psy.',        icon: FileText,       gradient: 'from-pink-500 to-rose-600',    cardBg: 'bg-pink-50/60 dark:bg-pink-950/15',     cardBorder: 'border-pink-200/70 dark:border-pink-800/30' },
  { key: 'recommandations',          label: 'Recommandations',         icon: MapPin,         gradient: 'from-blue-500 to-indigo-600',  cardBg: 'bg-blue-50/60 dark:bg-blue-950/15',     cardBorder: 'border-blue-200/70 dark:border-blue-800/30' },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ConsultationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();

  const [rxOpen, setRxOpen]         = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [textModal, setTextModal]   = useState<{ title: string; html: string } | null>(null);
  const [error, setError]           = useState('');

  const canEdit   = user?.role !== 'USER';
  const canManage = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const { data: consultation, isLoading } = useQuery({
    queryKey: ['consultation', id],
    queryFn: async () => {
      const res = await api.get(`/consultations/${id}`);
      return (res.data.data ?? res.data) as ConsultationDetail;
    },
  });

  // ── Prescription form ──────────────────────────────────────────────────────

  const { register, handleSubmit, reset, control, formState: { isSubmitting, errors } } = useForm<PrescriptionForm>({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: { estUrgente: false, aRenouveler: false, lignes: [EMPTY_LIGNE] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lignes' });

  const openRx = () => {
    setError('');
    reset({ estUrgente: false, aRenouveler: false, lignes: [EMPTY_LIGNE] });
    setRxOpen(true);
  };

  const createPrescription = useMutation({
    mutationFn: (data: PrescriptionForm) => api.post('/prescriptions', {
      ...data,
      consultationId: Number(id),
      lignes: data.lignes.map((l) => ({
        ...l,
        duree:    l.duree    ? Number(l.duree)    : undefined,
        quantite: l.quantite ? Number(l.quantite) : undefined,
      })),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['consultation', id] });
      setRxOpen(false);
      reset({ estUrgente: false, aRenouveler: false, lignes: [EMPTY_LIGNE] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  // ── Delete ─────────────────────────────────────────────────────────────────

  const deleteConsultation = useMutation({
    mutationFn: () => api.delete(`/consultations/${id}`),
    onSuccess: () => router.push('/consultations'),
    onError: (err) => setError(getErrorMessage(err)),
  });

  const [attestationSent, setAttestationSent] = useState(false);
  const sendAttestation = useMutation({
    mutationFn: () => api.post(`/consultations/${id}/envoyer-attestation`),
    onSuccess: () => { setAttestationSent(true); setTimeout(() => setAttestationSent(false), 4000); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  // ── Psycho-social history (score bien-être) ───────────────────────────────

  const dossierId = consultation?.dossier?.id;
  const { data: psychoHistory } = useQuery({
    queryKey: ['consult-psycho-history', dossierId],
    queryFn: async () => {
      const res = await api.get(`/consultations/dossier/${dossierId}?type=PSYCHO_SOCIALE&limit=50`);
      const raw = (res.data.data ?? res.data) as { data?: any[]; meta?: any } | any[];
      const list = Array.isArray(raw) ? raw : (raw as any).data ?? [];
      return (list as { id: number; date: string; scoreBienEtre?: number | null }[])
        .filter((c) => c.scoreBienEtre != null)
        .reverse();
    },
    enabled: consultation?.type === 'PSYCHO_SOCIALE' && !!dossierId,
  });

  if (isLoading) return <><Header title="Consultation" /><PageSpinner /></>;

  const dossierData = consultation?.dossier;
  const isEtudiant = !!dossierData?.ncs;
  const patientFullName = dossierData?.patient
    ? `${dossierData.patient.prenom} ${dossierData.patient.nom}`
    : (dossierData?.prenomEtudiant || dossierData?.nomEtudiant)
      ? `${dossierData.prenomEtudiant ?? ''} ${dossierData.nomEtudiant ?? ''}`.trim()
      : null;
  const patientLabel = patientFullName ?? (isEtudiant ? `NCS: ${dossierData?.ncs}` : '—');
  const patientGenre = isEtudiant ? dossierData?.genreEtudiant : dossierData?.patient?.sexe;
  const patientGenreLabel = patientGenre === 'M' || patientGenre === 'MASCULIN' ? 'Masculin'
    : patientGenre === 'F' || patientGenre === 'FEMININ' ? 'Féminin' : null;
  const patientDob = isEtudiant ? dossierData?.dateNaissanceEtudiant : dossierData?.patient?.dateNaissance;
  const patientAge = patientDob
    ? Math.floor((Date.now() - new Date(patientDob).getTime()) / (365.25 * 24 * 3600 * 1000))
    : null;

  const consultType = consultation?.type ?? 'MEDICALE';
  const typeConf = getTypeConfig(consultType);
  const TypeIcon = typeConf.icon;

  const presentVitals = vitalConfig.filter(({ key }) => {
    const v = (consultation as any)?.[key];
    return v != null && v !== '' && v !== 0;
  });

  const bmi = consultation?.poids && consultation?.taille
    ? (consultation.poids / ((consultation.taille / 100) ** 2)).toFixed(1)
    : null;

  const painScore = consultation?.scoreDeDouleur;
  const painColor = painScore != null ? (painScore <= 3 ? 'emerald' : painScore <= 6 ? 'amber' : 'red') : null;
  const painLabel = painScore != null
    ? painScore === 0 ? 'Aucune douleur' : painScore <= 3 ? 'Douleur légère' : painScore <= 6 ? 'Douleur modérée' : painScore <= 8 ? 'Douleur intense' : 'Douleur insupportable'
    : '';
  const painEmoji = painScore != null
    ? painScore <= 2 ? '😊' : painScore <= 4 ? '😐' : painScore <= 6 ? '😟' : painScore <= 8 ? '😫' : '🤯'
    : '';

  const activeClinical = clinicalSections.filter(s => !!(consultation as any)?.[s.key]);

  return (
    <>
      <Header
        title={`${typeConf.shortLabel} — ${patientLabel}`}
        breadcrumbs={[{ label: 'Consultations', href: '/consultations' }, { label: `#${id}` }]}
      />

      <div className="flex-1 p-6 lg:p-8 space-y-6 overflow-y-auto">

        {/* ── Top action bar ────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
          className="flex items-center justify-between flex-wrap gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft size={16} /> Retour
          </Button>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border', typeConf.bg, typeConf.border, typeConf.color)}>
              <TypeIcon size={12} /> {typeConf.shortLabel}
            </span>
            <div className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] mr-1">
              <Calendar size={14} className="text-[var(--text-faint)]" />
              {formatDateTime(consultation?.date)}
            </div>
            <Button variant="secondary" size="sm" onClick={() => printConsultationSummary(consultation!)}>
              <Printer size={14} /> Résumé
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.open(`/consultations/${id}/attestation`, '_blank')}>
              <FileText size={14} /> Attestation
            </Button>
            {consultation?.dossier?.ncs && (
              <Button
                variant={attestationSent ? 'success' : 'secondary'}
                size="sm"
                loading={sendAttestation.isPending}
                onClick={() => sendAttestation.mutate()}
                title="Envoyer l'attestation par email à l'étudiant"
              >
                {attestationSent
                  ? <><CheckCircle2 size={14} /> Envoyée !</>
                  : <><Send size={14} /> Envoyer</>
                }
              </Button>
            )}
            {canManage && (
              <>
                <div className="w-px h-5 bg-[var(--border)] mx-0.5" />
                <Button variant="secondary" size="sm" onClick={() => router.push(`/consultations/${id}/modifier`)}>
                  <Pencil size={14} /> Modifier
                </Button>
                <Button variant="danger" size="sm" onClick={() => { setError(''); setDeleteOpen(true); }}>
                  <Trash2 size={14} /> Supprimer
                </Button>
              </>
            )}
          </div>
        </motion.div>

        {/* ── Patient + consultation summary ─────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.04 }} className="space-y-3">

          {/* Patient card */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl px-5 py-4 flex items-center gap-4">
            {/* Avatar */}
            <div className={cn(
              'w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0',
              patientGenre === 'F' || patientGenre === 'FEMININ'
                ? 'bg-gradient-to-br from-pink-500 to-rose-600'
                : 'bg-gradient-to-br from-blue-500 to-indigo-600',
            )}>
              {patientFullName ? patientFullName.charAt(0).toUpperCase() : '?'}
            </div>

            {/* Identity */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-base font-bold text-[var(--text)] truncate">
                  {patientFullName ?? '—'}
                </p>
                {isEtudiant && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                    Étudiant(e)
                  </span>
                )}
                {patientGenreLabel && (
                  <span className="text-xs text-[var(--text-muted)]">{patientGenreLabel}</span>
                )}
                {patientAge && (
                  <span className="text-xs text-[var(--text-muted)]">{patientAge} ans</span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {dossierData?.ncs && (
                  <span className="text-xs text-[var(--text-muted)] font-mono">NCS : {dossierData.ncs}</span>
                )}
                {dossierData?.patient?.telephone && (
                  <span className="text-xs text-[var(--text-muted)]">{dossierData.patient.telephone}</span>
                )}
                {dossierData?.id && (
                  <a href={`/dossiers/${dossierData.id}`} className="text-xs text-[var(--primary)] hover:underline">
                    Voir le dossier →
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Dossier', value: `#${dossierData?.id ?? '—'}`, sub: dossierData?.ncs ? `NCS: ${dossierData.ncs}` : null },
              { label: 'Prescriptions', value: String(consultation?.prescriptions?.length ?? 0), sub: 'ordonnance(s)' },
              { label: 'Praticien', value: consultation?.utilisateur ? `${consultation.utilisateur.prenom} ${consultation.utilisateur.nom}` : '—', sub: consultation?.codePathologie ?? (consultation?.categoriePathologie ?? null) },
              ...(consultType === 'DENTAIRE' ? [{ label: 'Soin dentaire', value: consultation?.typeSoinDentaire ?? '—', sub: consultation?.dentsTraitees ? `Dents: ${consultation.dentsTraitees}` : null }]
                : consultType === 'PSYCHO_SOCIALE' ? [{ label: 'Bien-être', value: consultation?.scoreBienEtre != null ? `${consultation.scoreBienEtre}/10` : '—', sub: consultation?.suiviPropose ?? null }]
                : [{ label: 'Signes vitaux', value: String(presentVitals.length), sub: `paramètre${presentVitals.length !== 1 ? 's' : ''} enregistré${presentVitals.length !== 1 ? 's' : ''}` }]),
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl px-4 py-3">
                <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-medium mb-0.5">{label}</p>
                <p className="text-sm font-bold text-[var(--text)] truncate">{value}</p>
                {sub && <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{sub}</p>}
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Vital signs grid ──────────────────────────────────────── */}
        {presentVitals.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.08 }}>
            <div className="flex items-center gap-2 mb-3">
              <HeartPulse size={16} className="text-rose-500" />
              <h3 className="text-sm font-bold text-[var(--text)]">Signes vitaux</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {presentVitals.map(({ key, label, unit, icon: Icon, gradient }) => {
                const val = (consultation as any)?.[key];
                return (
                  <Card key={key}>
                    <CardBody className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={cn('w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', gradient)}>
                          <Icon size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-medium truncate">{label}</p>
                          <p className="text-sm font-bold text-[var(--text)]">{val}{unit && <span className="text-xs text-[var(--text-muted)] ml-0.5 font-normal">{unit}</span>}</p>
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
              {bmi && (
                <Card>
                  <CardBody className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-sm shrink-0">
                        <Weight size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-medium">IMC</p>
                        <p className="text-sm font-bold text-[var(--text)]">{bmi}</p>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              )}
            </div>
          </motion.div>
        )}

        {/* ── Pain score ────────────────────────────────────────────── */}
        {painScore != null && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.12 }}>
            <Card>
              <CardBody className="p-5">
                <div className="flex items-center gap-5">
                  <div className={cn(
                    'w-16 h-16 rounded-2xl flex flex-col items-center justify-center text-white font-black shrink-0 shadow-lg',
                    painColor === 'emerald' ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25'
                    : painColor === 'amber' ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/25'
                    : 'bg-gradient-to-br from-red-500 to-rose-600 shadow-red-500/25',
                  )}>
                    <span className="text-2xl leading-none">{painEmoji}</span>
                    <span className="text-xs font-bold mt-0.5">{painScore}/10</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1">Évaluation de la douleur (EVA)</p>
                    <p className={cn('text-sm font-bold', painColor === 'emerald' ? 'text-emerald-600 dark:text-emerald-400' : painColor === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400')}>
                      {painLabel}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="relative flex-1 h-2.5 rounded-full overflow-hidden bg-[var(--border)]">
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 via-amber-400 to-red-600 rounded-full" />
                        <div className="absolute inset-y-0 right-0 bg-[var(--border)]" style={{ width: `${100 - (painScore / 10) * 100}%` }} />
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-faint)]">
                        <Smile size={10} /> <Meh size={10} /> <Frown size={10} />
                      </div>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          </motion.div>
        )}

        {/* ── Clinical notes ────────────────────────────────────────── */}
        {activeClinical.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.16 }}>
            <div className="flex items-center gap-2 mb-3">
              <FileText size={16} className="text-[var(--text-faint)]" />
              <h3 className="text-sm font-bold text-[var(--text)]">Notes cliniques</h3>
              <span className="text-xs text-[var(--text-faint)]">— cliquer pour lire en détail</span>
            </div>
            <div className={cn('grid gap-4',
              activeClinical.length === 1 ? 'grid-cols-1 max-w-xl'
              : activeClinical.length === 2 ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1 lg:grid-cols-3'
            )}>
              {activeClinical.map(({ key, label, icon: Icon, gradient, cardBg, cardBorder }, idx) => {
                const html = (consultation as any)[key] as string;
                return (
                  <motion.button
                    key={key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.16 + idx * 0.06 }}
                    onClick={() => setTextModal({ title: label, html })}
                    className={cn(
                      'w-full text-left rounded-2xl border p-5 transition-all duration-200 group',
                      'hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0',
                      cardBg, cardBorder,
                    )}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className={cn('w-8 h-8 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm', gradient)}>
                          <Icon size={14} />
                        </div>
                        <span className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">{label}</span>
                      </div>
                      <ChevronRight size={15} className="text-[var(--text-faint)] group-hover:text-[var(--text-muted)] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <div
                      className="text-sm text-[var(--text-muted)] line-clamp-4 [&_ul]:list-disc [&_ul]:ml-4 [&_ol]:list-decimal [&_ol]:ml-4 [&_p]:m-0 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:mb-1 [&_h3]:text-xs [&_h3]:font-semibold [&_strong]:font-semibold"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                    <p className="mt-3 text-xs font-semibold text-[var(--primary)] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                      <Eye size={11} /> Lire en détail
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ── Dental chart ──────────────────────────────────────────── */}
        {consultType === 'DENTAIRE' && consultation?.dentsTraitees && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.18 }}>
            <div className="flex items-center gap-2 mb-3">
              <SmilePlus size={16} className="text-teal-500" />
              <h3 className="text-sm font-bold text-[var(--text)]">Odontogramme — dents traitées</h3>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5">
              {(() => {
                const treated = new Set(
                  consultation.dentsTraitees!.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean),
                );
                const arch = (teeth: number[]) => (
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    {teeth.map((t) => {
                      const ts = String(t);
                      const active = treated.has(ts);
                      return (
                        <div key={t} className={cn(
                          'w-9 h-10 rounded-lg border-2 flex flex-col items-center justify-center text-[10px] font-bold transition-all',
                          active
                            ? 'bg-teal-500 border-teal-500 text-white shadow-md shadow-teal-500/30'
                            : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-faint)]',
                        )}>
                          <span>{t}</span>
                          {active && <span className="text-[6px] leading-none opacity-80">✓</span>}
                        </div>
                      );
                    })}
                  </div>
                );
                return (
                  <div className="space-y-2">
                    <p className="text-[10px] text-[var(--text-faint)] text-center uppercase tracking-wider mb-1">Mâchoire supérieure</p>
                    {arch([18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28])}
                    <div className="h-px bg-[var(--border)] mx-4 my-1" />
                    {arch([48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38])}
                    <p className="text-[10px] text-[var(--text-faint)] text-center uppercase tracking-wider mt-1">Mâchoire inférieure</p>
                    <p className="text-xs text-center text-[var(--text-muted)] mt-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-teal-500 inline-block" />
                        Traité · {treated.size} dent{treated.size > 1 ? 's' : ''}
                      </span>
                    </p>
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}

        {/* ── Psycho-social score evolution ─────────────────────────── */}
        {consultType === 'PSYCHO_SOCIALE' && psychoHistory && psychoHistory.length >= 2 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.18 }}>
            <div className="flex items-center gap-2 mb-3">
              <HeartHandshake size={16} className="text-violet-500" />
              <h3 className="text-sm font-bold text-[var(--text)]">Évolution du bien-être</h3>
              <span className="text-xs text-[var(--text-faint)]">— score sur 10 ({psychoHistory.length} séances)</span>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart
                  data={psychoHistory.map((c) => ({
                    date: new Date(c.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
                    score: c.scoreBienEtre,
                    current: c.id === Number(id) ? c.scoreBienEtre : null,
                  }))}
                  margin={{ top: 8, right: 12, bottom: 0, left: -24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 10]} allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload, label }: any) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2 shadow-xl text-xs">
                          <p className="font-semibold text-[var(--text)] mb-1">{label}</p>
                          <p className="text-violet-500 font-bold">Bien-être : {payload[0].value}/10</p>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine y={5} stroke="var(--border)" strokeDasharray="4 4" />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    dot={(props: any) => {
                      const isCurrent = psychoHistory[props.index]?.id === Number(id);
                      return (
                        <circle
                          key={props.index}
                          cx={props.cx}
                          cy={props.cy}
                          r={isCurrent ? 6 : 3.5}
                          fill={isCurrent ? '#8b5cf6' : '#8b5cf6'}
                          stroke={isCurrent ? 'white' : 'none'}
                          strokeWidth={isCurrent ? 2 : 0}
                        />
                      );
                    }}
                    activeDot={{ r: 5 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
              <div className="flex items-center justify-center gap-4 mt-3 text-[10px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-violet-500 inline-block rounded" /> Score bien-être</span>
                <span className="flex items-center gap-1.5"><span className="w-6 h-0.5 border-t border-dashed border-[var(--text-faint)] inline-block" /> Référence (5/10)</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-white bg-violet-500 shadow inline-block" /> Consultation actuelle</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Prescriptions list ────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.22 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-sm">
                    <Pill size={15} />
                  </div>
                  <CardTitle>Ordonnances</CardTitle>
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded-full font-semibold border border-[var(--primary-border)]">
                    {consultation?.prescriptions?.length ?? 0}
                  </span>
                </div>
                {canEdit && (
                  <Button size="sm" onClick={openRx}>
                    <Plus size={16} /> Nouvelle ordonnance
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {!consultation?.prescriptions?.length ? (
                <div className="text-center py-12 text-[var(--text-muted)]">
                  <Pill size={28} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Aucune ordonnance</p>
                  {canEdit && (
                    <Button variant="secondary" size="sm" className="mt-4" onClick={openRx}>
                      <Plus size={14} /> Créer une ordonnance
                    </Button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {consultation.prescriptions.map((p, idx) => (
                    <motion.div key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.05 }}
                      className="px-6 py-4 hover:bg-[var(--card-hover)] transition-colors">
                      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="w-6 h-6 rounded-md bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
                            <Pill size={12} className="text-rose-500" />
                          </div>
                          <span className="font-mono text-sm font-bold text-[var(--text)]">{p.numero}</span>
                          {p.estUrgente && <Badge variant="danger">URGENTE</Badge>}
                          {p.aRenouveler && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 ring-1 ring-blue-200 dark:ring-blue-800/30">
                              ↺ À renouveler
                            </span>
                          )}
                          <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset', STATUT_PRESCRIPTION[p.statut]?.color ?? 'bg-gray-100 text-gray-600')}>
                            {STATUT_PRESCRIPTION[p.statut]?.label ?? p.statut}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                            <Calendar size={11} />
                            {formatDate(p.datePrescription)}
                          </div>
                          <button
                            onClick={() => printOrdonnance(p, consultation)}
                            className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors px-2 py-1 rounded-lg hover:bg-[var(--card-hover)]"
                            title="Imprimer l'ordonnance"
                          >
                            <Printer size={12} /> Imprimer
                          </button>
                        </div>
                      </div>
                      <div className="ml-8 space-y-1.5">
                        {p.lignes.map((l, i) => (
                          <div key={i} className="flex items-center gap-2 text-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                            <span className="font-semibold text-[var(--text)]">{l.medicament}</span>
                            {l.dosage && <span className="text-[var(--text-muted)]">— {l.dosage}</span>}
                            {l.posologie && <span className="text-xs text-[var(--text-faint)] bg-[var(--card-hover)] px-1.5 py-0.5 rounded">{l.posologie}</span>}
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* ── Text detail modal ─────────────────────────────────────────── */}
      <Modal open={!!textModal} onClose={() => setTextModal(null)} title={textModal?.title ?? ''} size="lg">
        <div
          className="prose prose-sm max-w-none text-[var(--text)] leading-relaxed
            [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:space-y-1
            [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:space-y-1
            [&_li]:text-[var(--text)]
            [&_p]:mb-3 [&_p]:text-[var(--text)]
            [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[var(--text)] [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:border-b [&_h2]:border-[var(--border)] [&_h2]:pb-1
            [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-[var(--text)] [&_h3]:mt-3 [&_h3]:mb-1
            [&_strong]:font-semibold [&_em]:italic"
          dangerouslySetInnerHTML={{ __html: textModal?.html ?? '' }}
        />
      </Modal>

      {/* ── Delete confirmation modal ─────────────────────────────────── */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Supprimer la consultation">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 mb-4">
          <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">Action irréversible</p>
            <p className="text-xs text-red-600 dark:text-red-500 mt-0.5">
              Cette consultation et toutes ses ordonnances associées seront définitivement supprimées.
            </p>
          </div>
        </div>
        {error && <p className="mb-3 text-sm text-[var(--danger)] flex items-center gap-1.5"><AlertTriangle size={13} />{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>Annuler</Button>
          <Button variant="danger" loading={deleteConsultation.isPending} onClick={() => deleteConsultation.mutate()}>
            <Trash2 size={14} /> Confirmer la suppression
          </Button>
        </div>
      </Modal>

      {/* ── Prescription modal ────────────────────────────────────────── */}
      <Modal open={rxOpen} onClose={() => setRxOpen(false)} title="Nouvelle ordonnance" size="xl">
        {/* Info banner */}
        <div className="mb-4 flex items-start gap-2.5 text-xs text-[var(--text-muted)] bg-[var(--card-hover)] rounded-xl px-4 py-3 border border-[var(--border)]">
          <Search size={13} className="shrink-0 mt-0.5 text-[var(--primary)]" />
          <span>
            Tapez au moins 2 lettres pour rechercher dans le catalogue des médicaments.
            Les indicateurs de stock vous informent de la disponibilité en pharmacie interne.
            Vous pouvez également saisir un médicament manuellement s'il n'est pas dans le catalogue.
          </span>
        </div>

        {error && (
          <div className="mb-3 flex items-center gap-2 text-sm text-[var(--danger)] bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-xl px-4 py-2.5">
            <AlertTriangle size={14} className="shrink-0" />{error}
          </div>
        )}

        <form onSubmit={handleSubmit((d) => createPrescription.mutate(d))} className="space-y-5">

          {/* Header fields */}
          <div className="flex items-center gap-6 flex-wrap">
            <div className="flex items-center gap-2">
              <input type="checkbox" id="urgente" {...register('estUrgente')} className="rounded accent-rose-500 w-4 h-4" />
              <label htmlFor="urgente" className="text-sm font-medium text-[var(--text)] cursor-pointer select-none">Ordonnance urgente</label>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="renouveler" {...register('aRenouveler')} className="rounded accent-blue-600 w-4 h-4" />
              <label htmlFor="renouveler" className="text-sm font-medium text-[var(--text)] cursor-pointer select-none">
                ↺ À renouveler
                <span className="ml-1.5 text-xs text-[var(--text-faint)]">(sera indiqué sur l'ordonnance)</span>
              </label>
            </div>
          </div>

          {/* Lignes */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Médicaments prescrits
                </label>
                <p className="text-[10px] text-[var(--text-faint)] mt-0.5">{fields.length} ligne{fields.length > 1 ? 's' : ''}</p>
              </div>
              <Button
                type="button" size="sm" variant="secondary"
                onClick={() => append(EMPTY_LIGNE)}
              >
                <Plus size={14} /> Ajouter un médicament
              </Button>
            </div>

            <div className="space-y-4">
              {fields.map((field, i) => (
                <motion.div
                  key={field.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card-hover)] space-y-3"
                >
                  {/* Row header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-md bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
                        <Pill size={11} className="text-rose-500" />
                      </div>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">Médicament {i + 1}</span>
                    </div>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(i)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[var(--text-faint)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Medicament combobox — full width */}
                  <Controller
                    name={`lignes.${i}.medicament`}
                    control={control}
                    render={({ field: { value, onChange } }) => (
                      <MedicamentCombobox value={value} onChange={onChange} />
                    )}
                  />
                  {errors.lignes?.[i]?.medicament && (
                    <p className="text-xs text-[var(--danger)]">{errors.lignes[i]?.medicament?.message}</p>
                  )}

                  {/* Secondary fields */}
                  <div className="grid grid-cols-2 gap-2">
                    <Input label="Dosage" placeholder="ex: 500mg" {...register(`lignes.${i}.dosage`)} />
                    <Input label="Posologie" placeholder="ex: 3× par jour" {...register(`lignes.${i}.posologie`)} />
                    <Input label="Durée (jours)" type="number" min={1} {...register(`lignes.${i}.duree`)} />
                    <Input label="Quantité" type="number" min={1} {...register(`lignes.${i}.quantite`)} />
                  </div>
                  <Input label="Instructions particulières" placeholder="ex: À prendre pendant les repas" {...register(`lignes.${i}.instructions`)} />
                </motion.div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
              Notes du prescripteur
            </label>
            <textarea
              className="block w-full rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm bg-[var(--surface)] dark:bg-[var(--card)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all resize-none"
              rows={2}
              placeholder="Remarques, contre-indications, contexte clinique…"
              {...register('notes')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1 border-t border-[var(--border)]">
            <Button type="button" variant="secondary" onClick={() => setRxOpen(false)}>Annuler</Button>
            <Button type="submit" loading={isSubmitting}>
              <Pill size={14} /> Enregistrer l'ordonnance
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
