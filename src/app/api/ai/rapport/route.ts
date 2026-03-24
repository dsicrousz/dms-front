import { NextRequest, NextResponse } from 'next/server';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, ImageRun, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, Footer,
  convertInchesToTwip, UnderlineType,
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
const LIGHT_GRAY_BG  = 'f9fafb';

const tblBorder = { style: BorderStyle.SINGLE, size: 4, color: 'e5e7eb' } as const;
const tblBorders = { top: tblBorder, bottom: tblBorder, left: tblBorder, right: tblBorder, insideHorizontal: tblBorder, insideVertical: tblBorder };

const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder };

function makeRef(id: number) {
  return `CROUS/Z-RPT-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
}

function todayFr() {
  return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

// ─── Build docx document ──────────────────────────────────────────────────────

async function buildDocx(report: ReportData, ref: string): Promise<Buffer> {
  // Load header image
  let imageBuffer: Buffer | null = null;
  try {
    const imgPath = path.join(process.cwd(), 'public', 'En-tete Officielle CROUSZ.png');
    imageBuffer = fs.readFileSync(imgPath);
  } catch {
    // Image not found — skip
  }

  const children: (Paragraph | Table)[] = [];

  // ── 1. Header table: image left | ref+date right ──────────────────────────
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
        children: [
          new TextRun({ text: `Ziguinchor, le ${todayFr()}`, italics: true, size: 18, color: GRAY }),
        ],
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
        children: [
          new TextRun({ text: report.typeRapport, italics: true, size: 16, color: GRAY }),
        ],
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

  // ── 2. Green separator ────────────────────────────────────────────────────
  children.push(
    new Paragraph({
      spacing: { before: 120, after: 120 },
      border: { bottom: { style: BorderStyle.THICK, size: 24, color: GREEN } },
      children: [],
    }),
  );

  // ── 3. Title banner ───────────────────────────────────────────────────────
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 180, after: 180 },
      shading: { type: ShadingType.SOLID, color: GREEN },
      children: [
        new TextRun({
          text: report.titre.toUpperCase(),
          bold: true, color: WHITE, size: 28, allCaps: true,
        }),
      ],
    }),
  );

  // ── 4. Resume box ─────────────────────────────────────────────────────────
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
      children: [
        new TextRun({ text: report.resume, size: 24, color: DARK, italics: true }),
      ],
    }),
  );

  // ── 5. Content sections ───────────────────────────────────────────────────
  for (const section of report.sections) {
    // Section heading with green left border effect (via shading strip)
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 100 },
        children: [
          new TextRun({ text: section.heading, bold: true, color: GREEN, size: 24 }),
        ],
      }),
    );

    // Thin green underline
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 120 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GREEN } },
        children: [],
      }),
    );

    // Paragraphs
    for (const para of section.paragraphs) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          spacing: { before: 100, after: 100, line: 360 },
          children: [new TextRun({ text: para, size: 24, color: DARK })],
        }),
      );
    }

    // Bullets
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

    // Table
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

  // ── 6. Conclusion ─────────────────────────────────────────────────────────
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

  // ── 7. Recommendations ───────────────────────────────────────────────────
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

  // ── 8. Signature area ─────────────────────────────────────────────────────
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

  // ── Build document ────────────────────────────────────────────────────────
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

// ─── POST /api/ai/rapport ─────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { prompt, stats } = await req.json();

    if (!prompt?.trim()) {
      return NextResponse.json({ error: 'Veuillez fournir une description du rapport souhaité.' }, { status: 400 });
    }

    // Build context from stats
    const statsContext = stats ? `
Données disponibles du système :
- Dossiers médicaux totaux : ${stats.totaux?.dossiers ?? 'N/A'}
- Consultations totales : ${stats.totaux?.consultations ?? 'N/A'}
- Prescriptions totales : ${stats.totaux?.prescriptions ?? 'N/A'}
- Patients locaux : ${stats.totaux?.patients ?? 'N/A'}
- Consultations aujourd'hui : ${stats.aujourdhui?.consultations ?? 'N/A'}
- Nouveaux dossiers aujourd'hui : ${stats.aujourdhui?.nouveauxDossiers ?? 'N/A'}
- Répartition dossiers : Étudiants ${stats.repartitionDossiers?.etudiants ?? 0}, Personnel ${stats.repartitionDossiers?.personnel ?? 0}, Externe ${stats.repartitionDossiers?.externe ?? 0}
- Prescriptions en attente : ${stats.alertes?.prescriptionsEnAttente ?? 0}
${stats.activite7jours?.length ? `- Activité 7 jours : ${stats.activite7jours.map((d: any) => `${d.jour}: ${d.consultations} consultations, ${d.dossiers} dossiers`).join(' | ')}` : ''}
` : '';

    const { object: report } = await generateObject({
      model: openai('gpt-4o'),
      temperature: 0.3,
      schema: reportSchema,
      system: `Tu es un expert en rédaction de rapports administratifs et médicaux pour le Service Médical du CROUS/Z (Centre Régional des Œuvres Universitaires Sociales de Ziguinchor, Sénégal).

Génère un rapport officiel, formel, exhaustif et visuellement riche en français. Le rapport doit :
- Être rédigé dans un style administratif et médical professionnel
- Utiliser des données chiffrées lorsqu'elles sont disponibles
- Être conforme aux standards documentaires des établissements universitaires sénégalais
- Être objectif, factuel et analytique
- Inclure des analyses pertinentes, pas seulement lister des faits

MISE EN FORME ENRICHIE (obligatoire) :
- Commence chaque titre de section par un emoji pertinent : 📊 statistiques/chiffres, 🏥 données médicales, 📋 synthèse/bilan, 🎯 objectifs/résultats, 📈 tendances/évolution, 💊 prescriptions/traitements, 👥 patients/population, 📅 calendrier/planning, ⚠️ alertes/vigilance, ✅ conformité/validation
- Pour toute section contenant des données comparatives ou chiffrées, inclure un tableau (champ "tableau") avec des en-têtes clairs et des données précises issues du contexte fourni
- Dans les bullets, inclure des statistiques chiffrées concrètes (pourcentages, ratios, totaux) quand c'est pertinent
- Rendre le contenu visuellement informatif : alterner paragraphes d'analyse et données structurées

Le rapport sera produit pour la direction du CROUS/Z et potentiellement partagé avec des partenaires institutionnels.`,
      prompt: `Demande : ${prompt.trim()}

${statsContext}

Date de production : ${todayFr()}`,
    });

    // Generate unique ref
    const id = Math.floor(Math.random() * 9000) + 1000;
    const ref = makeRef(id);

    // Build Word document
    const docxBuffer = await buildDocx(report, ref);
    const docxBase64 = docxBuffer.toString('base64');

    const filename = `Rapport-CROUSZ-${new Date().getFullYear()}-${String(id).padStart(4, '0')}.docx`;

    return NextResponse.json({ report, docxBase64, filename, ref });
  } catch (err) {
    console.error('[AI rapport]', err);
    return NextResponse.json({ error: 'Erreur lors de la génération du rapport.' }, { status: 500 });
  }
}
