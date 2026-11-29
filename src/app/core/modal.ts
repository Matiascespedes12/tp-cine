import { Injectable, signal } from '@angular/core';

export interface OpcionesConfirmacion {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  // Marca la acción como destructiva (el botón de confirmar se pinta en rojo)
  peligro?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class Modal {
  // Lo que se está mostrando ahora (null = no hay ningún modal abierto)
  abierto = signal<OpcionesConfirmacion | null>(null);

  private resolver: ((respuesta: boolean) => void) | null = null;

  // Muestra el modal y devuelve true si el usuario confirma, false si cancela
  confirmar(opciones: OpcionesConfirmacion): Promise<boolean> {
    // Si ya había uno abierto, se lo da por cancelado
    this.resolver?.(false);
    this.abierto.set(opciones);

    return new Promise<boolean>(resolver => {
      this.resolver = resolver;
    });
  }

  responder(respuesta: boolean) {
    this.abierto.set(null);
    const resolver = this.resolver;
    this.resolver = null;
    resolver?.(respuesta);
  }
}


