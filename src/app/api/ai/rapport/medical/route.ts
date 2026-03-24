import { NextRequest, NextResponse } from 'next/server';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, ImageRun, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, Footer,
  convertInchesToTwip,
} from 'docx';
import fs from 'fs';
import path from 'path';

// ─── Report schema ────────────────────────────────────────────────────────────

const reportSchema = z.object({
  titre: z.string(),
  typeRapport: z.string(),
  resume: z.string(),
  sections: z.array(z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
    bullets: z.array(z.string()).nullable(),
    tableau: z.object({
      headers: z.array(z.string()),
      rows: z.array(z.array(z.string())),
    }).nullable(),
  })).min(3).max(8),
  conclusion: z.string(),
  recommandations: z.array(z.string()).nullable(),
});

export type ReportData = z.infer<typeof reportSchema>;

// ─── Docx helpers ─────────────────────────────────────────────────────────────

const GREEN          = '155c32';
const WHITE          = 'FFFFFF';
const DARK           = '1a1a1a';
const GRAY           = '555555';
const LIGHT_GREEN_BG = 'f0fdf4';

const tblBorder = { style: BorderStyle.SINGLE, size: 4, color: 'e5e7eb' } as const;
const tblBorders = { top: tblBorder, bottom: tblBorder, left: tblBorder, right: tblBorder, insideHorizontal: tblBorder, insideVertical: tblBorder };

const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder };

