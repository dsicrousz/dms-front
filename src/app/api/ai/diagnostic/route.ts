import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

// ─── Strip HTML helper ────────────────────────────────────────────────────────

function strip(html?: string | null) {
  return html ? html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : null;
}

// ─── POST /api/ai/diagnostic ─────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      plaintes, examens,
      temperature, pressionArterielle, frequenceCardiaque,
      frequenceRespiratoire, saturationEnOxygene, glycemie,
      poids, taille, scoreDeDouleur, etatDeConscience,
      patientInfo,
    } = body;

    // Build vitals summary
    const vitals: string[] = [];
    if (temperature)          vitals.push(`Température : ${temperature} °C`);
    if (pressionArterielle)   vitals.push(`Pression artérielle : ${pressionArterielle} mmHg`);
    if (frequenceCardiaque)   vitals.push(`Fréquence cardiaque : ${frequenceCardiaque} bpm`);
    if (frequenceRespiratoire) vitals.push(`Fréquence respiratoire : ${frequenceRespiratoire} /min`);
    if (saturationEnOxygene)  vitals.push(`SpO₂ : ${saturationEnOxygene} %`);
    if (glycemie)             vitals.push(`Glycémie : ${glycemie} g/L`);
    if (poids && taille) {
      const imc = (Number(poids) / ((Number(taille) / 100) ** 2)).toFixed(1);
      vitals.push(`Poids : ${poids} kg — Taille : ${taille} cm — IMC : ${imc}`);
    }
    if (scoreDeDouleur != null) vitals.push(`Score de douleur (EVA) : ${scoreDeDouleur}/10`);
    if (etatDeConscience)     vitals.push(`État de conscience : ${etatDeConscience}`);

    const plaintesText = strip(plaintes);
    const examensText  = strip(examens);

    const userMessage = [
      patientInfo ? `Patient : ${patientInfo}` : null,
      plaintesText ? `\nMotif / Plaintes :\n${plaintesText}` : null,
      vitals.length > 0 ? `\nSignes vitaux :\n${vitals.join('\n')}` : null,
      examensText ? `\nExamen clinique / Observations :\n${examensText}` : null,
    ].filter(Boolean).join('\n');

    if (!userMessage.trim()) {
      return NextResponse.json({ error: 'Données insuffisantes pour générer un diagnostic.' }, { status: 400 });
    }

    const { text } = await generateText({
      model: openai('gpt-4o'),
      temperature: 0.25,
      system: `Tu es un assistant médical expert au service d'un médecin dans un centre de santé universitaire (CROUS/Z, Ziguinchor, Sénégal).
À partir des données cliniques fournies, génère un pré-diagnostic structuré en français à destination du médecin.

RÈGLES STRICTES :
- Réponds UNIQUEMENT avec du HTML valide, sans markdown, sans balises \`\`\`html, sans texte avant ou après.
- Utilise SEULEMENT ces balises HTML : <h2>, <h3>, <p>, <ul>, <li>, <ol>, <strong>, <em>
- Sois clinique, précis et concis. Toujours en français.
- Commence systématiquement par une note indiquant que c'est une suggestion IA à valider par le médecin.
- Structure OBLIGATOIRE (4 sections avec <h2>) :
  1. Résumé clinique
  2. Hypothèses diagnostiques (principale en gras, différentiels en liste)
  3. Examens complémentaires suggérés
  4. Conduite à tenir proposée
- Ne jamais poser de diagnostic définitif. Utiliser des formulations comme "évoque", "compatible avec", "à évoquer", "à confirmer".`,
      prompt: userMessage,
    });

    // Ensure we only return clean HTML (no accidental markdown fences)
    const html = text
      .replace(/^```html?\n?/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    return NextResponse.json({ html });
  } catch (err) {
    console.error('[AI diagnostic]', err);
    return NextResponse.json({ error: 'Erreur lors de la génération du diagnostic IA.' }, { status: 500 });
  }
}
