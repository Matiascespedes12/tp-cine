import { Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';

export interface PeliculaVista {
  pelicula_id: string;
  nombre: string;
  imagen_url: string | null;
  fecha_vista: string;
  calificacion: number | null;
  comentario: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class HistorialPeliculas {
  constructor(private supabase: Supabase) {}

  // Películas que el usuario ya vio: entrada no cancelada de una función que ya pasó
  // (o entrada ya validada), una por película, con su propia calificación
  async obtener(usuarioId: string): Promise<PeliculaVista[]> {
    const { data, error } = await this.supabase.client
      .from('entradas')
      .select('estado, funciones(fecha_hora_inicio, cancelada, pelicula_id, peliculas(nombre, imagen_url))')
      .eq('usuario_id', usuarioId)
      .neq('estado', 'cancelada');

    if (error) {
      console.error('Error al obtener el historial:', error);
      return [];
    }

    const ahora = Date.now();
    const vistas = new Map<string, PeliculaVista>();

    for (const e of data as any[]) {
      const f = e.funciones;
      if (!f || f.cancelada) continue;

      const inicio = new Date(f.fecha_hora_inicio).getTime();
      if (e.estado !== 'validada' && inicio > ahora) continue;

      const previa = vistas.get(f.pelicula_id);
      if (!previa || inicio > new Date(previa.fecha_vista).getTime()) {
        vistas.set(f.pelicula_id, {
          pelicula_id: f.pelicula_id,
          nombre: f.peliculas?.nombre || 'Película',
          imagen_url: f.peliculas?.imagen_url || null,
          fecha_vista: f.fecha_hora_inicio,
          calificacion: null,
          comentario: null
        });
      }
    }

    // La calificación propia de cada película
    const { data: resenas, error: errorResenas } = await this.supabase.client
      .from('resenas')
      .select('pelicula_id, calificacion, comentario')
      .eq('usuario_id', usuarioId);

    if (errorResenas) {
      console.error('Error al obtener tus reseñas:', errorResenas);
    } else {
      for (const r of resenas || []) {
        const v = vistas.get(r.pelicula_id);
        if (v) {
          v.calificacion = r.calificacion;
          v.comentario = r.comentario;
        }
      }
    }

    return [...vistas.values()].sort(
      (a, b) => new Date(b.fecha_vista).getTime() - new Date(a.fecha_vista).getTime()
    );
  }
}




