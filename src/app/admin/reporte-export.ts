import { Injectable } from '@angular/core';
import { FilaFacturacion } from './reportes-admin';

@Injectable({
  providedIn: 'root'
})
export class ReporteExport {
  // "2026-11-29" -> "29/11/2026"
  private fecha(dia: string): string {
    const [anio, mes, d] = String(dia).slice(0, 10).split('-');
    return `${d}/${mes}/${anio}`;
  }

  private pesos(n: number): string {
    return '$ ' + Math.round(n).toLocaleString('es-AR');
  }

  private descargar(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  private nombreArchivo(extension: string): string {
    const hoy = new Date().toLocaleDateString('en-CA');
    return `facturacion-${hoy}.${extension}`;
  }

  // ---------------- PDF ----------------

  // La librería se carga recién al exportar, para no hacer más pesada la carga inicial
  async pdf(filas: FilaFacturacion[], dias: number) {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();

    const colDia = 20;
    const colEntradas = ancho - 70;
    const colFacturado = ancho - 20;

    const encabezadoTabla = (y: number) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(30, 30, 30);
      doc.text('Día', colDia, y);
      doc.text('Entradas', colEntradas, y, { align: 'right' });
      doc.text('Facturado', colFacturado, y, { align: 'right' });
      doc.setDrawColor(150, 150, 150);
      doc.line(colDia, y + 2, colFacturado, y + 2);
    };

    // Título
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, ancho, 28, 'F');
    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('TP CINE · Reporte de facturación', 20, 17);

    doc.setTextColor(60, 60, 60);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Período: últimos ${dias} días. Las entradas canceladas no se cuentan.`, 20, 38);
    doc.text(`Generado el ${this.fecha(new Date().toLocaleDateString('en-CA'))}`, 20, 44);

    let y = 56;
    encabezadoTabla(y);
    y += 8;

    doc.setFont('helvetica', 'normal');
    for (const f of filas) {
      if (y > 275) {
        doc.addPage();
        y = 25;
        encabezadoTabla(y);
        y += 8;
        doc.setFont('helvetica', 'normal');
      }
      doc.setFontSize(10);
      doc.setTextColor(30, 30, 30);
      doc.text(this.fecha(f.dia), colDia, y);
      doc.text(String(f.entradas), colEntradas, y, { align: 'right' });
      doc.text(this.pesos(f.facturado), colFacturado, y, { align: 'right' });
      y += 7;
    }

    // Total
    const totalEntradas = filas.reduce((acc, f) => acc + f.entradas, 0);
    const totalFacturado = filas.reduce((acc, f) => acc + f.facturado, 0);
    if (y > 270) {
      doc.addPage();
      y = 25;
    }
    doc.setDrawColor(150, 150, 150);
    doc.line(colDia, y - 4, colFacturado, y - 4);
    doc.setFont('helvetica', 'bold');
    doc.text('Total', colDia, y + 2);
    doc.text(String(totalEntradas), colEntradas, y + 2, { align: 'right' });
    doc.text(this.pesos(totalFacturado), colFacturado, y + 2, { align: 'right' });

    doc.save(this.nombreArchivo('pdf'));
  }

  // ---------------- Excel (.xlsx) ----------------

  private xml(texto: string): string {
    return texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Un .xlsx es un zip con unos pocos archivos XML. Lo armamos a mano con fflate (liviana y sin
  // dependencias) en lugar de sumar una librería grande solo para una tabla de tres columnas.
  async construirExcel(filas: FilaFacturacion[]): Promise<Uint8Array> {
    const { zipSync, strToU8 } = await import('fflate');

    const texto = (celda: string, valor: string, estilo: number) =>
      `<c r="${celda}" t="inlineStr" s="${estilo}"><is><t>${this.xml(valor)}</t></is></c>`;
    const numero = (celda: string, valor: number, estilo: number) =>
      `<c r="${celda}" s="${estilo}"><v>${valor}</v></c>`;
    const formula = (celda: string, f: string, valor: number, estilo: number) =>
      `<c r="${celda}" s="${estilo}"><f>${f}</f><v>${valor}</v></c>`;

    // Estilos: 0 normal, 1 negrita, 2 pesos, 3 pesos en negrita
    let filasXml = `<row r="1">${texto('A1', 'Día', 1)}${texto('B1', 'Entradas', 1)}${texto('C1', 'Facturado', 1)}</row>`;
    filas.forEach((f, i) => {
      const r = i + 2;
      filasXml +=
        `<row r="${r}">` +
        texto(`A${r}`, this.fecha(f.dia), 0) +
        numero(`B${r}`, f.entradas, 0) +
        numero(`C${r}`, f.facturado, 2) +
        `</row>`;
    });

    const ultima = filas.length + 1;
    const rt = filas.length + 2;
    const totalEntradas = filas.reduce((acc, f) => acc + f.entradas, 0);
    const totalFacturado = filas.reduce((acc, f) => acc + f.facturado, 0);
    filasXml +=
      `<row r="${rt}">` +
      texto(`A${rt}`, 'Total', 1) +
      formula(`B${rt}`, `SUM(B2:B${ultima})`, totalEntradas, 1) +
      formula(`C${rt}`, `SUM(C2:C${ultima})`, totalFacturado, 3) +
      `</row>`;

    const cabecera = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const archivos: { [ruta: string]: Uint8Array } = {
      '[Content_Types].xml': strToU8(
        cabecera +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          '</Types>'
      ),
      '_rels/.rels': strToU8(
        cabecera +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>'
      ),
      'xl/workbook.xml': strToU8(
        cabecera +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="Facturación" sheetId="1" r:id="rId1"/></sheets></workbook>'
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        cabecera +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          '</Relationships>'
      ),
      'xl/styles.xml': strToU8(
        cabecera +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0"/></numFmts>' +
          '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
          '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
          '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="4">' +
          '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
          '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
          '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
          '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
          '</cellXfs></styleSheet>'
      ),
      'xl/worksheets/sheet1.xml': strToU8(
        cabecera +
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<cols><col min="1" max="1" width="16" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/>' +
          '<col min="3" max="3" width="16" customWidth="1"/></cols>' +
          `<sheetData>${filasXml}</sheetData></worksheet>`
      )
    };

    return zipSync(archivos);
  }

  async excel(filas: FilaFacturacion[]) {
    const bytes = await this.construirExcel(filas);
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    this.descargar(blob, this.nombreArchivo('xlsx'));
  }
}



