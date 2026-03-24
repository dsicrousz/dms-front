import { NextRequest, NextResponse } from 'next/server';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

// ─── Schema ───────────────────────────────────────────────────────────────────

const dossierSchema = z.object({
  titre: z.string(),
  resume: z.string(),
  identite: z.object({
    nom: z.string(),
    prenom: z.string(),
    dateNaissance: z.string(),
    sexe: z.string(),
    groupeSanguin: z.string().nullable(),
    filiere: z.string().nullable(),
    niveau: z.string().nullable(),
    matricule: z.string().nullable(),
    telephone: z.string().nullable(),
    adresse: z.string().nullable(),
  }),
  antecedents: z.object({
    medicaux: z.array(z.string()),
    allergies: z.array(z.string()),
    apte: z.boolean(),
    observations: z.string().nullable(),
  }),
  sections: z.array(z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
    bullets: z.array(z.string()).nullable(),
    tableau: z.object({
      headers: z.array(z.string()),
      rows: z.array(z.array(z.string())),
    }).nullable(),
  })).min(2).max(10),
  conclusion: z.string(),
  recommandations: z.array(z.string()).nullable(),
});

type DossierData = z.infer<typeof dossierSchema>;

// ─── HTML builder ─────────────────────────────────────────────────────────────

function todayFr() {
  return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function makeRef(id: number) {
  return `CROUS/Z-DM-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
}

function escHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildHtml(data: DossierData, ref: string): string {
  const infoRows = [
    ['Nom & Prénom', `${data.identite.prenom} ${data.identite.nom}`],
    ['Date de naissance', data.identite.dateNaissance],
    ['Sexe', data.identite.sexe],
    ['Groupe sanguin', data.identite.groupeSanguin ?? '—'],
    ...(data.identite.matricule ? [['Matricule / NIN', data.identite.matricule]] : []),
    ...(data.identite.filiere ? [['Filière', data.identite.filiere]] : []),
    ...(data.identite.niveau ? [['Niveau', data.identite.niveau]] : []),
    ...(data.identite.telephone ? [['Téléphone', data.identite.telephone]] : []),
    ...(data.identite.adresse ? [['Adresse', data.identite.adresse]] : []),
  ] as [string, string][];

  const antecedentsRows: [string, string][] = [
    ['Aptitude médicale', data.antecedents.apte ? '✅ Apte' : '❌ Inapte'],
    ['Antécédents médicaux', data.antecedents.medicaux.length > 0 ? data.antecedents.medicaux.join(', ') : 'Aucun renseigné'],
    ['Allergies connues', data.antecedents.allergies.length > 0 ? data.antecedents.allergies.join(', ') : 'Aucune renseignée'],
    ...(data.antecedents.observations ? [['Observations', data.antecedents.observations] as [string, string]] : []),
  ];

  const infoTableHtml = (rows: [string, string][]) => `
    <table class="info-table">
      <tbody>
        ${rows.map(([label, value], i) => `
          <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
            <td class="label">${escHtml(label)}</td>
            <td class="value">${escHtml(value)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;

  const sectionsHtml = data.sections.map(s => `
    <div class="section">
      <h2>${escHtml(s.heading)}</h2>
      ${s.paragraphs.map(p => `<p>${escHtml(p)}</p>`).join('')}
      ${s.bullets?.length ? `<ul>${s.bullets.map(b => `<li>${escHtml(b)}</li>`).join('')}</ul>` : ''}
      ${s.tableau?.headers.length ? `
        <table class="data-table">
          <thead><tr>${s.tableau.headers.map(h => `<th>${escHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${s.tableau.rows.map((row, ri) => `
              <tr class="${ri % 2 === 0 ? '' : 'alt'}">
                ${row.map(cell => `<td>${escHtml(cell)}</td>`).join('')}
              </tr>`).join('')}
          </tbody>
        </table>` : ''}
    </div>`).join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(data.titre)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

    :root {
      --green: #155c32;
      --green-light: #f0fdf4;
      --green-mid: #dcfce7;
      --dark: #1a1a1a;
      --gray: #555555;
      --border: #e5e7eb;
      --blue-bg: #eff6ff;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 11pt;
      color: var(--dark);
      background: white;
      padding: 0;
    }

    .page {
      max-width: 210mm;
      margin: 0 auto;
      padding: 20mm 20mm 25mm 20mm;
      min-height: 297mm;
      position: relative;
    }

    /* ── Header ── */
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
    .header-left h1 { font-size: 22pt; font-weight: 900; color: var(--green); letter-spacing: 1px; }
    .header-left .subtitle { font-size: 9pt; color: var(--green); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
    .header-right { text-align: right; font-size: 9pt; color: var(--gray); line-height: 1.6; }
    .header-right .ref { font-weight: 700; color: var(--dark); }
    .header-right .confidential { color: #dc2626; font-weight: 600; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.5px; }

    .divider { border: none; border-top: 3px solid var(--green); margin: 8px 0 16px; }

    /* ── Title banner ── */
    .title-banner {
      background: var(--green);
      color: white;
      text-align: center;
      padding: 10px 16px 6px;
      border-radius: 4px;
      margin-bottom: 16px;
    }
    .title-banner h1 { font-size: 14pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 2px; }
    .title-banner .sub { font-size: 9pt; opacity: 0.85; font-style: italic; }

    /* ── Resume ── */
    .resume-box {
      background: var(--blue-bg);
      border-left: 4px solid #3b82f6;
      padding: 10px 14px;
      margin-bottom: 18px;
      border-radius: 0 4px 4px 0;
    }
    .resume-box .section-label { font-size: 8pt; font-weight: 700; text-transform: uppercase; color: #3b82f6; letter-spacing: 0.5px; margin-bottom: 4px; }
    .resume-box p { font-size: 10pt; font-style: italic; line-height: 1.6; color: var(--dark); }

    /* ── Sections ── */
    .section { margin-bottom: 18px; }
    h2 {
      font-size: 12pt;
      font-weight: 700;
      color: var(--green);
      margin-bottom: 4px;
      padding-bottom: 4px;
      border-bottom: 1.5px solid var(--green);
    }
    p { margin: 6px 0; line-height: 1.7; font-size: 10.5pt; text-align: justify; }
    ul { margin: 6px 0 6px 18px; }
    ul li { line-height: 1.7; font-size: 10.5pt; margin-bottom: 2px; }

    /* ── Info table (2-col) ── */
    .info-table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 10pt; }
    .info-table td { padding: 5px 10px; border: 1px solid var(--border); }
    .info-table .label { font-weight: 600; width: 32%; }
    .info-table tr.even .label { background: var(--green-light); }
    .info-table tr.even .value { background: white; }
    .info-table tr.odd .label { background: white; }
    .info-table tr.odd .value { background: #f9fafb; }

    /* ── Data table ── */
    .data-table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9.5pt; }
    .data-table th { background: var(--green); color: white; padding: 6px 10px; text-align: center; font-weight: 600; border: 1px solid var(--green); }
    .data-table td { padding: 5px 10px; border: 1px solid var(--border); text-align: center; }
    .data-table tr.alt td { background: var(--green-light); }

    /* ── Alert badge ── */
    .badge-inapte { color: #dc2626; font-weight: 700; }
    .badge-apte { color: var(--green); font-weight: 700; }

    /* ── Recommandations ── */
    .reco-list { margin: 6px 0 6px 18px; }
    .reco-list li { margin-bottom: 4px; line-height: 1.6; font-size: 10.5pt; }
    .reco-list li::marker { color: var(--green); font-weight: bold; }

    /* ── Conclusion box ── */
    .conclusion-box {
      background: var(--green-light);
      border: 1px solid var(--green-mid);
      border-radius: 4px;
      padding: 10px 14px;
      margin: 6px 0 12px;
    }
    .conclusion-box p { font-size: 10.5pt; line-height: 1.7; }

    /* ── Signature ── */
    .signature-area {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 30px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
    }
    .sig-left { font-size: 9pt; color: var(--gray); }
    .sig-right { text-align: center; font-size: 9pt; }
    .sig-right .sig-title { font-weight: 700; font-size: 10pt; color: var(--dark); margin-bottom: 50px; }
    .sig-right .sig-line { border-top: 1px solid var(--gray); padding-top: 4px; color: var(--gray); font-size: 8pt; min-width: 180px; }

    /* ── Footer ── */
    .footer {
      position: fixed;
      bottom: 10mm;
      left: 20mm;
      right: 20mm;
      text-align: center;
      font-size: 8pt;
      color: var(--gray);
      border-top: 1px solid var(--green);
      padding-top: 4px;
    }

    /* ── Print ── */
    @media print {
      body { padding: 0; }
      .page { padding: 15mm 18mm 22mm 18mm; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
<div class="page">

  <!-- Header -->
  <div class="header">
    <div class="header-left">
      <h1>CROUS/Z</h1>
      <div class="subtitle">Division Médico-Social — Service de Santé</div>
    </div>
    <div class="header-right">
      <div>Ziguinchor, le ${todayFr()}</div>
      <div>Réf. : <span class="ref">${escHtml(ref)}</span></div>
      <div class="confidential">⚠ Document confidentiel</div>
    </div>
  </div>
  <hr class="divider" />

  <!-- Title -->
  <div class="title-banner">
    <h1>${escHtml(data.titre)}</h1>
    <div class="sub">${escHtml(data.identite.prenom)} ${escHtml(data.identite.nom)} — Réf. ${escHtml(ref)}</div>
  </div>

  <!-- Résumé -->
  <div class="resume-box">
    <div class="section-label">📋 Résumé du dossier</div>
    <p>${escHtml(data.resume)}</p>
  </div>

  <!-- Identité -->
  <div class="section">
    <h2>👤 Identité du patient</h2>
    ${infoTableHtml(infoRows)}
  </div>

  <!-- Antécédents -->
  <div class="section">
    <h2>🏥 Antécédents &amp; Alertes médicales</h2>
    ${infoTableHtml(antecedentsRows)}
  </div>

  <!-- Sections IA -->
  ${sectionsHtml}

  <!-- Conclusion -->
  <div class="section">
    <h2>📝 Conclusion médicale</h2>
    <div class="conclusion-box"><p>${escHtml(data.conclusion)}</p></div>
  </div>

  ${data.recommandations?.length ? `
  <div class="section">
    <h2>✅ Recommandations</h2>
    <ul class="reco-list">
      ${data.recommandations.map(r => `<li>${escHtml(r)}</li>`).join('')}
    </ul>
  </div>` : ''}

  <!-- Signature -->
  <div class="signature-area">
    <div class="sig-left">
      <div>Établi à Ziguinchor, le ${todayFr()}</div>
      <div style="margin-top:4px;font-style:italic;">Université Assane Seck de Ziguinchor</div>
    </div>
    <div class="sig-right">
      <div class="sig-title">Le Médecin Chef</div>
      <div class="sig-line">Signature &amp; Cachet Officiel<br/>Service Médical — CROUS/Z</div>
    </div>
  </div>

</div>

<!-- Footer -->
<div class="footer">
  CROUS/Z &nbsp;•&nbsp; (+221) 33 990 17 35 &nbsp;•&nbsp; www.crousz.sn &nbsp;•&nbsp; Université Assane Seck de Ziguinchor — Diabir
</div>

<!-- Print button (hidden when printing) -->
<div class="no-print" style="position:fixed;bottom:24px;right:24px;display:flex;gap:8px;z-index:99;">
  <button onclick="window.print()" style="background:#155c32;color:white;border:none;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(21,92,50,0.3);">
    🖨️ Imprimer / Enregistrer en PDF
  </button>
  <button onclick="window.close()" style="background:#f3f4f6;color:#374151;border:none;padding:10px 16px;border-radius:8px;font-size:13px;cursor:pointer;">
    Fermer
  </button>
</div>

</body>
</html>`;
}

// ─── POST /api/ai/dossier-medical ─────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { dossier, ecampus } = await req.json();

    if (!dossier) {
      return NextResponse.json({ error: 'Données du dossier manquantes.' }, { status: 400 });
    }

    const etudiant = ecampus?.etudiant ?? ecampus;
    const isEtudiant = !!dossier.ncs;

    const nom = isEtudiant
      ? `${etudiant?.prenom ?? dossier.prenomEtudiant ?? ''} ${etudiant?.nom ?? dossier.nomEtudiant ?? ''}`
      : `${dossier.patient?.prenom ?? ''} ${dossier.patient?.nom ?? ''}`;

    const consultations = dossier.consultations ?? [];
    const hospitalisations = dossier.hospitalisations ?? [];

    const contextData = JSON.stringify({
      identite: {
        ncs: dossier.ncs,
        nom: isEtudiant ? etudiant?.nom ?? dossier.nomEtudiant : dossier.patient?.nom,
        prenom: isEtudiant ? etudiant?.prenom ?? dossier.prenomEtudiant : dossier.patient?.prenom,
        sexe: isEtudiant ? etudiant?.sexe ?? dossier.genreEtudiant : dossier.patient?.sexe,
        dateNaissance: isEtudiant ? etudiant?.dateNaissance ?? dossier.dateNaissanceEtudiant : dossier.patient?.dateNaissance,
        telephone: isEtudiant ? etudiant?.telephone : dossier.patient?.telephone,
        adresse: isEtudiant ? etudiant?.adresse : dossier.patient?.adresse,
        email: isEtudiant ? etudiant?.email : dossier.patient?.email,
        filiere: isEtudiant ? etudiant?.filiere : null,
        niveau: isEtudiant ? etudiant?.niveau : null,
        matricule: isEtudiant ? etudiant?.matricule : dossier.patient?.nin,
        typePatient: isEtudiant ? 'ETUDIANT' : dossier.patient?.type,
        fonction: dossier.patient?.fonction,
        departement: dossier.patient?.departement,
      },
      antecedents: {
        medicaux: dossier.antecedentsMedicaux ?? [],
        allergies: dossier.allergies ?? [],
        apte: dossier.apte,
        groupeSanguin: dossier.groupeSanguin,
        observations: dossier.observations,
      },
      consultations: consultations.map((c: any) => ({
        date: c.date,
        type: c.type,
        plaintes: c.plaintes,
        diagnostic: c.diagnostic,
        codePathologie: c.codePathologie,
        categoriePathologie: c.categoriePathologie,
        temperature: c.temperature,
        pressionArterielle: c.pressionArterielle,
        poids: c.poids,
        taille: c.taille,
        frequenceCardiaque: c.frequenceCardiaque,
        saturationEnOxygene: c.saturationEnOxygene,
        scoreBienEtre: c.scoreBienEtre,
        prescriptions: c.prescriptions?.map((p: any) => ({
          numero: p.numero,
          statut: p.statut,
          lignes: p.lignes?.map((l: any) => `${l.medicament} ${l.dosage ?? ''} — ${l.posologie ?? ''}`.trim()),
        })),
        medecin: c.utilisateur ? `Dr. ${c.utilisateur.prenom} ${c.utilisateur.nom}` : null,
      })),
      hospitalisations: hospitalisations.map((h: any) => ({
        dateEntree: h.dateEntree,
        dateSortie: h.dateSortie,
        motif: h.motif,
        structure: h.structure,
        service: h.service,
        statut: h.statut,
        diagnostic: h.diagnostic,
        notes: h.notes,
        constantes: h.constantes?.length ?? 0,
        prescriptionsHosp: h.prescriptions?.length ?? 0,
        analyses: h.analyses?.length ?? 0,
        imageries: h.imageries?.length ?? 0,
      })),
      documents: dossier.documents?.map((d: any) => ({ type: d.type, nom: d.nom, date: d.createdAt })) ?? [],
    }, null, 2);

    const { object: data } = await generateObject({
      model: openai('gpt-4o'),
      temperature: 0.2,
      schema: dossierSchema,
      system: `Tu es un médecin rédacteur expert du Service Médical du CROUS/Z (Centre Régional des Œuvres Universitaires Sociales de Ziguinchor, Sénégal).

Ta mission est de rédiger un DOSSIER MÉDICAL COMPLET, structuré et professionnel en français pour le patient fourni. Ce dossier sera imprimé et archivé.

Règles impératives :
- Style médical formel, objectif et factuel
- Toutes les informations médicales importantes doivent être mentionnées et analysées
- Utiliser des termes médicaux appropriés tout en restant lisible
- Pour chaque consultation, analyser l'évolution clinique
- Synthétiser les tendances (récidives, pathologies chroniques, évolution du score bien-être, etc.)
- Si des hospitalisations existent, les détailler avec l'évolution
- Signaler les alertes (allergies, inaptitude, pathologies graves, urgences)
- Les sections doivent couvrir : historique des consultations, traitements prescrits, hospitalisations, évolution de l'état de santé, synthèse épidémiologique personnelle
- Chaque section peut inclure des tableaux récapitulatifs quand c'est utile
- Commencer les titres de section par un emoji médical pertinent`,
      prompt: `Génère le dossier médical complet pour le patient suivant.

Données du patient :
${contextData}

Date de rédaction : ${todayFr()}

Instructions spécifiques :
- Le titre doit être "Dossier Médical — [Prénom Nom]"
- Inclure une analyse de l'évolution de santé si plusieurs consultations existent
- Mettre en évidence les pathologies récurrentes ou chroniques
- Synthétiser les traitements administrés avec leur efficacité si documentée
- Signaler toute alerte médicale importante (allergies, inaptitude, etc.)
- Si aucune consultation : indiquer que le dossier est vierge et établir l'état initial`,
    });

    const id = Math.floor(Math.random() * 9000) + 1000;
    const ref = makeRef(id);
    const html = buildHtml(data, ref);
    const filename = `DossierMedical-${nom.trim().replace(/\s+/g, '_')}-${new Date().getFullYear()}.pdf`;

    return NextResponse.json({ html, filename });
  } catch (err) {
    console.error('[AI dossier-medical]', err);
    return NextResponse.json({ error: 'Erreur lors de la génération du dossier médical.' }, { status: 500 });
  }
}
