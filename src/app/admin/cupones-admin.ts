import { Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';

export interface CuponAdmin {
  id: string;
  codigo: string;
  porcentaje: number;
  tipo: string;
  edad_minima: number | null;
  activo: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class CuponesAdmin {
  constructor(private supabase: Supabase) {}

  async obtener(): Promise<CuponAdmin[]> {
    const { data, error } = await this.supabase.client
      .from('cupones')
      .select('id, codigo, porcentaje, tipo, edad_minima, activo')
      .order('codigo');

    if (error) {
      console.error('Error al obtener los cupones:', error);
      return [];
    }
    return data as CuponAdmin[];
  }

  async actualizar(id: string, porcentaje: number, activo: boolean): Promise<{ exito: boolean; error?: string }> {
    const { data, error } = await this.supabase.client
      .from('cupones')
      .update({ porcentaje, activo })
      .eq('id', id)
      .select('id');

    if (error) {
      return { exito: false, error: error.message };
    }
    // Si la política de seguridad no deja actualizar, no hay error pero tampoco filas
    if (!data || data.length === 0) {
      return { exito: false, error: 'No tenés permiso para modificar este cupón.' };
    }
    return { exito: true };
  }

  // Crea un cupón segmentado por edad (se aplica a quien tenga esa edad o más)
  async crearPorEdad(codigo: string, porcentaje: number, edadMinima: number): Promise<{ exito: boolean; error?: string }> {
    const { data, error } = await this.supabase.client
      .from('cupones')
      .insert({
        codigo,
        porcentaje,
        tipo: 'segmentado',
        edad_minima: edadMinima,
        activo: true
      })
      .select('id');

    if (error) {
      return { exito: false, error: error.message };
    }
    if (!data || data.length === 0) {
      return { exito: false, error: 'No tenés permiso para crear cupones.' };
    }
    return { exito: true };
  }
}