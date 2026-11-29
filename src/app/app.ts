import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './shared/navbar/navbar';
import { ModalHost } from './shared/modal-host/modal-host';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, ModalHost],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected title = 'tp-cine';
}