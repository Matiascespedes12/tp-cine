import { Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';

export interface DatosPelicula {
  nombre: string;
  sinopsis: string;
  duracionMin: number;
  formato: string;
  idioma: string;
  restriccionEdad: number | null;
  fechaEstreno: string;
  generosIds: string[];
}

@Injectable({
  providedIn: 'root'
})
export class PeliculasAdmin {
  constructor(private supabase: Supabase) {}

  async obtenerGeneros(): Promise<{ id: string; nombre: string }[]> {
    const { data, error } = await this.supabase.client
      .from('generos')
      .select('id, nombre')
      .order('nombre');

    if (error) {
      console.error('Error al obtener géneros:', error);
      return [];
    }
    return data;
  }

  async obtenerPeliculas(): Promise<any[]> {
    const { data, error } = await this.supabase.client
      .from('peliculas')
      .select('id, nombre, duracion_min, formato, idioma, imagen_url, visible')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al obtener películas:', error);
      return [];
    }
    return data;
  }

  // Trae una película completa con los ids de sus géneros, para cargarla en el formulario
  async obtenerPeliculaParaEditar(id: string): Promise<{ pelicula: any; generosIds: string[] } | null> {
    const { data: pelicula, error } = await this.supabase.client
      .from('peliculas')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !pelicula) {
      console.error('Error al obtener la película:', error);
      return null;
    }

    const { data: generos, error: errorGeneros } = await this.supabase.client
      .from('pelicula_genero')
      .select('genero_id')
      .eq('pelicula_id', id);

    if (errorGeneros) {
      console.error('Error al obtener los géneros de la película:', errorGeneros);
      return null;
    }

    return { pelicula, generosIds: (generos || []).map((g: any) => g.genero_id) };
  }

  async cambiarVisibilidad(id: string, visible: boolean): Promise<{ exito: boolean; error?: string }> {
    const { data, error } = await this.supabase.client
      .from('peliculas')
      .update({ visible })
      .eq('id', id)
      .select('id');

    if (error) {
      return { exito: false, error: error.message };
    }
    // Si la política de seguridad no deja actualizar, no hay error pero tampoco filas
    if (!data || data.length === 0) {
      return { exito: false, error: 'No tenés permiso para modificar esta película.' };
    }
    return { exito: true };
  }

  // Sube el póster a Storage y devuelve su URL pública
  private async subirPoster(poster: File): Promise<{ url?: string; error?: string }> {
    const extension = poster.name.split('.').pop() || 'jpg';
    const nombreArchivo = `${crypto.randomUUID()}.${extension}`;

    const { error: errorSubida } = await this.supabase.client.storage
      .from('posters')
      .upload(nombreArchivo, poster);

    if (errorSubida) {
      return { error: 'No se pudo subir el póster: ' + errorSubida.message };
    }

    const { data } = this.supabase.client.storage.from('posters').getPublicUrl(nombreArchivo);
    return { url: data.publicUrl };
  }

  async crearPelicula(datos: DatosPelicula, poster: File | null): Promise<{ exito: boolean; error?: string }> {
    let imagenUrl: string | null = null;

    // 1. Subir el póster a Storage (si el admin eligió uno)
    if (poster) {
      const r = await this.subirPoster(poster);
      if (r.error) {
        return { exito: false, error: r.error };
      }
      imagenUrl = r.url || null;
    }

    // 2. Guardar la película
    const { data: pelicula, error: errorPelicula } = await this.supabase.client
      .from('peliculas')
      .insert({
        nombre: datos.nombre,
        sinopsis: datos.sinopsis,
        imagen_url: imagenUrl,
        duracion_min: datos.duracionMin,
        formato: datos.formato,
        idioma: datos.idioma,
        restriccion_edad: datos.restriccionEdad,
        fecha_estreno: datos.fechaEstreno
      })
      .select('id')
      .single();

    if (errorPelicula || !pelicula) {
      return { exito: false, error: errorPelicula?.message || 'No se pudo crear la película.' };
    }

    // 3. Asociar los géneros (relación N a N)
    if (datos.generosIds.length > 0) {
      const { error: errorGeneros } = await this.supabase.client
        .from('pelicula_genero')
        .insert(datos.generosIds.map(generoId => ({ pelicula_id: pelicula.id, genero_id: generoId })));

      if (errorGeneros) {
        return { exito: false, error: 'La película se creó pero fallaron los géneros: ' + errorGeneros.message };
      }
    }

    return { exito: true };
  }

  // Modifica una película existente. El póster solo se cambia si se elige uno nuevo.
  async actualizarPelicula(id: string, datos: DatosPelicula, poster: File | null): Promise<{ exito: boolean; error?: string }> {
    const cambios: any = {
      nombre: datos.nombre,
      sinopsis: datos.sinopsis,
      duracion_min: datos.duracionMin,
      formato: datos.formato,
      idioma: datos.idioma,
      restriccion_edad: datos.restriccionEdad,
      fecha_estreno: datos.fechaEstreno
    };

    if (poster) {
      const r = await this.subirPoster(poster);
      if (r.error) {
        return { exito: false, error: r.error };
      }
      cambios.imagen_url = r.url;
    }

    const { data, error } = await this.supabase.client
      .from('peliculas')
      .update(cambios)
      .eq('id', id)
      .select('id');

    if (error) {
      return { exito: false, error: error.message };
    }
    // Si la política de seguridad no deja actualizar, no hay error pero tampoco filas
    if (!data || data.length === 0) {
      return { exito: false, error: 'No tenés permiso para modificar esta película.' };
    }

    // Géneros: solo se agregan los nuevos y se quitan los que ya no están
    const { data: actuales, error: errorActuales } = await this.supabase.client
      .from('pelicula_genero')
      .select('genero_id')
      .eq('pelicula_id', id);

    if (errorActuales) {
      return { exito: false, error: 'Se guardaron los datos pero fallaron los géneros: ' + errorActuales.message };
    }

    const idsActuales = (actuales || []).map((g: any) => g.genero_id as string);
    const agregar = datos.generosIds.filter(g => !idsActuales.includes(g));
    const quitar = idsActuales.filter(g => !datos.generosIds.includes(g));

    if (quitar.length > 0) {
      const { data: borrados, error: errorBorrar } = await this.supabase.client
        .from('pelicula_genero')
        .delete()
        .eq('pelicula_id', id)
        .in('genero_id', quitar)
        .select('genero_id');

      if (errorBorrar) {
        return { exito: false, error: 'Se guardaron los datos pero fallaron los géneros: ' + errorBorrar.message };
      }
      if (!borrados || borrados.length !== quitar.length) {
        return { exito: false, error: 'No tenés permiso para quitar géneros de esta película.' };
      }
    }

    if (agregar.length > 0) {
      const { error: errorAgregar } = await this.supabase.client
        .from('pelicula_genero')
        .insert(agregar.map(generoId => ({ pelicula_id: id, genero_id: generoId })));

      if (errorAgregar) {
        return { exito: false, error: 'Se guardaron los datos pero fallaron los géneros: ' + errorAgregar.message };
      }
    }

    return { exito: true };
  }
}



