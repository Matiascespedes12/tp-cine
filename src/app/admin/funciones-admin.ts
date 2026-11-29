import { Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';

export interface ResumenCancelacion {
  usuarios: number;
  entradas: number;
  anonimas: number;
  credito_total: number;
}

export interface ResultadoRepeticion {
  creadas: { fecha: string; sala: string }[];
  fallidas: { fecha: string; motivo: string }[];
}

@Injectable({
  providedIn: 'root'
})
export class FuncionesAdmin {
  constructor(private supabase: Supabase) {}

  async obtenerPeliculas(): Promise<{ id: string; nombre: string; duracion_min: number }[]> {
    const { data, error } = await this.supabase.client
      .from('peliculas')
      .select('id, nombre, duracion_min')
      .order('nombre');

    if (error) {
      console.error('Error al obtener películas:', error);
      return [];
    }
    return data;
  }

  async obtenerProximasFunciones(): Promise<any[]> {
    const { data, error } = await this.supabase.client
      .from('funciones')
      .select('id, fecha_hora_inicio, fecha_hora_fin, cancelada, peliculas(nombre), salas(nombre)')
      .gte('fecha_hora_inicio', new Date().toISOString())
      .order('fecha_hora_inicio');

    if (error) {
      console.error('Error al obtener funciones:', error);
      return [];
    }
    return data;
  }

  async crearFuncion(
    peliculaId: string,
    fecha: string,
    hora: string
  ): Promise<{ exito: boolean; sala?: string; error?: string }> {
    // Argentina no tiene horario de verano: siempre es UTC-3
    const inicio = `${fecha}T${hora}:00-03:00`;

    const { data: funcionId, error } = await this.supabase.client
      .rpc('crear_funcion', { p_pelicula_id: peliculaId, p_inicio: inicio });

    if (error) {
      return { exito: false, error: error.message };
    }

    const { data } = await this.supabase.client
      .from('funciones')
      .select('salas(nombre)')
      .eq('id', funcionId)
      .single();

    return { exito: true, sala: (data as any)?.salas?.nombre };
  }

  // Fechas (AAAA-MM-DD) entre dos días, ambos incluidos, que caen en alguno de los
  // días de la semana elegidos (0 = domingo, 1 = lunes ... 6 = sábado)
  fechasDelRango(desde: string, hasta: string, dias: number[]): string[] {
    const resultado: string[] = [];
    const fin = new Date(`${hasta}T12:00:00Z`).getTime();

    for (let t = new Date(`${desde}T12:00:00Z`).getTime(); t <= fin; t += 24 * 60 * 60 * 1000) {
      const dia = new Date(t);
      if (dias.includes(dia.getUTCDay())) {
        resultado.push(dia.toISOString().slice(0, 10));
      }
    }
    return resultado;
  }

  // Crea una función por cada fecha, de a una por vez. La sala la asigna la base en cada caso:
  // si en algún día no hay sala libre, ese día queda en "fallidas" y se sigue con los demás.
  async crearFuncionesRepetidas(
    peliculaId: string,
    hora: string,
    fechas: string[]
  ): Promise<ResultadoRepeticion> {
    const resultado: ResultadoRepeticion = { creadas: [], fallidas: [] };

    for (const fecha of fechas) {
      const r = await this.crearFuncion(peliculaId, fecha, hora);
      if (r.exito) {
        resultado.creadas.push({ fecha, sala: r.sala || '' });
      } else {
        resultado.fallidas.push({ fecha, motivo: r.error || 'Error desconocido' });
      }
    }
    return resultado;
  }

  async cancelarFuncion(
    funcionId: string
  ): Promise<{ exito: boolean; resumen?: ResumenCancelacion; error?: string }> {
    const { data, error } = await this.supabase.client
      .rpc('cancelar_funcion', { p_funcion_id: funcionId });

    if (error) {
      return { exito: false, error: error.message };
    }
    return { exito: true, resumen: data as ResumenCancelacion };
  }
}