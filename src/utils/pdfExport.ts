import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AdminStats, ProgramConfig, TicketRecord } from '../types';

export function downloadRegistrationsPdf(
  rows: TicketRecord[],
  program: ProgramConfig,
  stats: AdminStats,
  filterLabel?: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(94, 234, 212); // teal-300
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('VENNIYUR MAHALLU SAMMELANAM (DEC 25, 26, 27)  |  REGISTRATION REPORT', 14, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(program.name || "Muta'allim Sammelanam", 14, 17);

  doc.setTextColor(203, 213, 225); // slate-300
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const metaLine = `${program.date}  |  ${program.venue}`;
  doc.text(metaLine, 14, 23.5);

  const generatedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.text(`Generated: ${generatedAt}`, pageWidth - 14, 23.5, { align: 'right' });

  // KPI Summary Strip
  const attendancePct = stats.total > 0 ? Math.round((stats.attended / stats.total) * 100) : 0;
  const kpiY = 34;
  const kpiItems = [
    { label: 'Total Registered', value: String(stats.total) },
    { label: 'Attended', value: String(stats.attended) },
    { label: 'Pending', value: String(stats.pending) },
    { label: 'Attendance Rate', value: `${attendancePct}%` },
  ];
  const cardGap = 4;
  const cardWidth = (pageWidth - 28 - cardGap * 3) / 4;

  kpiItems.forEach((item, index) => {
    const x = 14 + index * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, kpiY, cardWidth, 14, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x + 3.5, kpiY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x + 3.5, kpiY + 11.5);
  });

  if (filterLabel) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Showing: ${filterLabel} (${rows.length} records)`, 14, 53);
  }

  const tableRows = rows.map((r, idx) => [
    String(idx + 1),
    r.ticketNumber,
    r.name,
    r.phone,
    r.studentClass,
    r.institution,
    r.place,
    r.checkedIn ? 'Attended' : 'Registered',
    r.checkedInAt
      ? new Date(r.checkedInAt).toLocaleString('en-IN', {
          dateStyle: 'short',
          timeStyle: 'short',
        })
      : '-',
  ]);

  autoTable(doc, {
    startY: filterLabel ? 56 : 53,
    head: [
      ['#', 'Ticket', 'Full Name', 'Phone', 'Age', 'Institute', 'Unit', 'Status', 'Check-In Time'],
    ],
    body: tableRows,
    margin: { left: 14, right: 14, bottom: 16 },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 118, 110], // teal-700
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 25, fontStyle: 'bold' },
      2: { cellWidth: 44 },
      3: { cellWidth: 28 },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 48 },
      6: { cellWidth: 32 },
      7: { cellWidth: 24, halign: 'center' },
      8: { cellWidth: 'auto' },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - 14,
        pageHeight - 7,
        { align: 'right' }
      );
      doc.text(
        `${program.name || "Muta'allim Sammelanam"}  ·  Media — Project Council`,
        14,
        pageHeight - 7
      );
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`registrations-${dateTag}.pdf`);
}
