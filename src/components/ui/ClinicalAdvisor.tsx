'use client';

import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  Lightbulb, AlertTriangle, CheckCircle2, Info, X,
  Thermometer, HeartPulse, Activity, Gauge, Droplets,
  Weight, Wind, Brain,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type AlertSeverity = 'critical' | 'warning' | 'info' | 'ok';

interface ClinicalAlert {
  id: string;
  severity: AlertSeverity;
  icon: React.ElementType;
  emoji: string;
  title: string;
  message: string;
}

interface ClinicalAdvisorProps {
  temperature?: string;
  pressionArterielle?: string;
  frequenceCardiaque?: string;
  frequenceRespiratoire?: string;
  saturationEnOxygene?: string;
  glycemie?: string;
  poids?: string;
  taille?: string;
  scoreDeDouleur?: number;
  etatDeConscience?: string;
}

// ─── Clinical analysis rules ──────────────────────────────────────────────────

function analyzeVitals(props: ClinicalAdvisorProps): ClinicalAlert[] {
  const alerts: ClinicalAlert[] = [];
  const { temperature, pressionArterielle, frequenceCardiaque, frequenceRespiratoire, saturationEnOxygene, glycemie, poids, taille, scoreDeDouleur, etatDeConscience } = props;

  // Temperature
  const temp = temperature ? parseFloat(temperature) : null;
  if (temp !== null && !isNaN(temp)) {
    if (temp < 35) {
      alerts.push({ id: 'temp-hypo', severity: 'critical', icon: Thermometer, emoji: '🥶', title: 'Hypothermie', message: `${temp}°C — Température anormalement basse. Hypothermie sévère si < 32°C. Vérifier la mesure et réchauffer le patient.` });
    } else if (temp < 36) {
      alerts.push({ id: 'temp-low', severity: 'warning', icon: Thermometer, emoji: '🌡️', title: 'Température basse', message: `${temp}°C — Légère hypothermie. Surveiller le patient, couvrir et réchauffer.` });
    } else if (temp >= 38 && temp < 38.5) {
      alerts.push({ id: 'temp-subfeb', severity: 'info', icon: Thermometer, emoji: '🤒', title: 'Fébricule', message: `${temp}°C — Fièvre légère. Hydrater, surveiller l'évolution.` });
    } else if (temp >= 38.5 && temp < 40) {
      alerts.push({ id: 'temp-fever', severity: 'warning', icon: Thermometer, emoji: '🔥', title: 'Fièvre', message: `${temp}°C — Fièvre modérée à élevée. Rechercher la cause infectieuse, envisager antipyrétiques.` });
    } else if (temp >= 40) {
      alerts.push({ id: 'temp-hyper', severity: 'critical', icon: Thermometer, emoji: '🚨', title: 'Hyperthermie sévère', message: `${temp}°C — Fièvre très élevée, risque de convulsions fébriles. Intervention urgente nécessaire.` });
    } else if (temp >= 36 && temp <= 37.5) {
      alerts.push({ id: 'temp-ok', severity: 'ok', icon: Thermometer, emoji: '✅', title: 'Température normale', message: `${temp}°C — Dans les limites normales (36–37.5°C).` });
    }
  }

  // Blood pressure
  if (pressionArterielle) {
    const match = pressionArterielle.match(/(\d+)\s*\/\s*(\d+)/);
    if (match) {
      const sys = parseInt(match[1]);
      const dia = parseInt(match[2]);
      if (sys < 90 || dia < 60) {
        alerts.push({ id: 'bp-low', severity: 'critical', icon: HeartPulse, emoji: '⬇️', title: 'Hypotension', message: `${sys}/${dia} mmHg — Pression artérielle basse. Risque de malaise, évaluer l'état d'hydratation et rechercher un choc.` });
      } else if (sys >= 140 || dia >= 90) {
        alerts.push({ id: 'bp-high', severity: 'warning', icon: HeartPulse, emoji: '⬆️', title: 'Hypertension', message: `${sys}/${dia} mmHg — Pression artérielle élevée. ${sys >= 180 || dia >= 120 ? 'Crise hypertensive ! Intervention urgente.' : 'Surveiller et envisager un traitement.'}` });
      } else {
        alerts.push({ id: 'bp-ok', severity: 'ok', icon: HeartPulse, emoji: '✅', title: 'Pression artérielle normale', message: `${sys}/${dia} mmHg — Dans les limites normales.` });
      }
      if (sys > 0 && dia > 0 && (sys - dia) < 20) {
        alerts.push({ id: 'bp-pinch', severity: 'warning', icon: HeartPulse, emoji: '⚠️', title: 'Pression différentielle pincée', message: `Différentielle ${sys - dia} mmHg — Valeur très basse, peut indiquer un état de choc ou tamponnade.` });
      }
    }
  }

  // Heart rate
  const hr = frequenceCardiaque ? parseInt(frequenceCardiaque) : null;
  if (hr !== null && !isNaN(hr)) {
    if (hr < 50) {
      alerts.push({ id: 'hr-brady', severity: 'critical', icon: Activity, emoji: '🐢', title: 'Bradycardie sévère', message: `${hr} bpm — Fréquence cardiaque très basse. Évaluer les signes de mauvaise perfusion.` });
    } else if (hr < 60) {
      alerts.push({ id: 'hr-low', severity: 'info', icon: Activity, emoji: '💚', title: 'Bradycardie', message: `${hr} bpm — Fréquence cardiaque basse. Normal chez les sportifs, sinon à surveiller.` });
    } else if (hr > 100 && hr <= 120) {
      alerts.push({ id: 'hr-tachy', severity: 'warning', icon: Activity, emoji: '💛', title: 'Tachycardie légère', message: `${hr} bpm — Fréquence cardiaque élevée. Peut être liée au stress, la fièvre ou la douleur.` });
    } else if (hr > 120) {
      alerts.push({ id: 'hr-tachy-sev', severity: 'critical', icon: Activity, emoji: '💔', title: 'Tachycardie sévère', message: `${hr} bpm — Fréquence cardiaque très élevée. Rechercher la cause (déshydratation, hémorragie, sepsis).` });
    } else {
      alerts.push({ id: 'hr-ok', severity: 'ok', icon: Activity, emoji: '✅', title: 'Fréquence cardiaque normale', message: `${hr} bpm — Dans les limites normales (60–100 bpm).` });
    }
  }

  // Respiratory rate
  const rr = frequenceRespiratoire ? parseInt(frequenceRespiratoire) : null;
  if (rr !== null && !isNaN(rr)) {
    if (rr < 12) {
      alerts.push({ id: 'rr-low', severity: 'warning', icon: Wind, emoji: '😶', title: 'Bradypnée', message: `${rr}/min — Fréquence respiratoire basse. Surveiller la conscience et la saturation.` });
    } else if (rr > 20 && rr <= 30) {
      alerts.push({ id: 'rr-high', severity: 'warning', icon: Wind, emoji: '😮‍💨', title: 'Tachypnée', message: `${rr}/min — Fréquence respiratoire élevée. Peut indiquer une détresse respiratoire, fièvre ou acidose.` });
    } else if (rr > 30) {
      alerts.push({ id: 'rr-crit', severity: 'critical', icon: Wind, emoji: '🫁', title: 'Tachypnée sévère', message: `${rr}/min — Détresse respiratoire probable. Évaluation urgente nécessaire.` });
    } else {
      alerts.push({ id: 'rr-ok', severity: 'ok', icon: Wind, emoji: '✅', title: 'Fréquence respiratoire normale', message: `${rr}/min — Dans les limites normales (12–20/min).` });
    }
  }

  // SpO2
  const spo2 = saturationEnOxygene ? parseFloat(saturationEnOxygene) : null;
  if (spo2 !== null && !isNaN(spo2)) {
    if (spo2 < 90) {
      alerts.push({ id: 'spo2-crit', severity: 'critical', icon: Gauge, emoji: '🔴', title: 'Hypoxémie sévère', message: `SpO2 ${spo2}% — Saturation critique. Oxygénothérapie immédiate et évaluation urgente.` });
    } else if (spo2 < 95) {
      alerts.push({ id: 'spo2-low', severity: 'warning', icon: Gauge, emoji: '🟡', title: 'Saturation basse', message: `SpO2 ${spo2}% — En dessous de la normale. Surveiller et envisager une oxygénothérapie.` });
    } else {
      alerts.push({ id: 'spo2-ok', severity: 'ok', icon: Gauge, emoji: '✅', title: 'Saturation normale', message: `SpO2 ${spo2}% — Dans les limites normales (≥ 95%).` });
    }
  }

  // Blood sugar
  const gly = glycemie ? parseFloat(glycemie) : null;
  if (gly !== null && !isNaN(gly)) {
    if (gly < 0.6) {
      alerts.push({ id: 'gly-hypo', severity: 'critical', icon: Droplets, emoji: '🍬', title: 'Hypoglycémie sévère', message: `${gly} g/L — Glycémie dangereusement basse. Resucrage immédiat nécessaire.` });
    } else if (gly < 0.7) {
      alerts.push({ id: 'gly-low', severity: 'warning', icon: Droplets, emoji: '🍭', title: 'Hypoglycémie', message: `${gly} g/L — Glycémie basse. Donner du sucre rapide et surveiller.` });
    } else if (gly > 1.26 && gly <= 2) {
      alerts.push({ id: 'gly-high', severity: 'warning', icon: Droplets, emoji: '📈', title: 'Hyperglycémie', message: `${gly} g/L — Glycémie élevée. À jeun, évoquer un diabète si > 1.26 g/L.` });
    } else if (gly > 2) {
      alerts.push({ id: 'gly-crit', severity: 'critical', icon: Droplets, emoji: '🚨', title: 'Hyperglycémie sévère', message: `${gly} g/L — Glycémie très élevée. Risque d'acidocétose ou coma hyperosmolaire.` });
    } else {
      alerts.push({ id: 'gly-ok', severity: 'ok', icon: Droplets, emoji: '✅', title: 'Glycémie normale', message: `${gly} g/L — Dans les limites normales (0.7–1.1 g/L).` });
    }
  }

  // BMI
  const p = poids ? parseFloat(poids) : null;
  const t = taille ? parseFloat(taille) : null;
  if (p && t && t > 0) {
    const h = t / 100;
    const bmi = p / (h * h);
    if (bmi < 16) {
      alerts.push({ id: 'bmi-sev', severity: 'critical', icon: Weight, emoji: '⚠️', title: 'Dénutrition sévère', message: `IMC ${bmi.toFixed(1)} — Insuffisance pondérale sévère. Évaluation nutritionnelle urgente.` });
    } else if (bmi < 18.5) {
      alerts.push({ id: 'bmi-low', severity: 'warning', icon: Weight, emoji: '📉', title: 'Insuffisance pondérale', message: `IMC ${bmi.toFixed(1)} — Poids insuffisant. Évaluer l'alimentation et rechercher des causes.` });
    } else if (bmi >= 30 && bmi < 35) {
      alerts.push({ id: 'bmi-obese1', severity: 'warning', icon: Weight, emoji: '📊', title: 'Obésité modérée', message: `IMC ${bmi.toFixed(1)} — Obésité grade I. Conseils hygiéno-diététiques recommandés.` });
    } else if (bmi >= 35) {
      alerts.push({ id: 'bmi-obese2', severity: 'critical', icon: Weight, emoji: '🏥', title: 'Obésité sévère', message: `IMC ${bmi.toFixed(1)} — Obésité grade II+. Risque cardiovasculaire élevé, orientation spécialisée.` });
    }
  }

  // Pain score
  if (scoreDeDouleur !== undefined && scoreDeDouleur !== null) {
    if (scoreDeDouleur >= 7) {
      alerts.push({ id: 'pain-sev', severity: 'critical', icon: Activity, emoji: '😫', title: 'Douleur sévère', message: `Score ${scoreDeDouleur}/10 — Douleur intense. Envisager une analgésie puissante (palier II ou III).` });
    } else if (scoreDeDouleur >= 4) {
      alerts.push({ id: 'pain-mod', severity: 'warning', icon: Activity, emoji: '😣', title: 'Douleur modérée', message: `Score ${scoreDeDouleur}/10 — Envisager une analgésie (palier I ou II).` });
    } else if (scoreDeDouleur >= 1) {
      alerts.push({ id: 'pain-mild', severity: 'info', icon: Activity, emoji: '🙂', title: 'Douleur légère', message: `Score ${scoreDeDouleur}/10 — Analgésie simple si nécessaire (palier I).` });
    }
  }

  // Consciousness
  if (etatDeConscience) {
    const lc = etatDeConscience.toLowerCase();
    if (lc.includes('comateux')) {
      alerts.push({ id: 'cons-coma', severity: 'critical', icon: Brain, emoji: '🆘', title: 'Coma', message: 'Patient comateux — Urgence vitale. Évaluer ABC, Glasgow, réanimation immédiate.' });
    } else if (lc.includes('stuporeux') || lc.includes('obnubil')) {
      alerts.push({ id: 'cons-stup', severity: 'critical', icon: Brain, emoji: '😵', title: 'Altération de conscience sévère', message: 'Évaluer le score de Glasgow, rechercher AVC, intoxication, métabolique.' });
    } else if (lc.includes('somnolent')) {
      alerts.push({ id: 'cons-somn', severity: 'warning', icon: Brain, emoji: '😴', title: 'Somnolence', message: 'Patient somnolent — Surveiller l\'évolution, rechercher la cause (médicaments, infection, métabolique).' });
    } else if (lc.includes('confus')) {
      alerts.push({ id: 'cons-conf', severity: 'warning', icon: Brain, emoji: '😵‍💫', title: 'Confusion', message: 'État confusionnel — Rechercher fièvre, déshydratation, trouble métabolique, ou cause neurologique.' });
    }
  }

  // Cross-correlations
  if (temp && temp >= 38 && hr && hr > 100) {
    alerts.push({ id: 'cross-fever-tachy', severity: 'info', icon: Info, emoji: '🔗', title: 'Corrélation fièvre + tachycardie', message: 'Tachycardie possiblement réactionnelle à la fièvre (≈ +10 bpm par °C au-dessus de 37°C). Rechercher une infection.' });
  }
  if (spo2 && spo2 < 95 && rr && rr > 20) {
    alerts.push({ id: 'cross-resp', severity: 'critical', icon: Info, emoji: '🫁', title: 'Détresse respiratoire probable', message: 'Association SpO2 basse + tachypnée évoque une détresse respiratoire. Évaluation et oxygénothérapie urgentes.' });
  }

  return alerts;
}

