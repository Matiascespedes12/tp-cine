import { Component, HostListener, inject } from '@angular/core';
import { Modal } from '../../core/modal';

@Component({
  selector: 'app-modal-host',
  template: `
    @if (modal.abierto(); as m) {
      <div class="fondo" (click)="modal.responder(false)">
        <div class="caja" role="dialog" aria-modal="true" aria-labelledby="modal-titulo"
             (click)="$event.stopPropagation()">
          <h2 id="modal-titulo">{{ m.titulo }}</h2>
          <p>{{ m.mensaje }}</p>
          <div class="botones">
            <button type="button" class="cancelar" (click)="modal.responder(false)">
              {{ m.textoCancelar || 'Cancelar' }}
            </button>
            <button type="button" class="confirmar" [class.peligro]="m.peligro"
                    (click)="modal.responder(true)">
              {{ m.textoConfirmar || 'Confirmar' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .fondo {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      background: rgba(0, 0, 0, 0.7);
    }

    .caja {
      width: 100%;
      max-width: 420px;
      padding: 1.5rem;
      background: #1a1a1a;
      border: 1px solid #d4af37;
      border-radius: 12px;
      color: #f2f2f2;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    }

    h2 {
      margin: 0 0 0.75rem;
      font-size: 1.2rem;
      color: #d4af37;
    }

    p {
      margin: 0 0 1.5rem;
      line-height: 1.4;
      color: #ddd;
    }

    .botones {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
    }

    button {
      padding: 0.6rem 1.1rem;
      border-radius: 8px;
      font-size: 0.95rem;
      cursor: pointer;
    }

    .cancelar {
      background: transparent;
      border: 1px solid #555;
      color: #ddd;
    }

    .confirmar {
      background: #d4af37;
      border: 1px solid #d4af37;
      color: #111;
      font-weight: 600;
    }

    .confirmar.peligro {
      background: #c0392b;
      border-color: #c0392b;
      color: #fff;
    }
  `
})
export class ModalHost {
  modal = inject(Modal);

  // Escape cierra el modal como cancelación
  @HostListener('document:keydown.escape')
  alApretarEscape() {
    if (this.modal.abierto()) {
      this.modal.responder(false);
    }
  }
}