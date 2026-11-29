import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { HistorialPeliculas, PeliculaVista } from '../historial-peliculas';

@Component({
  selector: 'app-mis-peliculas',
  imports: [CommonModule, RouterLink],
  templateUrl: './mis-peliculas.html',
  styleUrl: './mis-peliculas.scss'
})
export class MisPeliculas implements OnInit {
  cargando = true;
  sinSesion = false;
  peliculas: PeliculaVista[] = [];

  constructor(
    private auth: Auth,
    private historial: HistorialPeliculas,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    const usuario = await this.auth.obtenerUsuarioActual();

    if (!usuario) {
      this.sinSesion = true;
    } else {
      this.peliculas = await this.historial.obtener(usuario.id);
    }

    this.cargando = false;
    this.cdr.detectChanges();
  }

  estrellas(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
  }
}