function makeRef(id: number) {
  return `CROUS/Z-MED-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
}

function todayFr() {
  return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

// ─── Build docx document ──────────────────────────────────────────────────────

async function buildDocx(report: ReportData, ref: string): Promise<Buffer> {
  let imageBuffer: Buffer | null = null;
  try {
    const imgPath = path.join(process.cwd(), 'public', 'En-tete Officielle CROUSZ.png');
    imageBuffer = fs.readFileSync(imgPath);
  } catch {
    // Image not found — skip
  }

  const children: (Paragraph | Table)[] = [];

  const imageCell = imageBuffer
    ? new TableCell({
        borders: noBorders,
        children: [
          new Paragraph({
            children: [
              new ImageRun({ data: imageBuffer, transformation: { width: 220, height: 146 }, type: 'png' }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Division Médico-Social', bold: true, color: GREEN, size: 18, allCaps: true }),
            ],
            spacing: { before: 0 },
          }),
        ],
      })
    : new TableCell({
        borders: noBorders,
        children: [
          new Paragraph({ children: [new TextRun({ text: 'CROUS/Z', bold: true, color: GREEN, size: 32, allCaps: true })] }),
          new Paragraph({ children: [new TextRun({ text: 'Division Médico-Social', bold: true, color: GREEN, size: 18, allCaps: true })] }),
        ],
      });

  const metaCell = new TableCell({
    borders: noBorders,
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [new TextRun({ text: `Ziguinchor, le ${todayFr()}`, italics: true, size: 18, color: GRAY })],
      }),
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 60 },
        children: [
          new TextRun({ text: 'N° ', size: 18, color: GRAY }),
          new TextRun({ text: ref, bold: true, size: 18, color: DARK }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 60 },
        children: [new TextRun({ text: report.typeRapport, italics: true, size: 16, color: GRAY })],
      }),
    ],
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: noBorders,
      rows: [
        new TableRow({
          children: [
            imageCell,
            new TableCell({ borders: noBorders, width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph('')] }),
            metaCell,
          ],
        }),
      ],
    }),
  );

  children.push(
    new Paragraph({
      spacing: { before: 120, after: 120 },
      border: { bottom: { style: BorderStyle.THICK, size: 24, color: GREEN } },
      children: [],
    }),
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 180, after: 180 },
      shading: { type: ShadingType.SOLID, color: GREEN },
      children: [
        new TextRun({ text: report.titre.toUpperCase(), bold: true, color: WHITE, size: 28, allCaps: true }),
      ],
    }),
  );

  children.push(
    new Paragraph({
      spacing: { before: 240, after: 60 },
      children: [new TextRun({ text: 'Résumé exécutif', bold: true, color: GREEN, size: 22, allCaps: true })],
    }),
    new Paragraph({
      shading: { type: ShadingType.SOLID, color: LIGHT_GREEN_BG },
      spacing: { before: 0, after: 240, line: 360 },
      indent: { left: 120, right: 120 },
      alignment: AlignmentType.BOTH,
      children: [new TextRun({ text: report.resume, size: 24, color: DARK, italics: true })],
    }),
  );

  for (const section of report.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 100 },
        children: [new TextRun({ text: section.heading, bold: true, color: GREEN, size: 24 })],
      }),
      new Paragraph({
        spacing: { before: 0, after: 120 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GREEN } },
        children: [],
      }),
    );

    for (const para of section.paragraphs) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          spacing: { before: 100, after: 100, line: 360 },
          children: [new TextRun({ text: para, size: 24, color: DARK })],
        }),
      );
    }

    if (section.bullets && section.bullets.length > 0) {
      for (const bullet of section.bullets) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 60, after: 60 },
            children: [new TextRun({ text: bullet, size: 24, color: DARK })],
          }),
        );
      }
    }

    if (section.tableau && section.tableau.headers.length > 0) {
      children.push(
        new Paragraph({ spacing: { before: 120, after: 60 }, children: [] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: section.tableau.headers.map(h =>
                new TableCell({
                  borders: tblBorders,
                  shading: { type: ShadingType.SOLID, color: GREEN },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 80, after: 80 },
                      children: [new TextRun({ text: h, bold: true, color: WHITE, size: 20, font: 'Arial' })],
                    }),
                  ],
                })
              ),
            }),
            ...section.tableau.rows.map((row, ri) =>
              new TableRow({
                children: row.map(cell =>
                  new TableCell({
                    borders: tblBorders,
                    shading: { type: ShadingType.SOLID, color: ri % 2 === 0 ? WHITE : LIGHT_GREEN_BG },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 60, after: 60 },
                        children: [new TextRun({ text: cell, size: 20, color: DARK })],
                      }),
                    ],
                  })
                ),
              })
            ),
          ],
        }),
        new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
      );
    }
  }

  children.push(
    new Paragraph({
      spacing: { before: 320, after: 100 },
      children: [new TextRun({ text: 'Conclusion', bold: true, color: GREEN, size: 24 })],
    }),
    new Paragraph({
      spacing: { before: 0, after: 120 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GREEN } },
      children: [],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 100, after: 100, line: 360 },
      children: [new TextRun({ text: report.conclusion, size: 24, color: DARK })],
    }),
  );

  if (report.recommandations && report.recommandations.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 280, after: 100 },
        children: [new TextRun({ text: 'Recommandations', bold: true, color: GREEN, size: 24 })],
      }),
      new Paragraph({
        spacing: { before: 0, after: 120 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GREEN } },
        children: [],
      }),
    );
    for (const rec of report.recommandations) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 60, after: 60 },
          children: [new TextRun({ text: rec, size: 24, color: DARK })],
        }),
      );
    }
  }

  children.push(
    new Paragraph({ children: [], spacing: { before: 480 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: noBorders,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: noBorders,
              children: [
                new Paragraph({ children: [new TextRun({ text: `Fait à Ziguinchor, le ${todayFr()}`, size: 18, color: GRAY })] }),
              ],
            }),
            new TableCell({
              borders: noBorders,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: 'Le Médecin Chef', bold: true, size: 20, color: DARK })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 60 },
                  children: [new TextRun({ text: 'Signature & Cachet Officiel', italics: true, size: 16, color: GRAY })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 600 },
                  border: { top: { style: BorderStyle.SINGLE, size: 6, color: GRAY } },
                  children: [new TextRun({ text: 'Service Médical — CROUS/Z', size: 16, color: GRAY })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  const doc = new Document({
    creator: 'CROUS/Z — Service Médical',
    title: report.titre,
    description: report.resume,
    styles: {
      default: {
        document: { run: { font: 'Times New Roman', size: 24, color: DARK } },
      },
    },
    sections: [{
      properties: {
        page: {
          margin: {
            top: convertInchesToTwip(1),
            right: convertInchesToTwip(1),
            bottom: convertInchesToTwip(1),
            left: convertInchesToTwip(1),
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              border: { top: { style: BorderStyle.SINGLE, size: 6, color: GREEN } },
              spacing: { before: 60 },
              children: [
                new TextRun({ text: 'CROUS/Z  •  (+221) 33 990 17 35  •  www.crousz.sn  •  Université Assane Seck de Ziguinchor — Diabir', size: 14, color: GRAY }),
              ],
            }),
          ],
        }),
      },
      children,
    }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

// ─── Stats context builder ────────────────────────────────────────────────────

function buildMedicalContext(stats: any): string {
  const extended = stats?.extended;
  const detail   = stats?.detail;

  const consultMois = extended?.consultationsParMois?.length
    ? `\nConsultations par mois (12 mois) :\n${extended.consultationsParMois.map((m: any) => `  - ${m.label} : total ${m.total} (médicale ${m.medicale}, dentaire ${m.dentaire}, psycho-sociale ${m.psychoSociale})`).join('\n')}`
    : '';

  const prescMois = extended?.prescriptionsParMois?.length
    ? `\nPrescriptions par mois (12 mois) :\n${extended.prescriptionsParMois.map((m: any) => `  - ${m.label} : total ${m.total}, à renouveler ${m.aRenouveler}`).join('\n')}`
    : '';

  const hospMois = extended?.hospitalisationsParMois?.length
    ? `\nHospitalisations par mois (12 mois) :\n${extended.hospitalisationsParMois.map((m: any) => `  - ${m.label} : ${m.total}`).join('\n')}`
    : '';

  const pathSection = detail?.pathologies
    ? `
=== ÉPIDÉMIOLOGIE ET PATHOLOGIES CIM-10 ===
- Taux de codage CIM-10 : ${detail.pathologies.tauxCodage}%
- Consultations codées sur 12 mois : ${detail.pathologies.avecCode} / ${detail.pathologies.total12mois}
- Top codes CIM-10 : ${detail.pathologies.topCodes.slice(0, 8).map((p: any) => `${p.code ?? 'Non codé'} (${p.count} cas)`).join(', ')}
- Top catégories pathologiques : ${detail.pathologies.topCategories.slice(0, 6).map((c: any) => `${c.categorie ?? 'Autres'} (${c.count} cas)`).join(', ')}`
    : '\n(données épidémiologiques détaillées non disponibles pour cette requête)';

  const morbSection = detail?.morbiditeMensuelle?.length
    ? `\nMorbidité mensuelle :\n${detail.morbiditeMensuelle.map((m: any) => `  - ${m.label} : ${m.total} consultations, ${m.avecDiagnostic} avec diagnostic, ${m.avecPathologie} codées CIM-10`).join('\n')}`
    : '';

  const rdvSection = detail?.rendezVous?.prochains30j?.length
    ? `\nProchains rendez-vous (30j) : ${detail.rendezVous.prochains30j.length} planifiés`
    : '';

  return `Données médicales disponibles du système DME — CROUS/Z :

=== TOTAUX GÉNÉRAUX ===
- Dossiers médicaux actifs : ${extended?.totaux?.dossiers ?? 'N/A'}
- Consultations totales : ${extended?.totaux?.consultations ?? 'N/A'}
- Prescriptions totales : ${extended?.totaux?.prescriptions ?? 'N/A'} (dont ${extended?.totaux?.prescriptionsARenouveler ?? 'N/A'} à renouveler)
- Hospitalisations totales : ${extended?.totaux?.hospitalisations ?? 'N/A'}

=== SITUATION EN TEMPS RÉEL ===
- Patients actuellement hospitalisés : ${detail?.hospitalisationsEnCours ?? 'N/A'}
- Rendez-vous médicaux à venir : ${detail?.rendezVous?.aVenir ?? 'N/A'}${rdvSection}

=== RÉPARTITION DES CONSULTATIONS ===
Par type :
- Médicale (générale) : ${extended?.repartitionType?.medicale ?? 'N/A'} consultations
- Dentaire : ${extended?.repartitionType?.dentaire ?? 'N/A'} consultations
- Psycho-sociale : ${extended?.repartitionType?.psychoSociale ?? 'N/A'} consultations
Par sexe (patients locaux) :
- Masculin : ${extended?.repartitionSexe?.masculin ?? 'N/A'}
- Féminin : ${extended?.repartitionSexe?.feminin ?? 'N/A'}

=== TENDANCES SUR 12 MOIS ===${consultMois}${prescMois}${hospMois}
${pathSection}${morbSection}`;
}

// ─── POST /api/ai/rapport/medical ────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { prompt, stats } = await req.json();

    if (!prompt?.trim()) {
      return NextResponse.json({ error: 'Veuillez fournir une description du rapport souhaité.' }, { status: 400 });
    }

    const statsContext = stats ? buildMedicalContext(stats) : '';

    const { object: report } = await generateObject({
      model: openai('gpt-4o'),
      temperature: 0.3,
      schema: reportSchema,
      system: `Tu es un médecin-expert et spécialiste en santé universitaire, chargé de la rédaction de rapports médicaux officiels pour le Service Médical du CROUS/Z (Centre Régional des Œuvres Universitaires Sociales de Ziguinchor, Sénégal).

Tu as accès aux données réelles du système DME (Dossiers Médicaux Électroniques) couvrant :
- Les consultations médicales (générale, dentaire, psycho-sociale) des étudiants et personnels
- Le suivi des prescriptions médicales et traitements en cours
- Les hospitalisations (entrées, sorties, durées, motifs)
- Les dossiers patients et leur répartition (étudiants NCS, personnel, externes)
- Les rendez-vous médicaux planifiés
- L'épidémiologie : pathologies CIM-10, morbidité mensuelle, tendances sanitaires
- L'évolution temporelle de l'activité médicale sur 12 mois

Génère un rapport médical officiel, formel, exhaustif et analytique en français. Le rapport doit :
- Être rédigé dans un style médical et administratif professionnel, adapté aux établissements de santé universitaire sénégalais
- Analyser les données chiffrées fournies avec un regard clinique et épidémiologique
- Identifier les tendances, les points d'alerte et les axes d'amélioration
- Être conforme aux standards documentaires du CROUS/Z et du Ministère de la Santé sénégalais
- Inclure des recommandations médicales concrètes et applicables

MISE EN FORME ENRICHIE (obligatoire) :
- Commence chaque titre de section par un emoji pertinent : 🏥 données médicales/hospitalisations, 📊 statistiques/chiffres, 💊 prescriptions/traitements, 👥 patients/population, 📈 tendances/évolution, 🦠 épidémiologie/pathologies, 📅 rendez-vous/planning, ⚠️ alertes médicales, ✅ résultats/conformité, 🎯 objectifs/recommandations
- Pour les données comparatives (types consultation, morbidité mensuelle, répartition), inclure un tableau structuré
- Dans les bullets, inclure des statistiques chiffrées précises (pourcentages, ratios, moyennes)
- Analyser les données CIM-10 si disponibles pour identifier les pathologies prioritaires

Le rapport sera soumis à la direction du CROUS/Z et pourra être partagé avec le Rectorat de l'UASZ et les partenaires institutionnels.`,
      prompt: `Demande : ${prompt.trim()}

${statsContext}

Date de production : ${todayFr()}`,
    });

    const id = Math.floor(Math.random() * 9000) + 1000;
    const ref = makeRef(id);
    const docxBuffer = await buildDocx(report, ref);
    const docxBase64 = docxBuffer.toString('base64');
    const filename = `Rapport-Medical-CROUSZ-${new Date().getFullYear()}-${String(id).padStart(4, '0')}.docx`;

    return NextResponse.json({ report, docxBase64, filename, ref });
  } catch (err) {
    console.error('[AI rapport médical]', err);
    return NextResponse.json({ error: 'Erreur lors de la génération du rapport médical.' }, { status: 500 });
  }
}
