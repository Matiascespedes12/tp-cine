import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CuponAdmin, CuponesAdmin } from '../cupones-admin';

@Component({
  selector: 'app-cupones',
  imports: [CommonModule, FormsModule],
  templateUrl: './cupones.html',
  styleUrl: './cupones.scss'
})
export class Cupones implements OnInit {
  cupones: CuponAdmin[] = [];
  cargando = true;
  error: string | null = null;
  mensaje: string | null = null;

  // Formulario para crear un cupón por edad
  nuevoCodigo = '';
  nuevoPorcentaje: number | null = null;
  nuevaEdad: number | null = 50;
  creando = false;

  constructor(
    private servicio: CuponesAdmin,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    this.cupones = await this.servicio.obtener();
    this.cargando = false;
    this.cdr.detectChanges();
  }

  tipoTexto(c: CuponAdmin): string {
    if (c.tipo === 'primera_compra') return 'Primera compra';
    return c.edad_minima ? `Para mayores de ${c.edad_minima} años` : 'Segmentado';
  }

  async guardar(c: CuponAdmin) {
    this.error = null;
    this.mensaje = null;

    const porcentaje = Number(c.porcentaje);
    if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
      this.error = 'El porcentaje tiene que ser un número entre 0 y 100.';
      return;
    }

    const r = await this.servicio.actualizar(c.id, porcentaje, c.activo);
    if (r.exito) {
      this.mensaje = `Cupón ${c.codigo} actualizado: ${porcentaje}%${c.activo ? '' : ' (desactivado)'}.`;
    } else {
      this.error = r.error || 'No se pudo guardar el cupón.';
    }
    this.cdr.detectChanges();
  }

  async crear() {
    this.error = null;
    this.mensaje = null;

    const codigo = this.nuevoCodigo.trim().toUpperCase();
    const porcentaje = Number(this.nuevoPorcentaje);
    const edad = Number(this.nuevaEdad);

    if (!codigo) {
      this.error = 'Ingresá un código para el cupón.';
      return;
    }
    if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100) {
      this.error = 'El porcentaje tiene que ser un número entre 1 y 100.';
      return;
    }
    if (!Number.isInteger(edad) || edad < 1 || edad > 120) {
      this.error = 'La edad mínima tiene que ser un número entero entre 1 y 120.';
      return;
    }

    this.creando = true;
    const r = await this.servicio.crearPorEdad(codigo, porcentaje, edad);
    this.creando = false;

    if (r.exito) {
      this.mensaje = `Cupón ${codigo} creado: ${porcentaje}% para mayores de ${edad} años.`;
      this.nuevoCodigo = '';
      this.nuevoPorcentaje = null;
      this.nuevaEdad = 50;
      this.cupones = await this.servicio.obtener();
    } else {
      this.error = r.error || 'No se pudo crear el cupón.';
    }
    this.cdr.detectChanges();
  }
}


