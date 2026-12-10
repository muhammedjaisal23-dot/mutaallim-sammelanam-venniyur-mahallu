import QRCode from 'qrcode';
import type { Language, ProgramConfig, TicketRecord } from '../types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [text];
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadTicketPng(
  ticket: TicketRecord,
  program: ProgramConfig,
  lang: Language
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const height = 1580;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  const programName = lang === 'ml' ? program.nameMl || program.name : program.name;
  const programDate = lang === 'ml' ? program.dateMl || program.date : program.date;
  const programVenue = lang === 'ml' ? program.venueMl || program.venue : program.venue;

  // Background canvas
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  const cardX = 56;
  const cardY = 56;
  const cardW = width - 112;
  const cardH = height - 112;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Clip to card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.clip();

  // Top Header Band
  const headerH = 340;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle emerald accent stripe at very top
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(cardX, cardY, cardW, 14);

  // Heading kicker
  ctx.fillStyle = '#5EEAD4';
  ctx.font = '600 24px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Venniyur Mahallu Sammelanam · December 25, 26, 27', cardX + 64, cardY + 84);

  // Program Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 48px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  const titleLines = wrapText(ctx, programName, cardW - 128, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, cardX + 64, cardY + 154 + idx * 60);
  });

  // Date & Venue
  const metaStartY = cardY + 164 + titleLines.length * 60;
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 28px "DM Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText(`${programDate}  ·  ${programVenue}`, cardX + 64, metaStartY);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText('Media · Project Council', cardX + 64, metaStartY + 40);

  // QR Section
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, ticket.qrToken, {
    width: 440,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  const qrBoxSize = 468;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = cardY + headerH + 56;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrBoxX + 14, qrBoxY + 14, 440, 440);

  // Ticket Number under QR
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 24px "DM Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText(
    lang === 'ml' ? 'ടിക്കറ്റ് നമ്പർ' : 'Ticket Number',
    width / 2,
    qrBoxY + qrBoxSize + 52
  );

  ctx.fillStyle = '#0F766E';
  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.fillText(ticket.ticketNumber, width / 2, qrBoxY + qrBoxSize + 112);

  // Perforated dashed divider
  const dividerY = qrBoxY + qrBoxSize + 162;
  ctx.save();
  ctx.setLineDash([12, 12]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(cardX + 40, dividerY);
  ctx.lineTo(cardX + cardW - 40, dividerY);
  ctx.stroke();
  ctx.restore();

  // Ticket Notch Cutouts
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.arc(cardX, dividerY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, dividerY, 26, 0, Math.PI * 2);
  ctx.fill();

  // Student Details Grid
  const detailStartY = dividerY + 64;
  const leftColX = cardX + 64;
  const rightColX = cardX + cardW / 2 + 24;

  const drawField = (label: string, value: string, x: number, y: number, maxW: number) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 24px "DM Sans", "Noto Sans Malayalam", sans-serif';
    ctx.fillText(label, x, y);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 32px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
    const lines = wrapText(ctx, value, maxW, 1);
    ctx.fillText(lines[0], x, y + 42);
  };

  drawField(
    lang === 'ml' ? 'വിദ്യാർത്ഥിയുടെ പേര്' : 'Student Name',
    ticket.name,
    leftColX,
    detailStartY,
    cardW - 128
  );

  drawField(
    lang === 'ml' ? 'ഫോൺ നമ്പർ' : 'Phone',
    ticket.phone,
    leftColX,
    detailStartY + 114,
    cardW / 2 - 80
  );

  drawField(
    lang === 'ml' ? 'വയസ്സ്' : 'Age',
    ticket.studentClass,
    rightColX,
    detailStartY + 114,
    cardW / 2 - 88
  );

  drawField(
    lang === 'ml' ? 'ഇൻസ്റ്റിറ്റ്യൂട്ട്' : 'Institute',
    ticket.institution,
    leftColX,
    detailStartY + 228,
    cardW / 2 - 80
  );

  drawField(
    lang === 'ml' ? 'യൂണിറ്റ്' : 'Unit',
    ticket.place,
    rightColX,
    detailStartY + 228,
    cardW / 2 - 88
  );

  // Bottom footer bar inside card
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(cardX, cardY + cardH - 86, cardW, 86);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, cardY + cardH - 86);
  ctx.lineTo(cardX + cardW, cardY + cardH - 86);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '500 24px "DM Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText(
    lang === 'ml'
      ? 'പ്രവേശന കവാടത്തിൽ ഈ QR കോഡ് കാണിക്കുക'
      : 'Present this QR code at the venue entrance for check-in',
    width / 2,
    cardY + cardH - 34
  );

  ctx.restore();

  triggerDownload(canvas.toDataURL('image/png'), `ticket-${ticket.ticketNumber}.png`);
}

export async function downloadPosterQrCardPng(
  registrationUrl: string,
  program: ProgramConfig,
  lang: Language
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1200;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  const programName = lang === 'ml' ? program.nameMl || program.name : program.name;
  const programDate = lang === 'ml' ? program.dateMl || program.date : program.date;
  const programVenue = lang === 'ml' ? program.venueMl || program.venue : program.venue;

  // Deep architectural slate background
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent band
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(0, 0, width, 24);

  // Header text
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5EEAD4';
  ctx.font = '600 28px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText('Venniyur Mahallu Sammelanam · December 25, 26, 27', width / 2, 126);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 62px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  const titleLines = wrapText(ctx, programName, width - 160, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, 220 + i * 76);
  });

  const metaY = 238 + titleLines.length * 76;
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 34px "DM Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText(`${programDate}  ·  ${programVenue}`, width / 2, metaY);

  // White QR Poster Frame
  const qrCardW = 760;
  const qrCardH = 840;
  const qrCardX = (width - qrCardW) / 2;
  const qrCardY = metaY + 72;

  drawRoundedRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, registrationUrl, {
    width: 640,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  ctx.drawImage(qrCanvas, (width - 640) / 2, qrCardY + 52, 640, 640);

  ctx.fillStyle = '#0F766E';
  ctx.font = '700 38px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText('Scan to Register', width / 2, qrCardY + 768);

  // Credit & URL footer
  ctx.fillStyle = '#5EEAD4';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Media · Project Council', width / 2, height - 118);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  const displayUrl = registrationUrl.replace(/^https?:\/\//, '');
  const urlLines = wrapText(ctx, displayUrl, width - 140, 1);
  ctx.fillText(urlLines[0], width / 2, height - 68);

  triggerDownload(canvas.toDataURL('image/png'), 'program-poster-registration-qr.png');
}

export async function downloadQrOnlyPng(registrationUrl: string): Promise<void> {
  const dataUrl = await QRCode.toDataURL(registrationUrl, {
    width: 1000,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
  triggerDownload(dataUrl, 'registration-qr-only.png');
}
