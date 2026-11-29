import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FuncionesAdmin, ResultadoRepeticion } from '../funciones-admin';
import { EsperaAdmin } from '../espera-admin/espera-admin';
import { Modal } from '../../core/modal';

@Component({
  selector: 'app-funciones',
  imports: [CommonModule, FormsModule, EsperaAdmin],
  templateUrl: './funciones.html',
  styleUrl: './funciones.scss'
})
export class Funciones implements OnInit {
  peliculas: { id: string; nombre: string; duracion_min: number }[] = [];
  proximas: any[] = [];

  peliculaId = '';
  fecha = '';
  hora = '';

  mensaje: string | null = null;
  error: string | null = null;
  guardando = false;
  hoy = new Date().toLocaleDateString('en-CA');

  // Funciones repetidas por día de la semana
  diasSemana = [
    { n: 1, etiqueta: 'Lun' },
    { n: 2, etiqueta: 'Mar' },
    { n: 3, etiqueta: 'Mié' },
    { n: 4, etiqueta: 'Jue' },
    { n: 5, etiqueta: 'Vie' },
    { n: 6, etiqueta: 'Sáb' },
    { n: 0, etiqueta: 'Dom' }
  ];
  repPeliculaId = '';
  repHora = '';
  repDesde = '';
  repHasta = '';
  repDias: number[] = [];
  repitiendo = false;
  errorRep: string | null = null;
  resumenRep: ResultadoRepeticion | null = null;

  constructor(
    private servicio: FuncionesAdmin,
    private modal: Modal,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    this.peliculas = await this.servicio.obtenerPeliculas();
    this.proximas = await this.servicio.obtenerProximasFunciones();
    this.cdr.detectChanges();
  }

  async crear() {
    this.mensaje = null;
    this.error = null;

    if (!this.peliculaId || !this.fecha || !this.hora) {
      this.error = 'Elegí película, fecha y hora.';
      return;
    }

    this.guardando = true;
    const resultado = await this.servicio.crearFuncion(this.peliculaId, this.fecha, this.hora);
    this.guardando = false;

    if (resultado.exito) {
      this.mensaje = `Función creada. El sistema le asignó la ${resultado.sala}.`;
      this.proximas = await this.servicio.obtenerProximasFunciones();
    } else {
      this.error = resultado.error || 'No se pudo crear la función.';
    }
    this.cdr.detectChanges();
  }

  toggleDia(n: number) {
    if (this.repDias.includes(n)) {
      this.repDias = this.repDias.filter(d => d !== n);
    } else {
      this.repDias = [...this.repDias, n];
    }
  }

  async crearRepetidas() {
    this.errorRep = null;
    this.resumenRep = null;

    if (!this.repPeliculaId || !this.repHora || !this.repDesde || !this.repHasta || this.repDias.length === 0) {
      this.errorRep = 'Elegí película, hora, al menos un día de la semana y el rango de fechas.';
      return;
    }
    if (this.repHasta < this.repDesde) {
      this.errorRep = 'La fecha final no puede ser anterior a la inicial.';
      return;
    }

    const fechas = this.servicio.fechasDelRango(this.repDesde, this.repHasta, this.repDias);
    if (fechas.length === 0) {
      this.errorRep = 'En ese rango no cae ninguno de los días elegidos.';
      return;
    }
    if (fechas.length > 60) {
      this.errorRep = 'Son demasiadas funciones de una vez (máximo 60). Acortá el rango.';
      return;
    }

    const confirmado = await this.modal.confirmar({
      titulo: 'Crear funciones repetidas',
      mensaje:
        `Se van a crear ${fechas.length} función(es) a las ${this.repHora}. ` +
        'La sala se asigna sola en cada una, respetando el margen de 30 minutos.',
      textoConfirmar: 'Crear funciones',
      textoCancelar: 'Volver'
    });
    if (!confirmado) return;

    this.repitiendo = true;
    this.cdr.detectChanges();

    this.resumenRep = await this.servicio.crearFuncionesRepetidas(this.repPeliculaId, this.repHora, fechas);
    this.repitiendo = false;
    this.proximas = await this.servicio.obtenerProximasFunciones();
    this.cdr.detectChanges();
  }

  async cancelar(funcion: any) {
    const confirmado = await this.modal.confirmar({
      titulo: 'Cancelar función',
      mensaje:
        `¿Cancelar la función de "${funcion.peliculas.nombre}"? ` +
        'Todas las entradas vendidas pasan a crédito y se avisa a cada comprador. No se puede deshacer.',
      textoConfirmar: 'Cancelar función',
      textoCancelar: 'Volver',
      peligro: true
    });
    if (!confirmado) return;

    this.mensaje = null;
    this.error = null;

    const resultado = await this.servicio.cancelarFuncion(funcion.id);

    if (resultado.exito && resultado.resumen) {
      const r = resultado.resumen;
      this.mensaje =
        `Función cancelada. Se acreditaron $${r.credito_total} a ${r.usuarios} usuario(s) (${r.entradas} entradas).` +
        (r.anonimas > 0
          ? ` ${r.anonimas} entrada(s) eran de compras anónimas y no se pueden acreditar.`
          : '');
      this.proximas = await this.servicio.obtenerProximasFunciones();
    } else {
      this.error = resultado.error || 'No se pudo cancelar la función.';
    }
    this.cdr.detectChanges();
  }
}