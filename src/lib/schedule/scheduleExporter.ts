import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import type { DayCode } from '../../types/cor';
import type { GeneratedOccurrence, ScheduleRule } from '../../types/schedule';

/**
 * Parses a time string like "8:00 AM", "03:30:00 PM", or "13:30" into minutes since midnight.
 */
export function parseTimeToMinutes(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();

  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [37, 99, 235];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

const ORDERED_DAYS: { code: DayCode; label: string }[] = [
  { code: 'Mon', full: 'Monday' } as unknown as { code: DayCode; label: string },
  { code: 'Tue', full: 'Tuesday' } as unknown as { code: DayCode; label: string },
  { code: 'Wed', full: 'Wednesday' } as unknown as { code: DayCode; label: string },
  { code: 'Thu', full: 'Thursday' } as unknown as { code: DayCode; label: string },
  { code: 'Fri', full: 'Friday' } as unknown as { code: DayCode; label: string },
  { code: 'Sat', full: 'Saturday' } as unknown as { code: DayCode; label: string },
  { code: 'Sun', full: 'Sunday' } as unknown as { code: DayCode; label: string },
].map((d) => ({ code: d.code, label: (d as unknown as { full: string }).full }));

export interface OneWeekDayGroup {
  dayCode: DayCode;
  dayLabel: string;
  rules: ScheduleRule[];
}

/**
 * Builds a 1-week schedule directly from ScheduleRule[] (works even before classes start).
 */
export function buildOneWeekRuleSchedule(rules: ScheduleRule[]): OneWeekDayGroup[] {
  return ORDERED_DAYS.map((d) => {
    const dayRules = rules
      .filter((r) => r.class_days.includes(d.code))
      .sort(
        (a, b) =>
          (parseTimeToMinutes(a.start_time) ?? 0) - (parseTimeToMinutes(b.start_time) ?? 0)
      );
    return { dayCode: d.code, dayLabel: d.label, rules: dayRules };
  });
}

export interface WeeklyScheduleRow {
  dayLabel: string;
  dateIso: string;
  occurrence: GeneratedOccurrence;
}

export function buildWeeklyScheduleCsv(
  rows: WeeklyScheduleRow[],
  weekLabel: string
): string {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const activeRows = rows.filter((r) => !r.occurrence.is_cancelled);
  const uniqueCodes = new Set(activeRows.map((r) => r.occurrence.subject_code));

  const lines: string[] = [
    'SCHEDMATE | MY WEEKLY SCHEDULE,,,,,',
    `${escape(`One-week view (${weekLabel}) • Generated from your active schedule`)},,,,,`,
    ',,,,,',
    'Day,Subject Code,Subject Name,Start Time,End Time,Room,Modality',
    ...activeRows.map((r) =>
      [
        escape(r.dayLabel),
        escape(r.occurrence.subject_code),
        escape(r.occurrence.subject_description),
        escape(r.occurrence.start_time),
        escape(r.occurrence.end_time),
        escape(r.occurrence.room),
        escape(r.occurrence.modality),
      ].join(',')
    ),
    ',,,,,',
    'WEEK AT A GLANCE,',
    ',',
    'Metric,Value',
    `Scheduled class entries,${activeRows.length}`,
    `Unique subjects (by code),${uniqueCodes.size}`,
  ];

  return lines.join('\n');
}

/**
 * Exports a styled, colorful .xlsx Weekly Schedule workbook using ExcelJS.
 * Works directly from schedule rules even before classes start.
 */
export async function exportOneWeekScheduleToExcel(
  rules: ScheduleRule[],
  termName: string
): Promise<void> {
  const groups = buildOneWeekRuleSchedule(rules);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SchedMate';
  const sheet = workbook.addWorksheet('Weekly Schedule', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  sheet.columns = [
    { key: 'day', width: 15 },
    { key: 'code', width: 16 },
    { key: 'name', width: 38 },
    { key: 'start', width: 14 },
    { key: 'end', width: 14 },
    { key: 'room', width: 14 },
    { key: 'modality', width: 16 },
  ];

  // Title banner
  sheet.mergeCells('A1:G1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'SCHEDMATE  |  MY WEEKLY SCHEDULE';
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.mergeCells('A2:G2');
  const subCell = sheet.getCell('A2');
  subCell.value = `One-week schedule  •  ${termName}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.addRow([]);

  // Table header
  const headerRow = sheet.addRow([
    'Day',
    'Subject Code',
    'Subject Name',
    'Start Time',
    'End Time',
    'Room',
    'Modality',
  ]);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  let totalEntries = 0;
  const uniqueCodes = new Set<string>();

  for (const grp of groups) {
    for (const rule of grp.rules) {
      totalEntries++;
      uniqueCodes.add(rule.subject_code);
      const row = sheet.addRow([
        grp.dayLabel,
        rule.subject_code,
        rule.subject_description || '—',
        rule.start_time,
        rule.end_time,
        rule.room || 'TBA',
        rule.explicit_modality || 'Per Rotation',
      ]);
      row.height = 21;

      const argbHex = `FF${rule.color_hex.replace('#', '').toUpperCase()}`;
      row.eachCell((cell, colNumber) => {
        cell.font = {
          name: 'Calibri',
          size: 10.5,
          bold: colNumber === 2,
          color: { argb: colNumber === 2 ? argbHex : 'FF1E293B' },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });
    }
  }

  sheet.addRow([]);
  const glanceHeader = sheet.addRow(['WEEK AT A GLANCE', '']);
  glanceHeader.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };

  const metric1 = sheet.addRow(['Scheduled class entries', totalEntries]);
  const metric2 = sheet.addRow(['Unique subjects (by code)', uniqueCodes.size]);
  [metric1, metric2].forEach((r) => {
    r.getCell(1).font = { name: 'Calibri', size: 10.5, color: { argb: 'FF334155' } };
    r.getCell(2).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SchedMate-Weekly-Schedule.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exports a colorful 1-week schedule PDF directly from ScheduleRule[] (no dates required,
 * works even before classes start).
 */
export function exportOneWeekScheduleToPdf(
  rules: ScheduleRule[],
  termName: string,
  studentName?: string | null
): void {
  const groups = buildOneWeekRuleSchedule(rules);
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;

  // Top accent bar
  pdf.setFillColor(37, 99, 235);
  pdf.rect(0, 0, pageWidth, 10, 'F');

  // Title Header
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.text('SCHEDMATE', pageWidth / 2, 48, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(71, 85, 105);
  pdf.text('MY WEEKLY CLASS SCHEDULE  |  ONE-WEEK VIEW', pageWidth / 2, 65, { align: 'center' });

  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.roundedRect(margin, 80, contentWidth, 28, 6, 6, 'FD');
  pdf.setFontSize(9.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text(`Term: ${termName}`, margin + 12, 98);
  if (studentName) {
    pdf.text(`Student: ${studentName}`, pageWidth - margin - 12, 98, { align: 'right' });
  }

  let y = 130;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      pdf.addPage();
      y = 44;
    }
  };

  for (const grp of groups) {
    if (grp.rules.length === 0) continue;

    ensureSpace(64);

    // Day heading
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(30, 58, 138);
    pdf.text(grp.dayLabel.toUpperCase(), margin, y);
    y += 8;

    // Table header bar
    pdf.setFillColor(241, 245, 249);
    pdf.rect(margin, y, contentWidth, 20, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text('TIME', margin + 12, y + 13);
    pdf.text('SUBJECT CODE', margin + 140, y + 13);
    pdf.text('SUBJECT', margin + 235, y + 13);
    pdf.text('ROOM', margin + 455, y + 13);
    y += 20;

    for (const rule of grp.rules) {
      ensureSpace(24);
      const [r, g, b] = hexToRgb(rule.color_hex);

      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(226, 232, 240);
      pdf.rect(margin, y, contentWidth, 23, 'FD');

      // Colorful left accent stripe per subject
      pdf.setFillColor(r, g, b);
      pdf.rect(margin, y, 4, 23, 'F');

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(30, 41, 59);
      pdf.text(`${rule.start_time} – ${rule.end_time}`, margin + 12, y + 15);

      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(r, g, b);
      pdf.text(rule.subject_code.slice(0, 14), margin + 140, y + 15);

      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(15, 23, 42);
      pdf.text((rule.subject_description || '—').slice(0, 40), margin + 235, y + 15);
      pdf.text((rule.room || 'TBA').slice(0, 14), margin + 455, y + 15);
      y += 23;
    }

    y += 14;
  }

  ensureSpace(32);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Generated by SchedMate • Your Personal Academic Companion',
    pageWidth / 2,
    Math.min(y + 12, pageHeight - 30),
    { align: 'center' }
  );

  pdf.save('SchedMate-Weekly-Schedule.pdf');
}
