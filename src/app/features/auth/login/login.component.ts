import { Component, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <section class="auth-hero">
    <div class="auth-wrap">
      <div class="auth-card glass">
        <div class="brand mb-3">
          <div class="logo" aria-hidden="true">🗺️</div>
          <div>
            <h1 class="h5 m-0 text-brand">Guia Lagoa Santa</h1>
            <small class="text-muted">Área administrativa</small>
          </div>
        </div>

        <h2 class="h4 mb-2">Entrar</h2>
        <p class="text-muted mb-4">Acesse sua conta para gerenciar os cadastros.</p>

        <form (ngSubmit)="submit()" novalidate class="auth-form" autocomplete="on">
          <!-- Email -->
          <div class="form-field">
            <label for="email">E-mail</label>
            <div class="input-icon">
              <i class="bi bi-envelope"></i>
              <input
                id="email"
                name="email"
                [(ngModel)]="email"
                type="email"
                inputmode="email"
                autocomplete="email"
                required
                [class.is-invalid]="submitted() && !emailValid()"
                placeholder="voce@exemplo.com" />
            </div>
            <div class="invalid-feedback" *ngIf="submitted() && !emailValid()">Informe um e-mail válido.</div>
          </div>

          <!-- Senha -->
          <div class="form-field">
            <label for="password">Senha</label>
            <div class="input-icon">
              <i class="bi bi-lock"></i>
              <input
                id="password"
                name="password"
                [(ngModel)]="password"
                [type]="showPwd() ? 'text' : 'password'"
                autocomplete="current-password"
                required
                minlength="4"
                (keydown)="checkCaps($event)"
                [class.is-invalid]="submitted() && !passwordValid()"
                placeholder="••••••••" />
              <button type="button" class="icon-btn" (click)="togglePwd()" [attr.aria-pressed]="showPwd()">
                <i class="bi" [ngClass]="showPwd() ? 'bi-eye-slash' : 'bi-eye'"></i>
                <span class="visually-hidden">{{ showPwd() ? 'Ocultar' : 'Mostrar' }} senha</span>
              </button>
            </div>
            <div class="form-hints">
              <small class="text-warning" *ngIf="capsOn()">Caps Lock ativado</small>
            </div>
            <div class="invalid-feedback" *ngIf="submitted() && !passwordValid()">Informe sua senha.</div>
          </div>

          <!-- Extras -->
          <div class="d-flex align-items-center justify-content-between mb-3">
            <div class="form-check">
              <input id="remember" class="form-check-input" type="checkbox" [(ngModel)]="remember" name="remember" />
              <label class="form-check-label" for="remember">Lembrar e-mail</label>
            </div>
            <a class="small link-brand" routerLink="/recuperar-senha">Esqueci minha senha</a>
          </div>

          <!-- Erro -->
          <div class="alert alert-danger py-2 px-3" *ngIf="errorMsg()">{{ errorMsg() }}</div>

          <!-- Ações -->
          <div class="d-grid gap-2 mt-3">
            <button class="btn btn-primary btn-lg" [disabled]="loading()">
              <span class="spinner-border spinner-border-sm me-2" *ngIf="loading()" role="status" aria-hidden="true"></span>
              Entrar
            </button>
            <a routerLink="/" class="btn btn-outline-secondary">Voltar ao site</a>
          </div>
        </form>
      </div>

      <!-- rodapé simples -->
      <p class="text-center text-muted small mt-3">Protegido • Conexão segura</p>
    </div>
  </section>
  `,
  styles: [`
    :root{
      --brand:#0A4673;       /* azul da marca */
      --accent:#f6e71c;      /* amarelo */
      --radius:1.2rem;
      --shadow:0 24px 60px rgba(10,70,115,.15);
    }
    .text-brand{ color:var(--brand); }
    .link-brand{ color:var(--brand); text-decoration:none; }
    .link-brand:hover{ text-decoration:underline; }

    .auth-hero{
      min-height:100dvh;
      display:grid; place-items:center;
      background:
        radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.18), transparent 60%),
        radial-gradient(50% 50% at 0% 100%, rgba(10,70,115,.10), transparent 60%),
        linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%);
      padding: 2rem 1rem;
    }
    .auth-wrap{ width:100%; max-width:420px; }
    .auth-card{
      border-radius: var(--radius);
      padding: 1.6rem;
      box-shadow: var(--shadow);
      border: 1px solid #e8edf5;
      background: #fff;
      animation: floatIn .35s ease-out both;
    }
    .glass{ backdrop-filter: blur(6px); }
    @keyframes floatIn{
      from{ transform: translateY(10px); opacity:0; }
      to{ transform: translateY(0); opacity:1; }
    }

    .brand{ display:flex; align-items:center; gap:.75rem; }
    .logo{
      width:40px; height:40px; border-radius:12px; display:grid; place-items:center;
      background: color-mix(in srgb, var(--brand) 8%, #fff);
      border:1px solid #e6ecf4;
      font-size:1.1rem;
    }

    .auth-form .form-field{ margin-bottom: 1rem; }
    .auth-form label{ font-weight:600; font-size:.9rem; margin-bottom:.25rem; }

    .input-icon{ position:relative; display:flex; align-items:center; }
    .input-icon i{ position:absolute; left:.75rem; color:#8090a5; pointer-events:none; }
    .input-icon input{
      width:100%;
      padding:.65rem .9rem .65rem 2.2rem;
      border:1px solid #e3e8f0; border-radius:.9rem; outline:0;
      transition: border-color .12s ease, box-shadow .12s ease;
      background:#fbfcff;
    }
    .input-icon input:focus{
      border-color: color-mix(in srgb, var(--brand) 60%, #fff);
      box-shadow: 0 0 0 .2rem color-mix(in srgb, var(--brand) 10%, transparent);
      background:#fff;
    }
    .icon-btn{
      position:absolute; right:.35rem; top:50%; transform: translateY(-50%);
      border:0; background:transparent; padding:.4rem .6rem; border-radius:.6rem;
      color:#415269;
    }
    .icon-btn:hover{ background:#f1f4fa; }

    .is-invalid{ border-color:#dc3545 !important; }
    .invalid-feedback{ color:#dc3545; font-size:.8rem; margin-top:.25rem; }
    .form-hints small{ font-size:.8rem; }

    .btn-lg{ padding:.7rem 1rem; border-radius:.9rem; font-weight:600; }
    .btn-primary{
      --bs-btn-bg: var(--brand);
      --bs-btn-border-color: var(--brand);
      --bs-btn-hover-bg: color-mix(in srgb, var(--brand) 85%, black);
      --bs-btn-hover-border-color: var(--brand);
    }
  `]
})
export class LoginComponent {
  email = '';
  password = '';
  remember = true;

  loading = signal(false);
  errorMsg = signal<string | null>(null);
  showPwd = signal(false);
  capsOn = signal(false);
  submitted = signal(false);

  constructor(private auth: AuthService, private router: Router) {
    // pré-carrega e-mail lembrado
    const remembered = localStorage.getItem('gls_login_email');
    if (remembered) this.email = remembered;
  }

  togglePwd(){ this.showPwd.set(!this.showPwd()); }

  checkCaps(e: KeyboardEvent){
    this.capsOn.set(e.getModifierState && e.getModifierState('CapsLock'));
  }

  emailValid(){
    // validação leve de e-mail
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
  }
  passwordValid(){ return (this.password?.length ?? 0) > 0; }

  async submit() {
    this.submitted.set(true);
    this.errorMsg.set(null);

    if (!this.emailValid() || !this.passwordValid()) {
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.signIn(this.email.trim(), this.password);
      if (this.remember) localStorage.setItem('gls_login_email', this.email.trim());
      else localStorage.removeItem('gls_login_email');

      this.router.navigateByUrl('/admin/pendentes');
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'Falha ao entrar.');
    } finally {
      this.loading.set(false);
    }
  }
}
