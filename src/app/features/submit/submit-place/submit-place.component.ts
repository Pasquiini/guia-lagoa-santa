import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { PlacesService } from '../../../core/places.service';

type Category = { slug: string; name: string; icon: string };

@Component({
  selector: 'app-submit-place',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <section class="hero">
    <div class="hero-content">
      <h1 class="h4 m-0">Indique seu negócio</h1>
      <p class="text-muted m-0">Preencha os dados e envie para análise. É rápido e gratuito.</p>
    </div>
  </section>

  <!-- sucesso -->
  <div *ngIf="successId(); else formTpl" class="card glass p-4 mt-3">
    <div class="d-flex align-items-start gap-3">
      <div class="success-ico" aria-hidden="true">✔</div>
      <div>
        <h2 class="h5 mb-1">Obrigado! Recebemos sua indicação.</h2>
        <p class="text-muted mb-2">Assim que for aprovada, ela aparecerá no guia.</p>
        <div class="proto">
          <span class="badge bg-light text-dark">Protocolo</span>
          <code class="ms-2">{{ successId() }}</code>
          <button class="btn btn-link btn-sm" (click)="copy(successId()!)">Copiar</button>
        </div>
        <div class="d-flex flex-wrap gap-2 mt-3">
          <a routerLink="/" class="btn btn-primary">Voltar ao início</a>
          <button class="btn btn-outline-secondary" (click)="newSubmission()">Enviar outro</button>
        </div>
      </div>
    </div>
  </div>

  <!-- formulário -->
  <ng-template #formTpl>
    <div class="card glass p-3 p-md-4 mt-3">
      <form #form="ngForm" (ngSubmit)="submit(form)" novalidate autocomplete="on">

        <!-- Nome -->
        <div class="form-field">
          <label class="form-label">Nome do negócio <span class="req">*</span></label>
          <div class="input-icon">
            <i class="bi bi-shop"></i>
            <input class="form-control"
                   name="name" [(ngModel)]="model.name"
                   required maxlength="120"
                   [class.is-invalid]="submitted() && !model.name" placeholder="Ex.: Pousada Lago Azul">
          </div>
          <div class="field-info">
            <small class="text-muted">{{ (model.name?.length || 0) }}/120</small>
          </div>
        </div>

        <!-- Categoria (chips) -->
        <div class="form-field">
          <label class="form-label">Categoria <span class="req">*</span></label>
          <div class="chip-row" role="group" aria-label="Selecionar categoria">
            <button type="button"
                    *ngFor="let c of categories()"
                    class="chip" [class.active]="model.category_slug === c.slug"
                    (click)="model.category_slug = c.slug">
              <i class="bi" [ngClass]="c.icon" aria-hidden="true"></i> {{ c.name }}
            </button>
          </div>
          <!-- fallback sem chips (accessibility/teclado) -->
          <select class="form-select mt-2" name="category_slug"
                  [(ngModel)]="model.category_slug" required aria-label="Categoria (alternativa)">
            <option [ngValue]="''" disabled>Selecione</option>
            <option *ngFor="let c of categories()" [ngValue]="c.slug">{{ c.name }}</option>
          </select>
          <div class="invalid-hint" *ngIf="submitted() && !model.category_slug">Selecione uma categoria.</div>
        </div>

        <!-- Descrição -->
        <div class="form-field">
          <label class="form-label">Descrição</label>
          <textarea class="form-control"
                    name="description" [(ngModel)]="model.description"
                    rows="3" maxlength="400"
                    placeholder="Conte um pouco sobre o seu negócio, diferenciais, horários..."></textarea>
          <div class="field-info">
            <small class="text-muted">{{ (model.description?.length || 0) }}/400</small>
          </div>
        </div>

        <!-- Endereço -->
        <div class="form-field">
          <label class="form-label">Endereço</label>
          <div class="input-icon">
            <i class="bi bi-geo-alt"></i>
            <input class="form-control" name="address" [(ngModel)]="model.address" placeholder="Rua, número, bairro">
          </div>
        </div>

        <!-- Contatos -->
        <div class="row g-3">
          <div class="col-12 col-md-4">
            <label class="form-label">Telefone</label>
            <div class="input-icon">
              <i class="bi bi-telephone"></i>
              <input class="form-control" name="phone"
                     [(ngModel)]="model.phone"
                     (ngModelChange)="model.phone = maskPhone($event)"
                     placeholder="(17) 3333-0000">
            </div>
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">WhatsApp</label>
            <div class="input-icon">
              <i class="bi bi-whatsapp"></i>
              <input class="form-control" name="whatsapp"
                     [(ngModel)]="model.whatsapp"
                     (ngModelChange)="model.whatsapp = maskPhone($event)"
                     placeholder="(17) 9 9999-0000">
            </div>
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Site</label>
            <div class="input-icon">
              <i class="bi bi-globe2"></i>
              <input class="form-control" name="website" [(ngModel)]="model.website"
                     (blur)="model.website = normalizeWebsite(model.website)"
                     placeholder="https://exemplo.com.br">
            </div>
          </div>
        </div>

        <!-- Instagram -->
        <div class="form-field">
          <label class="form-label">Instagram (usuário ou &#64;usuário)</label>

          <div class="input-icon">
            <i class="bi bi-instagram"></i>
            <input class="form-control" name="instagram" [(ngModel)]="model.instagram"
                   (blur)="model.instagram = normalizeInstagram(model.instagram)"
                   placeholder="@meunegocio">
          </div>
          <div class="text-muted small mt-1" *ngIf="igPreview()">
            Prévia: instagram.com/{{ igPreview() }}
          </div>
        </div>

        <!-- Aceite LGPD -->
        <div class="form-check my-2">
          <input id="consent" class="form-check-input" type="checkbox" [(ngModel)]="consent" name="consent" required>
          <label class="form-check-label" for="consent">
            Concordo com o uso dos meus dados para exibição no guia.
          </label>
        </div>
        <div class="invalid-hint" *ngIf="submitted() && !consent">É necessário aceitar para enviar.</div>

        <!-- Erro geral -->
        <div *ngIf="errorMsg()" class="alert alert-danger py-2 px-3">{{ errorMsg() }}</div>

        <!-- Ações -->
        <div class="d-grid d-md-flex gap-2 mt-2">
          <button class="btn btn-primary" [disabled]="loading()">
            <span class="spinner-border spinner-border-sm me-2" *ngIf="loading()" role="status" aria-hidden="true"></span>
            Enviar indicação
          </button>
          <a routerLink="/" class="btn btn-outline-secondary">Cancelar</a>
        </div>

        <!-- Aviso pequeno -->
        <p class="text-muted small mt-2">
          Envio sujeito à análise. Entraremos em contato se precisarmos de mais informações.
        </p>
      </form>
    </div>
  </ng-template>
  `,
  styles: [`
    :root{ --brand:#0A4673; --accent:#f6e71c; --radius:1rem; }
    .hero{
      border-radius: calc(var(--radius) + .25rem);
      background:
        radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.20), transparent 60%),
        linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%);
      padding: 1rem 1.25rem; border:1px solid #eef0f3;
    }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
    .req{ color:#d33; }
    .form-field{ margin-bottom: .9rem; }
    .input-icon{ position:relative; display:flex; align-items:center; }
    .input-icon i{ position:absolute; left:.7rem; color:#7f8aa3; }
    .input-icon input, .input-icon textarea, textarea.form-control{
      width:100%; padding:.6rem .8rem .6rem 2.2rem; border-radius:.8rem; border:1px solid #e3e8f0; background:#fbfcff;
      transition: border-color .12s ease, box-shadow .12s ease;
    }
    .input-icon input:focus, .input-icon textarea:focus, textarea.form-control:focus{
      border-color: color-mix(in srgb, var(--brand) 60%, #fff);
      box-shadow: 0 0 0 .2rem color-mix(in srgb, var(--brand) 10%, transparent);
      background:#fff;
    }
    .field-info{ display:flex; justify-content:flex-end; margin-top:.25rem; }
    .chip-row{ display:flex; gap:.5rem; overflow:auto; padding-bottom:.25rem; }
    .chip{
      border:1px solid #e6e9ee; background:#fff; color:#3d4a5c; border-radius:999px; padding:.35rem .8rem; font-size:.9rem;
      white-space:nowrap; transition:all .12s ease;
    }
    .chip:hover{ transform:translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,.06); }
    .chip.active{ border-color:var(--brand); color:var(--brand); background: color-mix(in srgb, var(--brand) 10%, #fff); }
    .invalid-hint{ color:#dc3545; font-size:.85rem; margin-top:.25rem; }
    .success-ico{
      width:40px; height:40px; border-radius:12px; display:grid; place-items:center; background:#eaf7ef; color:#1e7e34; font-weight:700;
    }
    .proto code{ background:#f5f7fb; padding:.1rem .35rem; border-radius:.35rem; }
  `]
})
export class SubmitPlaceComponent {
  model: any = {
    name: '',
    category_slug: '',
    description: '',
    address: '',
    phone: '',
    whatsapp: '',
    website: '',
    instagram: ''
  };

  categories = signal<Category[]>([
    { slug: 'gastronomia', name: 'Gastronomia', icon: 'bi-egg-fried' },
    { slug: 'hospedagem', name: 'Hospedagem', icon: 'bi-house-heart' },
    { slug: 'servicos',   name: 'Serviços',    icon: 'bi-briefcase' },
    { slug: 'natureza',   name: 'Natureza',    icon: 'bi-tree' },
    { slug: 'passeios',   name: 'Passeios',    icon: 'bi-geo-alt' },
  ]);

  loading = signal(false);
  errorMsg = signal<string | null>(null);
  successId = signal<string | null>(null);
  submitted = signal(false);
  consent = false;

  igPreview = computed(() => {
    const ig = (this.model.instagram || '').trim();
    if (!ig) return '';
    return this.normalizeInstagram(ig);
  });

  constructor(private places: PlacesService, private router: Router) {}

  copy(text: string){
    navigator.clipboard.writeText(text).catch(()=>{});
  }

  newSubmission(){
    this.successId.set(null);
    this.model = { name:'', category_slug:'', description:'', address:'', phone:'', whatsapp:'', website:'', instagram:'' };
    this.consent = false;
    this.submitted.set(false);
    this.errorMsg.set(null);
  }

  // --- normalizadores & máscaras leves (sem libs) ---
  maskPhone(v: string): string {
    const digits = (v || '').replace(/\D+/g, '');
    // formatos BR comuns: (XX) XXXX-XXXX ou (XX) 9 XXXX-XXXX
    if (digits.length <= 10) {
      return digits.replace(/^(\d{0,2})(\d{0,4})(\d{0,4}).*/, (_m, a, b, c) =>
        [a && `(${a})`, b && ` ${b}`, c && `-${c}`].filter(Boolean).join('')
      ).trim();
    }
    return digits.replace(/^(\d{0,2})(\d{0,1})(\d{0,4})(\d{0,4}).*/, (_m, a, b, c, d) =>
      [a && `(${a})`, b && ` ${b}`, c && `${c ? ' ' + c : ''}`, d && `-${d}`].filter(Boolean).join('')
    ).trim();
  }

  normalizeWebsite(v: string): string {
    if (!v) return '';
    let s = v.trim();
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    // remove espaços e força minúsculas no host
    try {
      const u = new URL(s);
      u.hostname = u.hostname.toLowerCase();
      return u.toString();
    } catch { return s; }
  }

  normalizeInstagram(v: string): string {
    if (!v) return '';
    return v.trim().replace(/^@+/, '').replace(/https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/,'');
  }

  normalizePhoneE164(v: string): string | null {
    const digits = (v || '').replace(/\D+/g, '');
    if (!digits) return null;
    // assume BR se vier com 10/11 dígitos sem DDI
    if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
    if (digits.length >= 12 && digits.startsWith('55')) return `+${digits}`;
    if (digits.startsWith('0') && digits.length > 2) return `+55${digits.slice(1)}`;
    return `+${digits}`; // fallback
  }

  // --- envio ---
  async submit(form: NgForm) {
    this.submitted.set(true);
    this.errorMsg.set(null);

    if (!this.model.name || !this.model.category_slug || !this.consent) {
      this.errorMsg.set('Confira os campos obrigatórios e o consentimento.');
      return;
    }

    // prepara payload com normalizações
    const payload = {
      ...this.model,
      website: this.normalizeWebsite(this.model.website),
      instagram: this.normalizeInstagram(this.model.instagram),
      phone: this.model.phone,
      whatsapp: this.model.whatsapp,
      phone_e164: this.normalizePhoneE164(this.model.phone || ''),
      whatsapp_e164: this.normalizePhoneE164(this.model.whatsapp || ''),
      status: 'pending' as const
    };

    this.loading.set(true);
    try {
      const id = await this.places.submitPlace(payload);
      this.successId.set(id);
      form.resetForm();
      this.consent = false;
    } catch (e: any) {
      console.error(e);
      this.errorMsg.set(e?.message || 'Erro ao enviar. Tente novamente.');
    } finally {
      this.loading.set(false);
    }
  }
}
