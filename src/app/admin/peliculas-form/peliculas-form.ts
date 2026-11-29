import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PeliculasAdmin } from '../peliculas-admin';
import { PropuestasAdmin } from '../propuestas-admin';

@Component({
  selector: 'app-peliculas-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './peliculas-form.html',
  styleUrl: './peliculas-form.scss'
})
export class PeliculasForm implements OnInit {
  generos: { id: string; nombre: string }[] = [];
  peliculas: any[] = [];

  nombre = '';
  sinopsis = '';
  duracionMin: number | null = null;
  formato = '2D';
  idioma = 'doblada';
  restriccionEdad = '';
  fechaEstreno = '';
  generosSeleccionados: string[] = [];
  poster: File | null = null;

  formatos = ['2D', '3D', '4D', '5D'];

  // Si la película viene de una propuesta, la guardamos para aceptarla al crear
  propuestaId: string | null = null;

  // Si no es null, el formulario está editando esa película en lugar de crear una
  editandoId: string | null = null;
  editandoNombre = '';

  error: string | null = null;
  mensaje: string | null = null;
  guardando = false;

  @ViewChild('posterInput') posterInput?: ElementRef<HTMLInputElement>;

  constructor(
    private servicio: PeliculasAdmin,
    private propuestas: PropuestasAdmin,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    // Datos enviados desde la pantalla de propuestas (si los hay)
    const estado = history.state as any;
    if (estado && estado.propuestaId) {
      this.propuestaId = estado.propuestaId;
      this.nombre = estado.titulo || '';
      this.sinopsis = estado.descripcion || '';
    }

    this.generos = await this.servicio.obtenerGeneros();
    this.peliculas = await this.servicio.obtenerPeliculas();
    this.cdr.detectChanges();
  }

  elegirPoster(evento: Event) {
    const input = evento.target as HTMLInputElement;
    this.poster = input.files && input.files.length > 0 ? input.files[0] : null;
  }

  toggleGenero(id: string) {
    if (this.generosSeleccionados.includes(id)) {
      this.generosSeleccionados = this.generosSeleccionados.filter(g => g !== id);
    } else {
      this.generosSeleccionados = [...this.generosSeleccionados, id];
    }
  }

  async alternarVisibilidad(p: any) {
    this.error = null;
    this.mensaje = null;

    const nueva = !p.visible;
    const r = await this.servicio.cambiarVisibilidad(p.id, nueva);

    if (r.exito) {
      p.visible = nueva;
      this.mensaje = nueva
        ? `"${p.nombre}" vuelve a aparecer en la cartelera.`
        : `"${p.nombre}" ya no aparece en la cartelera.`;
    } else {
      this.error = r.error || 'No se pudo cambiar la visibilidad.';
    }
    this.cdr.detectChanges();
  }

  // Carga la película elegida en el formulario para modificarla
  async editar(p: any) {
    this.error = null;
    this.mensaje = null;

    const datos = await this.servicio.obtenerPeliculaParaEditar(p.id);
    if (!datos) {
      this.error = 'No se pudo cargar la película para editarla.';
      this.cdr.detectChanges();
      return;
    }

    const x = datos.pelicula;
    this.editandoId = x.id;
    this.editandoNombre = x.nombre;
    this.propuestaId = null;

    this.nombre = x.nombre || '';
    this.sinopsis = x.sinopsis || '';
    this.duracionMin = x.duracion_min ?? null;
    this.formato = x.formato || '2D';
    this.idioma = x.idioma || 'doblada';
    this.restriccionEdad = x.restriccion_edad ? String(x.restriccion_edad) : '';
    this.fechaEstreno = x.fecha_estreno ? String(x.fecha_estreno).slice(0, 10) : '';
    this.generosSeleccionados = datos.generosIds;
    this.limpiarPoster();

    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicion() {
    this.editandoId = null;
    this.editandoNombre = '';
    this.error = null;
    this.mensaje = null;
    this.limpiarFormulario();
    this.cdr.detectChanges();
  }

  private limpiarPoster() {
    this.poster = null;
    if (this.posterInput) {
      this.posterInput.nativeElement.value = '';
    }
  }

  private limpiarFormulario() {
    this.nombre = '';
    this.sinopsis = '';
    this.duracionMin = null;
    this.restriccionEdad = '';
    this.fechaEstreno = '';
    this.generosSeleccionados = [];
    this.limpiarPoster();
  }

  async guardar() {
    this.error = null;
    this.mensaje = null;

    if (!this.nombre || !this.sinopsis || !this.duracionMin || !this.fechaEstreno) {
      this.error = 'Completá nombre, sinopsis, duración y fecha de estreno.';
      return;
    }

    if (this.generosSeleccionados.length === 0) {
      this.error = 'Elegí al menos un género.';
      return;
    }

    const datos = {
      nombre: this.nombre,
      sinopsis: this.sinopsis,
      duracionMin: this.duracionMin,
      formato: this.formato,
      idioma: this.idioma,
      restriccionEdad: this.restriccionEdad ? Number(this.restriccionEdad) : null,
      fechaEstreno: this.fechaEstreno,
      generosIds: this.generosSeleccionados
    };

    this.guardando = true;

    // Modo edición: se modifica la película existente
    if (this.editandoId) {
      const r = await this.servicio.actualizarPelicula(this.editandoId, datos, this.poster);
      this.guardando = false;

      if (r.exito) {
        this.mensaje = `Película "${this.nombre}" actualizada.`;
        this.editandoId = null;
        this.editandoNombre = '';
        this.limpiarFormulario();
        this.peliculas = await this.servicio.obtenerPeliculas();
      } else {
        this.error = r.error || 'No se pudo actualizar la película.';
      }
      this.cdr.detectChanges();
      return;
    }

    // Modo creación
    const resultado = await this.servicio.crearPelicula(datos, this.poster);
    this.guardando = false;

    if (resultado.exito) {
      this.mensaje = `Película "${this.nombre}" creada.`;

      // Si venía de una propuesta, ahora sí se marca como aceptada (y se avisa al cliente)
      if (this.propuestaId) {
        const r = await this.propuestas.resolver(this.propuestaId, 'aceptada');
        this.mensaje += r.exito
          ? ' La propuesta quedó aceptada y se avisó al cliente.'
          : ' Ojo: no se pudo marcar la propuesta como aceptada.';
        this.propuestaId = null;
      }

      this.limpiarFormulario();
      this.peliculas = await this.servicio.obtenerPeliculas();
    } else {
      this.error = resultado.error || 'No se pudo crear la película.';
    }
    this.cdr.detectChanges();
  }
}