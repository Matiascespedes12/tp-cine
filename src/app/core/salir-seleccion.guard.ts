import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Modal } from './modal';

export interface TieneCambiosPendientes {
  hayCambiosPendientes(): boolean;
}

export const salirSeleccionGuard: CanDeactivateFn<TieneCambiosPendientes> = (componente) => {
  if (componente.hayCambiosPendientes()) {
    // El guard devuelve una promesa: el router espera a que el usuario responda en el modal
    return inject(Modal).confirmar({
      titulo: 'Salir de la selección',
      mensaje: 'Tenés butacas seleccionadas que se van a perder. ¿Querés salir igual?',
      textoConfirmar: 'Salir igual',
      textoCancelar: 'Quedarme',
      peligro: true
    });
  }
  return true;
};