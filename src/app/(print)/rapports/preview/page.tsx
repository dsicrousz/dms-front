'use client';

import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { ReportData } from '@/app/api/ai/rapport/route';

const STORAGE_KEY = 'crousz_rapport_preview';

const today = () =>
  new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const watermarkUrl = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220">
    <text x="160" y="95" fill="rgba(21,92,50,0.055)" font-family="Arial,sans-serif" font-size="17" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 95)" letter-spacing="5">DOCUMENT OFFICIEL</text>
    <text x="160" y="145" fill="rgba(21,92,50,0.04)" font-family="Arial,sans-serif" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(-38 160 145)" letter-spacing="4">CROUS/Z • SERVICE MÉDICAL</text>
  </svg>`
)}")`;

export default function RapportPreviewPage() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [ref, setRef] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const { report, ref } = JSON.parse(raw);
        setReport(report);
        setRef(ref);
      }
    } catch {
      // ignore
    }
  }, []);

  if (!report) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e5e7eb' }}>
        <p style={{ color: '#6b7280', fontFamily: 'Georgia, serif', fontSize: '14px' }}>Chargement du rapport…</p>
      </div>
    );
  }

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
      `}</style>

      {/* ── Toolbar ── */}
      <div className="no-print" style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: '#1a1a1a', padding: '12px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
      }}>
        <span style={{ color: '#9ca3af', fontSize: '13px', fontFamily: 'Arial, sans-serif', fontWeight: '600' }}>
          {report.titre} — {ref}
        </span>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => window.print()} style={{
            display: 'flex', alignItems: 'center', gap: '7px',
            padding: '8px 20px', background: '#155c32', color: 'white',
            border: 'none', borderRadius: '7px', fontWeight: '700', fontSize: '13px', cursor: 'pointer',
          }}>
            <Printer size={15} /> Imprimer / PDF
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

          {/* ── Header ── */}
          <div className="avoid-break" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 36px 0', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0 }}>
              <div style={{ overflow: 'hidden', height: '260px', lineHeight: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/En-tete%20Officielle%20CROUSZ.png" alt="CROUS/Z" style={{ height: '300px', width: 'auto', display: 'block' }} />
              </div>
              <p style={{ fontSize: '10px', fontWeight: '800', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.12em', textTransform: 'uppercase', margin: 0 }}>
                Division Médico-Social
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '9.5px', fontFamily: 'Arial, sans-serif', color: '#555', fontStyle: 'italic', margin: 0 }}>Ziguinchor, le {today()}</p>
              <p style={{ fontSize: '9.5px', fontFamily: 'Arial, sans-serif', color: '#555', margin: '4px 0 0' }}>
                N°&nbsp;<span style={{ fontFamily: 'Courier New, monospace', fontWeight: '700', color: '#222' }}>{ref}</span>
              </p>
              <p style={{ fontSize: '9px', fontFamily: 'Arial, sans-serif', color: '#888', margin: '4px 0 0', fontStyle: 'italic' }}>{report.typeRapport}</p>
            </div>
          </div>

          {/* ── Separator ── */}
          <div style={{ position: 'relative', height: '3.5px', background: 'linear-gradient(to right, #0d3d20, #155c32, #2d9e5f, #155c32, #0d3d20)', margin: '10px 36px 0', borderRadius: '2px' }} />

          {/* ── Title Banner ── */}
          <div style={{ position: 'relative', margin: '16px 36px 0', padding: '11px 0', background: '#155c32', borderRadius: '5px', textAlign: 'center' }}>
            <p style={{ color: 'white', fontWeight: '900', fontSize: '13.5px', letterSpacing: '0.12em', fontFamily: 'Arial, sans-serif', margin: 0, textTransform: 'uppercase' }}>
              {report.titre}
            </p>
          </div>

          {/* ── Body ── */}
          <div style={{ position: 'relative', padding: '20px 44px 0', flex: 1, color: '#1a1a1a', fontSize: '12px', lineHeight: '1.5' }}>

            {/* Resume */}
            <div style={{
              background: '#f0fdf4', border: '1px solid #bbf7d0',
              borderRadius: '6px', padding: '12px 16px', margin: '0 0 18px',
            }}>
              <p style={{ fontSize: '9.5px', fontWeight: '800', color: '#155c32', fontFamily: 'Arial', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 6px' }}>
                Résumé exécutif
              </p>
              <p style={{ fontSize: '12px', color: '#374151', lineHeight: '1.5', margin: 0, fontStyle: 'italic', textAlign: 'justify' }}>{report.resume}</p>
            </div>

            {/* Sections */}
            {report.sections.map((section, i) => (
              <div key={i} className="avoid-break" style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0 6px' }}>
                  <div style={{ width: '4px', height: '16px', background: '#155c32', borderRadius: '2px', flexShrink: 0 }} />
                  <p style={{ fontWeight: '800', fontSize: '11px', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase', margin: 0 }}>
                    {section.heading}
                  </p>
                  <div style={{ flex: 1, height: '1px', background: '#d1d5db' }} />
                </div>
                {section.paragraphs.map((para, j) => (
                  <p key={j} style={{ margin: '0 0 8px', textAlign: 'justify', fontSize: '12px', lineHeight: '1.5', color: '#1a1a1a' }}>{para}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul style={{ paddingLeft: '20px', margin: '6px 0' }}>
                    {section.bullets.map((b, j) => (
                      <li key={j} style={{ fontSize: '12px', lineHeight: '1.5', color: '#374151', marginBottom: '4px' }}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.tableau && section.tableau.headers.length > 0 && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', margin: '10px 0 14px', fontSize: '11px' }}>
                    <thead>
                      <tr>
                        {section.tableau.headers.map((h, hi) => (
                          <th key={hi} style={{ background: '#155c32', color: 'white', padding: '7px 10px', textAlign: 'center', fontFamily: 'Arial, sans-serif', fontWeight: '700', fontSize: '10px', letterSpacing: '0.05em', border: '1px solid #0d3d20' }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.tableau.rows.map((row, ri) => (
                        <tr key={ri} style={{ background: ri % 2 === 0 ? 'white' : '#f0fdf4' }}>
                          {row.map((cell, ci) => (
                            <td key={ci} style={{ padding: '6px 10px', border: '1px solid #e5e7eb', fontSize: '11px', textAlign: 'center', color: '#1a1a1a', lineHeight: '1.4' }}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}

            {/* Conclusion */}
            <div className="avoid-break" style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0 6px' }}>
                <div style={{ width: '4px', height: '16px', background: '#155c32', borderRadius: '2px' }} />
                <p style={{ fontWeight: '800', fontSize: '11px', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase', margin: 0 }}>Conclusion</p>
                <div style={{ flex: 1, height: '1px', background: '#d1d5db' }} />
              </div>
              <p style={{ margin: '0 0 8px', textAlign: 'justify', fontSize: '12px', lineHeight: '1.5', color: '#1a1a1a' }}>{report.conclusion}</p>
            </div>

            {/* Recommendations */}
            {report.recommandations && report.recommandations.length > 0 && (
              <div className="avoid-break" style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0 6px' }}>
                  <div style={{ width: '4px', height: '16px', background: '#155c32', borderRadius: '2px' }} />
                  <p style={{ fontWeight: '800', fontSize: '11px', color: '#155c32', fontFamily: 'Arial, sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase', margin: 0 }}>Recommandations</p>
                  <div style={{ flex: 1, height: '1px', background: '#d1d5db' }} />
                </div>
                <ul style={{ paddingLeft: '20px', margin: '6px 0' }}>
                  {report.recommandations.map((r, i) => (
                    <li key={i} style={{ fontSize: '12px', lineHeight: '1.5', color: '#374151', marginBottom: '4px' }}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Signature */}
            <div className="avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '60px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '11px', color: '#444' }}>
                <p style={{ margin: 0 }}>Fait à <strong>Ziguinchor</strong>,</p>
                <p style={{ margin: '2px 0 0' }}>le {today()}</p>
              </div>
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
          <div style={{ position: 'relative', marginTop: '32px' }}>
            <div style={{ height: '3px', background: '#155c32' }} />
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
