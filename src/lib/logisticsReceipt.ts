import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';

export interface PrintableLogisticsTransaction {
  id: string;
  type: 'masuk' | 'keluar';
  refCode: string;
  destination: string;
  recipientName?: string;
  recipientPhone?: string;
  notes: string;
  items: Array<{ itemId: string; barcode: string; name: string; qty: number; unit: string }>;
  actorName: string;
  createdAt: string;
}

const MAKO_ADDRESS =
  'Belakang Rusunawa Rancacili, Jl. Babakan Karet, Derwati, Kec. Rancasari, Kota Bandung, Jawa Barat 40292';

export function formatReceiptDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function downloadLogisticsReceiptPdf(trx: PrintableLogisticsTransaction): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isOut = trx.type === 'keluar';
  const title = isOut
    ? 'SURAT JALAN / BUKTI PENGELUARAN LOGISTIK'
    : 'BUKTI PENERIMAAN BARANG LOGISTIK';
  const totalQty = trx.items.reduce((s, it) => s + Number(it.qty || 0), 0);

  // Header band
  doc.setFillColor(7, 17, 31);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(234, 88, 12);
  doc.rect(0, 34, 210, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('TAGANA KOTA BANDUNG', 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Taruna Siaga Bencana - Dinas Sosial Kota Bandung', 14, 19);
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(MAKO_ADDRESS, 14, 25);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 105, 46, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const metaY = 55;
  doc.text(`No. Referensi`, 14, metaY);
  doc.text(`: ${trx.refCode}`, 46, metaY);
  doc.text(`Tanggal`, 120, metaY);
  doc.text(`: ${formatReceiptDate(trx.createdAt)}`, 142, metaY);

  doc.text(isOut ? 'Tujuan' : 'Asal / Sumber', 14, metaY + 6);
  doc.text(`: ${trx.destination || '-'}`, 46, metaY + 6);
  doc.text(isOut ? `Petugas Logistik` : `Petugas Gudang`, 120, metaY + 6);
  doc.text(`: ${trx.actorName || '-'}`, 148, metaY + 6);

  let nextY = metaY + 12;
  if (isOut && (trx.recipientName || trx.recipientPhone)) {
    doc.text('Penerima (Kasi Kesos)', 14, nextY);
    doc.text(`: ${trx.recipientName || '-'}`, 52, nextY);
    doc.text('No. HP', 120, nextY);
    doc.text(`: ${trx.recipientPhone || '-'}`, 148, nextY);
    nextY += 6;
  }
  if (trx.notes) {
    doc.text('Catatan', 14, nextY);
    doc.text(`: ${trx.notes}`, 46, nextY);
    nextY += 6;
  }

  autoTable(doc, {
    startY: nextY + 4,
    head: [['No', 'Kode Barcode / QR', 'Nama Produk', 'Qty', 'Satuan']],
    body: trx.items.map((it, idx) => [
      String(idx + 1),
      it.barcode,
      it.name,
      String(it.qty),
      it.unit,
    ]),
    foot: [['', '', 'TOTAL KESELURUHAN', String(totalQty), `${trx.items.length} jenis`]],
    theme: 'grid',
    headStyles: { fillColor: [11, 25, 44], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [15, 23, 42] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { cellWidth: 42 },
      3: { halign: 'right', cellWidth: 18 },
      4: { halign: 'center', cellWidth: 26 },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 140) + 16;
  const sigY = Math.min(finalY, 245);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(isOut ? 'Petugas Logistik / Pengantar,' : 'Petugas Gudang,', 40, sigY, { align: 'center' });
  doc.text(isOut ? 'Penerima (Kasi Kesos),' : 'Pengirim / Penyerah,', 105, sigY, { align: 'center' });
  doc.text('Mengetahui,', 170, sigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('KETUA FK.TAGANA KOTA BANDUNG', 170, sigY + 4.5, { align: 'center' });

  doc.text(`( ${trx.actorName || 'Petugas Logistik'} )`, 40, sigY + 24, { align: 'center' });
  doc.text(`( ${trx.recipientName || 'Kasi Kesos Kel.'} )`, 105, sigY + 24, { align: 'center' });
  doc.text('ROMLAH', 170, sigY + 24, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('NIAT : 13.06.0421', 170, sigY + 28.5, { align: 'center' });

  doc.save(`${trx.refCode}.pdf`);
}

export async function downloadLogisticsReceiptImage(
  element: HTMLElement,
  refCode: string
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
  });
  const link = document.createElement('a');
  link.download = `${refCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function printLogisticsReceipt(trx: PrintableLogisticsTransaction): void {
  const isOut = trx.type === 'keluar';
  const title = isOut
    ? 'SURAT JALAN / BUKTI PENGELUARAN LOGISTIK'
    : 'BUKTI PENERIMAAN BARANG LOGISTIK';
  const totalQty = trx.items.reduce((s, it) => s + Number(it.qty || 0), 0);
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const rowsHtml = trx.items
    .map(
      (it, idx) =>
        `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td style="font-family:monospace;font-weight:700">${esc(it.barcode)}</td>
          <td>${esc(it.name)}</td>
          <td style="text-align:right;font-weight:700">${it.qty}</td>
          <td style="text-align:center">${esc(it.unit)}</td>
        </tr>`
    )
    .join('');

  const win = window.open('', '_blank', 'width=820,height=720');
  if (!win) return;
  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${esc(trx.refCode)} - ${esc(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 24px; }
    .hdr { background: #07111f; color: #fff; padding: 16px 20px; border-bottom: 4px solid #ea580c; border-radius: 10px 10px 0 0; }
    .hdr h1 { margin: 0; font-size: 18px; letter-spacing: 0.02em; }
    .hdr p { margin: 3px 0 0; font-size: 11px; color: #cbd5e1; }
    .box { border: 1px solid #cbd5e1; border-top: 0; padding: 20px; border-radius: 0 0 10px 10px; }
    h2 { text-align: center; font-size: 14px; margin: 0 0 14px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; font-size: 12px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; }
    th { background: #0b192c; color: #fff; text-align: left; }
    tfoot td { background: #f1f5f9; font-weight: 700; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-top: 28px; text-align: center; font-size: 11px; }
    .sig-name { margin-top: 46px; font-weight: 700; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>TAGANA KOTA BANDUNG</h1>
    <p>Taruna Siaga Bencana - Dinas Sosial Kota Bandung</p>
    <p>${esc(MAKO_ADDRESS)}</p>
  </div>
  <div class="box">
    <h2>${esc(title)}</h2>
    <div class="meta">
      <div><strong>No. Referensi:</strong> ${esc(trx.refCode)}</div>
      <div><strong>Tanggal:</strong> ${esc(formatReceiptDate(trx.createdAt))}</div>
      <div><strong>${isOut ? 'Tujuan' : 'Asal / Sumber'}:</strong> ${esc(trx.destination)}</div>
      <div><strong>${isOut ? 'Petugas Logistik' : 'Petugas Gudang'}:</strong> ${esc(trx.actorName)}</div>
      ${isOut && (trx.recipientName || trx.recipientPhone) ? `<div><strong>Penerima (Kasi Kesos):</strong> ${esc(trx.recipientName || '-')}</div><div><strong>No. HP:</strong> ${esc(trx.recipientPhone || '-')}</div>` : ''}
      ${trx.notes ? `<div style="grid-column:1/-1"><strong>Catatan:</strong> ${esc(trx.notes)}</div>` : ''}
    </div>
    <table>
      <thead>
        <tr><th style="width:36px;text-align:center">No</th><th style="width:150px">Kode</th><th>Nama Produk</th><th style="width:60px;text-align:right">Qty</th><th style="width:90px;text-align:center">Satuan</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr><td colspan="3" style="text-align:right">TOTAL KESELURUHAN</td><td style="text-align:right">${totalQty}</td><td style="text-align:center">${trx.items.length} jenis</td></tr>
      </tfoot>
    </table>
    <div class="sigs">
      <div>${isOut ? 'Petugas Logistik / Pengantar,' : 'Petugas Gudang,'}<div class="sig-name">( ${esc(trx.actorName || 'Petugas Logistik')} )</div></div>
      <div>${isOut ? 'Penerima (Kasi Kesos),' : 'Pengirim / Penyerah,'}<div class="sig-name">( ${esc(trx.recipientName || 'Kasi Kesos Kel.')} )</div></div>
      <div>Mengetahui,<br/><strong>KETUA FK.TAGANA KOTA BANDUNG</strong><div class="sig-name">ROMLAH</div><div>NIAT : 13.06.0421</div></div>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
