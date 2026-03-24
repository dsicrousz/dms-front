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
  return `CROUS/Z-PHA-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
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
                  children: [new TextRun({ text: 'Le Pharmacien Responsable', bold: true, size: 20, color: DARK })],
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
                  children: [new TextRun({ text: 'Pharmacie — CROUS/Z', size: 16, color: GRAY })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  const doc = new Document({
    creator: 'CROUS/Z — Pharmacie',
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

function buildPharmacieContext(stats: any): string {
  const stockCat = stats?.stockParCategorie?.length
    ? `\nStock par catégorie thérapeutique :\n${stats.stockParCategorie.map((c: any) => `  - ${c.categorie} : ${c.medicaments} médicament(s) — ${c.stock.toLocaleString('fr-FR')} unités en stock`).join('\n')}`
    : '';

  const topMeds = stats?.topMedicaments?.length
    ? `\nTop 10 médicaments par stock disponible :\n${stats.topMedicaments.slice(0, 10).map((m: any, i: number) => `  ${i + 1}. ${m.dci}${m.nomCommercial ? ` (${m.nomCommercial})` : ''} — ${m.stockActuel} unités — Catégorie: ${m.categorieTherapeutique}${m.prixVente ? ` — Prix: ${m.prixVente} FCFA` : ''}`).join('\n')}`
    : '';

  const lotsExpir = stats?.lotsProchesPeremption?.length
    ? `\nLots proches de péremption (≤ 90 jours) :\n${stats.lotsProchesPeremption.map((lot: any) => `  - ${lot.medicament}${lot.numeroLot ? ` (lot: ${lot.numeroLot})` : ''} : ${lot.quantite} unités — expire le ${lot.datePeremption}`).join('\n')}`
    : '\nAucun lot proche de péremption (stock sain)';

  const mouvMois = stats?.mouvementsParMois?.length
    ? `\nMouvements de stock par mois (12 mois) :\n${stats.mouvementsParMois.map((m: any) => `  - ${m.label} : entrées ${m.entrees} unités, sorties ${m.sorties} unités`).join('\n')}`
    : '';

  const ventesMois = stats?.ventesParMois?.length
    ? `\nVentes par mois (12 mois) :\n${stats.ventesParMois.map((m: any) => `  - ${m.label} : ${m.count} vente(s) — ${m.montant.toLocaleString('fr-FR')} FCFA`).join('\n')}`
    : '';

  const abcSection = stats?.analyseABC
    ? `
=== ANALYSE ABC (CLASSIFICATION PAR VALEUR CONSOMMÉE) ===
- Période analysée : ${stats.analyseABC.periodeJours} jours
- Valeur totale consommée : ${stats.analyseABC.totalValeur.toLocaleString('fr-FR')} FCFA
- Classe A (représente ~80% de la valeur) : ${stats.analyseABC.resume.A} médicament(s)
- Classe B (représente ~15% de la valeur) : ${stats.analyseABC.resume.B} médicament(s)
- Classe C (représente ~5% de la valeur) : ${stats.analyseABC.resume.C} médicament(s)
Top médicaments Classe A (plus forte valeur consommée) :
${stats.analyseABC.items.filter((i: any) => i.classe === 'A').slice(0, 8).map((i: any) => `  - ${i.dci}${i.nomCommercial ? ` (${i.nomCommercial})` : ''} : quantité ${i.quantite.toLocaleString('fr-FR')}, valeur ${Math.round(i.valeur).toLocaleString('fr-FR')} FCFA (${i.pctCumul}% cumulé)`).join('\n')}`
    : '\n(analyse ABC non disponible pour cette période)';

  return `Données pharmaceutiques disponibles du système DME — CROUS/Z :

=== ÉTAT GÉNÉRAL DU STOCK ===
- Médicaments actifs référencés : ${stats?.totaux?.medicamentsActifs ?? 'N/A'}
- Lots de médicaments en stock : ${stats?.totaux?.lotsActifs ?? 'N/A'}
- Valeur totale du stock : ${stats?.totaux?.valeurStock?.toLocaleString('fr-FR') ?? 'N/A'} FCFA
- Médicaments en alerte de stock (sous seuil minimal) : ${stats?.totaux?.medicamentsEnAlerte ?? 'N/A'}
- Lots proches de péremption (≤ 90 jours) : ${stats?.totaux?.lotsProchesPeremption ?? 'N/A'}
${stockCat}
${topMeds}

