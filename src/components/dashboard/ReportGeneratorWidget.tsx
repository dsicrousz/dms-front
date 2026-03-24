'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  Sparkles, FileDown, Eye, RotateCcw, ChevronDown, ChevronUp,
  FileText, CheckCircle2, AlertCircle,
} from 'lucide-react';
import type { ReportData } from '@/app/api/ai/rapport/route';

const STORAGE_KEY = 'crousz_rapport_preview';

// ─── Prompt examples ──────────────────────────────────────────────────────────

const DEFAULT_EXAMPLES = [
  'Rapport mensuel d\'activité du Service Médical pour le mois en cours',
  'Rapport épidémiologique sur les consultations et pathologies les plus fréquentes',
  'Rapport annuel de synthèse de l\'activité médicale du CROUS/Z',
  'Rapport sur la répartition et le suivi des patients (étudiants, personnel, externes)',
  'Rapport de situation sur les prescriptions médicales en cours',
];

interface Props {
  stats?: unknown;
  apiRoute?: string;
  examples?: string[];
  title?: string;
  subtitle?: string;
  accent?: 'violet' | 'teal';
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ReportGeneratorWidget({
  stats,
  apiRoute = '/api/ai/rapport',
  examples = DEFAULT_EXAMPLES,
  title = 'Agent de Rapports IA',
  subtitle = 'Générez des rapports détaillés au format Word ou PDF en quelques secondes',
  accent = 'violet',
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ report: ReportData; filename: string; docxBase64: string; ref: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const gradientClass = accent === 'teal'
    ? 'bg-gradient-to-br from-teal-500 to-emerald-600'
    : 'bg-gradient-to-r from-violet-500 to-indigo-600';
  const badgeClass = accent === 'teal'
    ? 'bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-700/40'
    : 'bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-700/40';
  const focusRingClass = accent === 'teal' ? 'focus:ring-teal-500/20 focus:border-teal-500/50' : 'focus:ring-violet-500/20 focus:border-violet-500/50';
  const exampleHoverClass = accent === 'teal'
    ? 'hover:bg-[var(--primary-bg)] hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-300 dark:hover:border-teal-700'
    : 'hover:bg-[var(--primary-bg)] hover:text-violet-600 dark:hover:text-violet-400 hover:border-violet-300 dark:hover:border-violet-700';
  const btnGradientClass = accent === 'teal'
    ? 'bg-gradient-to-r from-teal-500 to-emerald-600 shadow-md shadow-teal-500/30 hover:from-teal-600 hover:to-emerald-700 hover:shadow-teal-500/40'
    : 'bg-gradient-to-r from-violet-500 to-indigo-600 shadow-md shadow-indigo-500/30 hover:from-violet-600 hover:to-indigo-700 hover:shadow-indigo-500/40';

  async function handleGenerate() {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(apiRoute, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, stats }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Erreur lors de la génération');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue');
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadWord() {
    if (!result) return;
    const bytes = atob(result.docxBase64);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const blob = new Blob([arr], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePreviewPdf() {
    if (!result) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ report: result.report, ref: result.ref }));
    window.open('/rapports/preview', '_blank');
  }

  function handleReset() {
    setResult(null);
    setPrompt('');
    setError(null);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.5 }}
      className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden"
    >
      {/* ── Header ── */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-5 hover:bg-[var(--card-hover)] transition-colors duration-200"
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${gradientClass} flex items-center justify-center shadow-lg shrink-0`}>
            <Sparkles size={18} className="text-white" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-[var(--text)]">{title}</p>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                Admin
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>
        <div className="text-[var(--text-faint)] shrink-0 ml-4">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {/* ── Expandable content ── */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-[var(--border)] pt-4 space-y-4">

              <AnimatePresence mode="wait">
                {/* ── Result state ── */}
                {result ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    {/* Success banner */}
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                      <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 truncate">
                          {result.report.titre}
                        </p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-500 mt-0.5">
                          {result.report.typeRapport} — Réf. {result.ref}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] mt-1.5 line-clamp-2">
                          {result.report.resume}
                        </p>
                      </div>
                    </div>

                    {/* Section summary */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                        <p className="text-lg font-bold text-[var(--text)]">{result.report.sections.length}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">Sections</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                        <p className="text-lg font-bold text-[var(--text)]">
                          {result.report.sections.reduce((s, sec) => s + sec.paragraphs.length + (sec.bullets?.length ?? 0), 0)}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">Éléments</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--card-hover)] border border-[var(--border)]">
                        <p className="text-lg font-bold text-[var(--text)]">{result.report.recommandations?.length ?? 0}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">Recommandations</p>
                      </div>
                    </div>

                    {/* Download buttons */}
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={handleDownloadWord}
                        className={cn(
                          'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all duration-200',
                          'bg-gradient-to-r from-blue-500 to-cyan-600 text-white shadow-md shadow-blue-500/25',
                          'hover:from-blue-600 hover:to-cyan-700 hover:scale-[1.02] active:scale-[0.98]',
                        )}
                      >
                        <FileDown size={14} />
                        Télécharger Word
                      </button>
                      <button
                        type="button"
                        onClick={handlePreviewPdf}
                        className={cn(
                          'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all duration-200',
                          'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25',
                          'hover:from-rose-600 hover:to-pink-700 hover:scale-[1.02] active:scale-[0.98]',
                        )}
                      >
                        <Eye size={14} />
                        Aperçu PDF
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-all duration-200 border border-dashed border-[var(--border)]"
                    >
                      <RotateCcw size={12} />
                      Générer un autre rapport
                    </button>
                  </motion.div>
                ) : (
                  /* ── Input state ── */
                  <motion.div
                    key="input"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-3"
                  >
                    {/* Prompt textarea */}
                    <div>
                      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                        Décrivez le rapport souhaité
                      </label>
                      <textarea
                        ref={textareaRef}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Ex : Rapport mensuel d'activité du Service Médical pour mars 2026, avec analyse des tendances et recommandations..."
                        rows={4}
                        disabled={loading}
                        className={cn(
                          'w-full px-4 py-3 text-sm rounded-xl resize-none',
                          'bg-[var(--surface)] dark:bg-[var(--card)]',
                          'border border-[var(--border)]',
                          'text-[var(--text)] placeholder:text-[var(--text-faint)]',
                          `focus:outline-none focus:ring-2 ${focusRingClass}`,
                          'hover:border-[var(--border-hover)] transition-all duration-200',
                          loading && 'opacity-60 cursor-not-allowed',
                        )}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleGenerate();
                        }}
                      />
                      <p className="text-[10px] text-[var(--text-faint)] mt-1">
                        Ctrl+Entrée pour générer · L&apos;IA utilisera les données réelles du système
                      </p>
                    </div>

                    {/* Quick examples */}
                    <div>
                      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider mb-1.5">Suggestions</p>
                      <div className="flex flex-wrap gap-1.5">
                        {examples.map((ex) => (
                          <button
                            key={ex}
                            type="button"
                            disabled={loading}
                            onClick={() => {
                              setPrompt(ex);
                              textareaRef.current?.focus();
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border border-[var(--border)] text-[var(--text-muted)] ${exampleHoverClass} transition-all duration-200`}
                          >
                            <FileText size={9} />
                            {ex.length > 42 ? ex.slice(0, 42) + '…' : ex}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Error */}
                    {error && (
                      <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 text-xs text-red-600 dark:text-red-400">
                        <AlertCircle size={13} className="shrink-0" />
                        {error}
                      </div>
                    )}

                    {/* Generate button */}
                    <button
                      type="button"
                      onClick={handleGenerate}
                      disabled={loading || !prompt.trim()}
                      className={cn(
                        'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all duration-200',
                        btnGradientClass,
                        'text-white',
                        (!prompt.trim() || loading) && 'opacity-60 cursor-not-allowed',
                        prompt.trim() && !loading && 'hover:scale-[1.01] active:scale-[0.99]',
                      )}
                    >
                      {loading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Génération en cours… (peut prendre 10–20 s)
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} />
                          Générer le rapport
                        </>
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
