import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FilaFacturacion, ReportesAdmin } from '../reportes-admin';
import { ReporteExport } from '../reporte-export';

@Component({
  selector: 'app-reportes',
  imports: [CommonModule, FormsModule],
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss'
})
export class Reportes implements OnInit {
  filas: FilaFacturacion[] = [];
  dias = 30;
  cargando = true;
  exportando = false;
  error: string | null = null;

  constructor(
    private servicio: ReportesAdmin,
    private exportador: ReporteExport,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.cargando = true;
    this.error = null;

    const r = await this.servicio.facturacion(Number(this.dias));
    this.filas = r.filas;
    this.error = r.error ?? null;

    this.cargando = false;
    this.cdr.detectChanges();
  }

  get totalEntradas(): number {
    return this.filas.reduce((acc, f) => acc + f.entradas, 0);
  }

  get totalFacturado(): number {
    return this.filas.reduce((acc, f) => acc + f.facturado, 0);
  }

  async exportarPdf() {
    await this.exportar(() => this.exportador.pdf(this.filas, Number(this.dias)));
  }

  async exportarExcel() {
    await this.exportar(() => this.exportador.excel(this.filas));
  }

  private async exportar(accion: () => Promise<void>) {
    this.exportando = true;
    this.error = null;
    this.cdr.detectChanges();

    try {
      await accion();
    } catch (e) {
      console.error('Error al exportar el reporte:', e);
      this.error = 'No se pudo generar el archivo.';
    }

    this.exportando = false;
    this.cdr.detectChanges();
  }
}