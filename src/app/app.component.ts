import { Component, OnInit } from '@angular/core';
import { Router, RouterModule, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true, // ✅ necessário pois usamos "imports" aqui
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'], // ✅ plural
  imports: [CommonModule, RouterModule, RouterOutlet],
})
export class AppComponent implements OnInit {
  today = new Date();

  constructor(public auth: AuthService, private router: Router) {}

  ngOnInit() {
    // Não bloquear a thread aqui; deixa o init seguir em paralelo
    // (evita deadlocks do LockManager e telas paradas após login)
    void this.auth.init();
  }

  async logout() {
    await this.auth.signOut();

    // fecha o menu mobile se estiver aberto
    const el = document.querySelector('#mainNav.show') as HTMLElement | null;
    const bs = (window as any).bootstrap;
    if (el && bs?.Collapse) {
      bs.Collapse.getOrCreateInstance(el)?.hide?.();
    }

    this.router.navigateByUrl('/');
  }
}
