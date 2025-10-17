import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BillingService, Subscription } from '../../../../core/billing.service';

@Component({
  standalone: true,
  selector: 'app-admin-subscriptions',
  imports: [CommonModule, FormsModule],
  template: `
  <section class="admin-hero mb-3">
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
      <div>
        <h1 class="h5 m-0">Assinaturas</h1>
        <small class="text-muted">Vincule negócios, defina valor e gere a fatura do mês (PIX).</small>
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-secondary btn-sm" (click)="reload()" [disabled]="loading()">Recarregar</button>
      </div>
    </div>
  </section>

  <div class="glass p-2 mb-2 d-flex flex-wrap align-items-center gap-2">
    <div class="input-group search-pill">
      <span class="input-group-text"><i class="bi bi-search"></i></span>
      <input
  class="form-control"
  placeholder="Buscar por place_id…"
  [(ngModel)]="q"
/>
    </div>
    <select class="form-select form-select-sm" style="max-width:180px" [(ngModel)]="activeFilter">
      <option [ngValue]="null">Todas</option>
      <option [ngValue]="true">Ativas</option>
      <option [ngValue]="false">Inativas</option>
    </select>
  </div>

  <div *ngIf="errorMsg()" class="alert alert-danger py-2 px-3">{{ errorMsg() }}</div>

  <div class="table-responsive glass">
    <table class="table align-middle m-0">
      <thead>
        <tr>
          <th>Place</th>
          <th>Plano</th>
          <th>Valor</th>
          <th>PIX</th>
          <th>Ativa</th>
          <th class="text-end">Ações</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let s of filtered(); trackBy: trackById">
          <td><code>{{ s.place_id }}</code></td>
          <td>{{ s.plan_name }}</td>
          <td>R$ {{ (s.amount_cents/100) | number:'1.2-2' }}</td>
          <td class="small">{{ s.pix_key }}</td>
          <td>
            <span class="badge" [ngClass]="s.active ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'">
              {{ s.active ? 'Sim' : 'Não' }}
            </span>
          </td>
          <td class="text-end">
            <div class="btn-group btn-group-sm">
              <button class="btn btn-primary" (click)="openGen(s)">Gerar fatura do mês</button>
            </div>
          </td>
        </tr>
        <tr *ngIf="!loading() && filtered().length===0">
          <td colspan="6" class="text-center text-muted py-3">Nenhuma assinatura encontrada.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- modal gerar fatura -->
  <div class="glass p-3 mt-3" *ngIf="genOpen()">
    <h3 class="h6 mb-2">Gerar fatura</h3>
    <div class="row g-2">
      <div class="col-12 col-md-3">
        <label class="form-label">Vencimento</label>
        <input class="form-control" type="date" [(ngModel)]="gen.due"/>
      </div>
      <div class="col-12 col-md-3">
        <label class="form-label">Valor (R$)</label>
        <input class="form-control" type="number" min="0" step="0.01" [(ngModel)]="gen.amount"/>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label">Notas</label>
        <input class="form-control" [(ngModel)]="gen.notes" placeholder="Ex.: Mensalidade 11/2025"/>
      </div>
    </div>
    <div class="d-flex gap-2 mt-2">
      <button class="btn btn-primary btn-sm" (click)="generate()">Criar</button>
      <button class="btn btn-outline-secondary btn-sm" (click)="genOpen.set(false)">Cancelar</button>
    </div>
    <div class="text-danger small mt-1" *ngIf="genErr()">{{ genErr() }}</div>
  </div>
  `,
  styles: [`
    :root{ --brand:#0A4673; --radius:1rem; }
    .admin-hero{ border:1px solid #eef0f3; border-radius: calc(var(--radius) + .25rem);
      background: radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.20), transparent 60%),
                  linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%); padding:.9rem 1rem; }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
    .search-pill{ max-width:420px; border-radius:999px; overflow:hidden; box-shadow: 0 6px 16px rgba(0,0,0,.06); }
  `]
})
export class AdminSubscriptionsComponent {
  constructor(private billing: BillingService) { }
  items = signal<Subscription[]>([]);
  loading = signal(false);
  errorMsg = signal<string | null>(null);

  q = '';
  activeFilter: boolean | null = null;

  genOpen = signal(false);
  genSub: Subscription | null = null;
  gen = { due: '', amount: 0, notes: '' };
  genErr = signal<string | null>(null);

  async ngOnInit() { await this.reload(); }

  async reload() {
    this.loading.set(true); this.errorMsg.set(null);
    try {
      const data = await this.billing.listSubscriptions();
      this.items.set(data || []);
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'Falha ao carregar assinaturas.');
    } finally { this.loading.set(false); }
  }

  filtered() {
    const term = this.q.trim().toLowerCase();
    return this.items().filter(s => {
      if (this.activeFilter !== null && s.active !== this.activeFilter) return false;
      if (!term) return true;
      return String(s.place_id).toLowerCase().includes(term) || (s.plan_name || '').toLowerCase().includes(term);
    });
  }

  trackById = (_: number, s: Subscription) => s.id;

  openGen(s: Subscription) {
    this.genSub = s;
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = '10'; // escolha seu dia padrão
    this.gen = {
      due: `${yyyy}-${mm}-${dd}`,
      amount: s.amount_cents / 100,
      notes: `Mensalidade ${mm}/${yyyy}`
    };
    this.genErr.set(null);
    this.genOpen.set(true);
  }

  async generate() {
    this.genErr.set(null);
    if (!this.genSub) return;
    if (!this.gen.due || !this.gen.amount || this.gen.amount <= 0) {
      this.genErr.set('Informe vencimento e valor (> 0).');
      return;
    }
    this.loading.set(true);
    try {
      await this.billing.createMonthlyInvoice(
        this.genSub.id,
        this.gen.due,
        Math.round(this.gen.amount * 100),
        this.gen.notes || undefined
      );
      this.genOpen.set(false);
      alert('Fatura criada (ou já existente para o mês).');
    } catch (e: any) {
      this.genErr.set(e?.message || 'Falha ao criar fatura.');
    } finally { this.loading.set(false); }
  }
}