=== GESTION DES PÉREMPTIONS ===${lotsExpir}

=== ACTIVITÉ DES 12 DERNIERS MOIS ===${mouvMois}${ventesMois}
${abcSection}`;
}

// ─── POST /api/ai/rapport/pharmacie ──────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { prompt, stats } = await req.json();

    if (!prompt?.trim()) {
      return NextResponse.json({ error: 'Veuillez fournir une description du rapport souhaité.' }, { status: 400 });
    }

    const statsContext = stats ? buildPharmacieContext(stats) : '';

    const { object: report } = await generateObject({
      model: openai('gpt-4o'),
      temperature: 0.3,
      schema: reportSchema,
      system: `Tu es un pharmacien-expert et gestionnaire de stocks médicaux, chargé de la rédaction de rapports pharmaceutiques officiels pour la Pharmacie du CROUS/Z (Centre Régional des Œuvres Universitaires Sociales de Ziguinchor, Sénégal).

Tu as accès aux données réelles du système DME (Dossiers Médicaux Électroniques) couvrant l'intégralité de la gestion pharmaceutique :
- L'état du stock : médicaments actifs, quantités disponibles par catégorie thérapeutique, valeur du stock
- La gestion des lots : numéros, dates de péremption, alertes de stock (médicaments sous seuil minimal)
- Les mouvements de stock : entrées (réceptions, achats, dons), sorties (ventes, dispensations, péremptions), transferts
- Les ventes et dispensations : chiffre d'affaires mensuel, nombre de transactions
- Les réceptions et fournisseurs : historique d'approvisionnement
- Les inventaires : bilan et régularisation des écarts
- L'analyse ABC : classification des médicaments par valeur consommée (règle 80/15/5)

Génère un rapport pharmaceutique officiel, formel, exhaustif et analytique en français. Le rapport doit :
- Être rédigé dans un style pharmaceutique et administratif professionnel, adapté à la gestion hospitalière universitaire sénégalaise
- Analyser les données chiffrées avec un regard pharmacien : rotations de stock, taux de rupture, valeur immobilisée, efficacité des approvisionnements
- Identifier les risques (péremptions imminentes, médicaments en rupture) et les opportunités d'optimisation
- Appliquer les bonnes pratiques de gestion de stocks pharmaceutiques (FIFO, analyse ABC, seuils d'alerte)
- Inclure des recommandations concrètes : commandes prioritaires, rationalisations, améliorations de la chaîne d'approvisionnement

MISE EN FORME ENRICHIE (obligatoire) :
- Commence chaque titre de section par un emoji pertinent : 💊 stock/médicaments, 📊 statistiques/chiffres, 📦 lots/inventaire, 🏪 ventes/dispensation, 📈 tendances/évolution, ⚠️ alertes/péremptions/ruptures, 📋 analyse/synthèse, 🔄 mouvements/approvisionnement, ✅ conformité/résultats, 🎯 recommandations
- Pour les données de stock par catégorie et l'analyse ABC, inclure des tableaux structurés avec colonnes claires
- Dans les bullets, inclure des indicateurs chiffrés précis (taux de rotation, ratio, valeur, pourcentage)
- Mettre en évidence les médicaments de classe A (haute valeur) pour une gestion prioritaire

Le rapport sera soumis à la direction du CROUS/Z, au Médecin Chef et pourra être partagé avec les autorités de régulation pharmaceutique et les fournisseurs.`,
      prompt: `Demande : ${prompt.trim()}

${statsContext}

Date de production : ${todayFr()}`,
    });

    const id = Math.floor(Math.random() * 9000) + 1000;
    const ref = makeRef(id);
    const docxBuffer = await buildDocx(report, ref);
    const docxBase64 = docxBuffer.toString('base64');
    const filename = `Rapport-Pharmacie-CROUSZ-${new Date().getFullYear()}-${String(id).padStart(4, '0')}.docx`;

    return NextResponse.json({ report, docxBase64, filename, ref });
  } catch (err) {
    console.error('[AI rapport pharmacie]', err);
    return NextResponse.json({ error: 'Erreur lors de la génération du rapport pharmaceutique.' }, { status: 500 });
  }
}
