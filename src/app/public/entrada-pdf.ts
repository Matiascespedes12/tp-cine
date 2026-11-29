import { Injectable } from '@angular/core';
import QRCode from 'qrcode';

export interface EntradaParaPdf {
  butaca: string;
  tipo: string;
  codigo: string;
  conCandy: boolean;
}

export interface DatosEntradasPdf {
  pelicula: string;
  fechaHora: string;
  sala: string;
  restriccionEdad: number | null;
  entradas: EntradaParaPdf[];
}

@Injectable({
  providedIn: 'root'
})
export class EntradaPdf {
  private tipoTexto(tipo: string): string {
    if (tipo === 'vip') return 'VIP';
    if (tipo === 'accesible') return 'Accesible';
    return 'Común';
  }

  // Genera un PDF con una página por entrada (datos de la función + QR) y lo descarga.
  // La librería se carga recién al descargar, para no hacer más pesada la carga inicial.
  async descargar(datos: DatosEntradasPdf) {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();
    const centro = ancho / 2;

    const fecha = new Date(datos.fechaHora);
    const zona = 'America/Argentina/Buenos_Aires';
    const fechaTexto = fecha.toLocaleDateString('es-AR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: zona
    });
    const horaTexto = fecha.toLocaleTimeString('es-AR', {
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona
    }) + ' hs';

    for (let i = 0; i < datos.entradas.length; i++) {
      const e = datos.entradas[i];
      if (i > 0) doc.addPage();

      // Encabezado
      doc.setFillColor(17, 17, 17);
      doc.rect(0, 0, ancho, 42, 'F');
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(28);
      doc.text('TP CINE', centro, 22, { align: 'center' });
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(220, 220, 220);
      doc.text('ENTRADA', centro, 32, { align: 'center' });

      // Película
      doc.setTextColor(30, 30, 30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      const titulo = doc.splitTextToSize(datos.pelicula, 170) as string[];
      doc.text(titulo, centro, 62, { align: 'center' });
      let y = 62 + titulo.length * 9 + 6;

      // Datos de la función
      const filas: [string, string][] = [
        ['FECHA', fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1)],
        ['HORA', horaTexto],
        ['SALA', datos.sala],
        ['BUTACA', `${e.butaca} (${this.tipoTexto(e.tipo)})`]
      ];
      for (const [etiqueta, valor] of filas) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 120);
        doc.text(etiqueta, centro, y, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(30, 30, 30);
        doc.text(valor, centro, y + 6, { align: 'center' });
        y += 15;
      }

      // QR y código escrito (para el ingreso manual)
      y += 2;
      const png = await QRCode.toDataURL(e.codigo, { width: 600, margin: 1 });
      doc.addImage(png, 'PNG', centro - 35, y, 70, 70);
      y += 70 + 7;
      doc.setFont('courier', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      doc.text(e.codigo, centro, y, { align: 'center' });
      y += 10;

      // Avisos
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      if (e.conCandy) {
        doc.setTextColor(150, 110, 0);
        doc.text('Con este mismo QR también se retira el candy bar.', centro, y, { align: 'center' });
        y += 7;
      }
      if (datos.restriccionEdad) {
        doc.setTextColor(180, 30, 30);
        doc.text(
          `Película +${datos.restriccionEdad}: los menores deben ir acompañados de un adulto.`,
          centro, y, { align: 'center' }
        );
        y += 7;
      }

      // Pie
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(120, 120, 120);
      doc.text('Presentá este QR en el ingreso. Cada código sirve una sola vez.', centro, 280, { align: 'center' });
      doc.text(`Entrada ${i + 1} de ${datos.entradas.length}`, centro, 286, { align: 'center' });
    }

    const nombreArchivo = datos.pelicula
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
    doc.save(`entradas-${nombreArchivo || 'cine'}.pdf`);
  }
}