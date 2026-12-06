import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { ReviewerDocument } from './reviewerEngine';

const FONT_FAMILY = 'Times New Roman';
const BLACK_HEX = '000000';

/**
 * Exports a ReviewerDocument to DOCX strictly following the approved academic style:
 * - Times New Roman
 * - 12 pt black body text (24 half-points)
 * - Black bold headings (no blue Word heading styles)
 * - Simple centered cover page with placeholders when unknown
 * - Clean tables & minimal decoration
 */
export async function exportReviewerToDocx(reviewer: ReviewerDocument): Promise<void> {
  const coverChildren: Paragraph[] = [
    new Paragraph({ spacing: { before: 2400 } }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: reviewer.title,
          font: FONT_FAMILY,
          size: 32, // 16 pt
          bold: true,
          color: BLACK_HEX,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `Subject: ${reviewer.subjectCode}`,
          font: FONT_FAMILY,
          size: 24, // 12 pt
          color: BLACK_HEX,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `Prepared by: ${reviewer.studentName}`,
          font: FONT_FAMILY,
          size: 24,
          color: BLACK_HEX,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `Academic Term: ${reviewer.termName}`,
          font: FONT_FAMILY,
          size: 24,
          color: BLACK_HEX,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Date: ${reviewer.generatedAt}`,
          font: FONT_FAMILY,
          size: 24,
          color: BLACK_HEX,
        }),
      ],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  const bodyChildren: (Paragraph | Table)[] = [];

  for (const section of reviewer.sections) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 240, after: 120 },
        children: [
          new TextRun({
            text: section.heading,
            font: FONT_FAMILY,
            size: 28, // 14 pt black bold heading (never blue)
            bold: true,
            color: BLACK_HEX,
          }),
        ],
      })
    );

    for (const para of section.paragraphs) {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 120, line: 276 },
          children: [
            new TextRun({
              text: para,
              font: FONT_FAMILY,
              size: 24, // 12 pt black body text
              color: BLACK_HEX,
            }),
          ],
        })
      );
    }
  }

  if (reviewer.allKeyTerms.length > 0) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 280, after: 140 },
        children: [
          new TextRun({
            text: 'Key Terminology Summary',
            font: FONT_FAMILY,
            size: 28,
            bold: true,
            color: BLACK_HEX,
          }),
        ],
      })
    );

    const tableRows = [
      new TableRow({
        children: ['Term', 'Definition'].map(
          (header) =>
            new TableCell({
              width: { size: header === 'Term' ? 30 : 70, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                left: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                right: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
              },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: header,
                      font: FONT_FAMILY,
                      size: 24,
                      bold: true,
                      color: BLACK_HEX,
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      ...reviewer.allKeyTerms.map(
        (kt) =>
          new TableRow({
            children: [kt.term, kt.definition].map(
              (cellText, idx) =>
                new TableCell({
                  width: { size: idx === 0 ? 30 : 70, type: WidthType.PERCENTAGE },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                    left: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                    right: { style: BorderStyle.SINGLE, size: 4, color: BLACK_HEX },
                  },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: cellText,
                          font: FONT_FAMILY,
                          size: 24,
                          bold: idx === 0,
                          color: BLACK_HEX,
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      ),
    ];

    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: tableRows,
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        children: [...coverChildren, ...bodyChildren],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${reviewer.subjectCode.replace(/[^a-z0-9-_]/gi, '_')}-Reviewer.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exports a ReviewerDocument to PDF using Times New Roman 12pt black academic formatting.
 */
export function exportReviewerToPdf(reviewer: ReviewerDocument): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 72; // 1 inch
  const maxWidth = pageWidth - margin * 2;

  // Cover page
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(16);
  pdf.text(reviewer.title, pageWidth / 2, 240, { align: 'center', maxWidth });

  pdf.setFont('times', 'normal');
  pdf.setFontSize(12);
  pdf.text(`Subject: ${reviewer.subjectCode}`, pageWidth / 2, 280, { align: 'center' });
  pdf.text(`Prepared by: ${reviewer.studentName}`, pageWidth / 2, 304, { align: 'center' });
  pdf.text(`Academic Term: ${reviewer.termName}`, pageWidth / 2, 328, { align: 'center' });
  pdf.text(`Date: ${reviewer.generatedAt}`, pageWidth / 2, 352, { align: 'center' });

  pdf.addPage();
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  for (const sec of reviewer.sections) {
    ensureSpace(28);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(14);
    const headingLines = pdf.splitTextToSize(sec.heading, maxWidth) as string[];
    pdf.text(headingLines, margin, y);
    y += headingLines.length * 18 + 6;

    pdf.setFont('times', 'normal');
    pdf.setFontSize(12);
    for (const para of sec.paragraphs) {
      const wrapped = pdf.splitTextToSize(para, maxWidth) as string[];
      ensureSpace(wrapped.length * 15 + 8);
      pdf.text(wrapped, margin, y);
      y += wrapped.length * 15 + 8;
    }
  }

  pdf.save(`${reviewer.subjectCode.replace(/[^a-z0-9-_]/gi, '_')}-Reviewer.pdf`);
}