// ─── Severity styles ──────────────────────────────────────────────────────────

const severityConfig: Record<AlertSeverity, { bg: string; border: string; icon: React.ElementType; color: string; label: string }> = {
  critical: { bg: 'bg-red-50 dark:bg-red-950/30', border: 'border-red-200 dark:border-red-800/40', icon: AlertTriangle, color: 'text-red-600 dark:text-red-400', label: 'Critique' },
  warning: { bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800/40', icon: AlertTriangle, color: 'text-amber-600 dark:text-amber-400', label: 'Attention' },
  info: { bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800/40', icon: Info, color: 'text-blue-600 dark:text-blue-400', label: 'Information' },
  ok: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/40', icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400', label: 'Normal' },
};

const severityOrder: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2, ok: 3 };

// ─── Component ────────────────────────────────────────────────────────────────

export function ClinicalAdvisor(props: ClinicalAdvisorProps) {
  const alerts = useMemo(() => analyzeVitals(props), [props]);

  // Sort: critical first, ok last
  const sorted = useMemo(() => [...alerts].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]), [alerts]);

  const criticals = sorted.filter(a => a.severity === 'critical');
  const warnings = sorted.filter(a => a.severity === 'warning');
  const infos = sorted.filter(a => a.severity === 'info');
  const oks = sorted.filter(a => a.severity === 'ok');

  if (sorted.length === 0) {
    return (
      <div className="p-5 text-center">
        <Lightbulb size={24} className="mx-auto mb-2 text-[var(--text-faint)] opacity-40" />
        <p className="text-xs text-[var(--text-faint)]">
          Commencez à saisir les données pour recevoir des suggestions cliniques
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 p-1">
      {/* Summary bar */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--card-hover)]">
        <Lightbulb size={14} className="text-amber-500 shrink-0" />
        <p className="text-[11px] text-[var(--text-muted)]">
          {criticals.length > 0 && <span className="text-red-500 font-bold">{criticals.length} critique{criticals.length > 1 ? 's' : ''}</span>}
          {criticals.length > 0 && warnings.length > 0 && ' · '}
          {warnings.length > 0 && <span className="text-amber-500 font-semibold">{warnings.length} alerte{warnings.length > 1 ? 's' : ''}</span>}
          {(criticals.length > 0 || warnings.length > 0) && (infos.length + oks.length > 0) && ' · '}
          {(infos.length + oks.length > 0) && <span className="text-emerald-500">{oks.length} normal</span>}
        </p>
      </div>

      {/* Alerts */}
      <AnimatePresence mode="popLayout">
        {sorted.map((alert) => {
          const config = severityConfig[alert.severity];
          return (
            <motion.div
              key={alert.id}
              layout
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className={cn(
                'rounded-xl border p-3 transition-all',
                config.bg, config.border,
              )}
            >
              <div className="flex items-start gap-2.5">
                <span className="text-lg leading-none shrink-0 mt-0.5">{alert.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className={cn('text-xs font-bold', config.color)}>{alert.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">{alert.message}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
