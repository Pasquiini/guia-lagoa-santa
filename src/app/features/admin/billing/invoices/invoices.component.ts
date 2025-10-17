import { CommonModule } from '@angular/common';
import { Component, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BillingService } from '../../../../core/billing.service';
import { Invoice } from '../../../../shared/models';

@Component({
  standalone: true,
  selector: 'app-admin-invoices',
  imports: [CommonModule, FormsModule],
  template: `
  <section class="admin-hero mb-3">
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
      <div>
        <h1 class="h5 m-0">Faturas (PIX)</h1>
        <small class="text-muted">Gerencie mensalidades — marcar pago, anexar comprovante e filtrar por status.</small>
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-primary btn-sm" (click)="openCreate()">Nova fatura</button>
        <button class="btn btn-outline-secondary btn-sm" (click)="reload()" [disabled]="loading()">Recarregar</button>
      </div>
    </div>
  </section>

  <!-- filtros -->
  <div class="glass p-2 mb-2 d-flex flex-wrap align-items-center gap-2">
    <div class="input-group search-pill">
      <span class="input-group-text"><i class="bi bi-search"></i></span>
      <input class="form-control" placeholder="Buscar por nome…" [(ngModel)]="q" (ngModelChange)="apply()" />
    </div>
    <select class="form-select form-select-sm" style="max-width:180px" [(ngModel)]="status" (change)="apply()">
      <option value="">Todas</option>
      <option value="pending">Pendentes</option>
      <option value="paid">Pagas</option>
      <option value="overdue">Atrasadas</option>
    </select>
  </div>

  <div *ngIf="errorMsg()" class="alert alert-danger py-2 px-3">{{ errorMsg() }}</div>

  <!-- tabela -->
  <div class="table-responsive glass">
    <table class="table align-middle m-0">
      <thead>
        <tr>
          <th>Negócio</th>
          <th class="text-nowrap">Vencimento</th>
          <th>Valor</th>
          <th>Status</th>
          <th>Protocolo</th>
          <th class="text-end">Ações</th>
        </tr>
      </thead>
      <tbody>
        <!-- skeleton -->
        <tr *ngIf="loading() && items().length===0">
          <td colspan="6">
            <div class="skel skel-line mb-2"></div>
            <div class="skel skel-line" style="width:70%"></div>
          </td>
        </tr>

        <tr *ngFor="let inv of paged(); trackBy: trackById">
          <td>
            <div class="fw-semibold">{{ inv.place_name || '—' }}</div>
            <div class="text-muted small">{{ inv.notes || 'Mensalidade' }}</div>
          </td>
          <td class="text-nowrap">{{ inv.due_date | date:'dd/MM/yyyy' }}</td>
          <td>R$ {{ (inv.amount_cents/100) | number:'1.2-2' }}</td>
          <td>
            <span class="badge rounded-pill" [ngClass]="badge(inv.status)">{{ label(inv.status) }}</span>
          </td>
          <td><code class="small">{{ inv.id.slice(0,8) }}</code></td>
          <td class="text-end">
            <div class="btn-group btn-group-sm">
              <button class="btn btn-success" (click)="markPaid(inv)" [disabled]="loading() || inv.status==='paid'">Marcar pago</button>
              <button class="btn btn-outline-warning" (click)="markOverdue(inv)" [disabled]="loading() || inv.status==='overdue'">Atrasar</button>
              <label class="btn btn-outline-secondary">
                Comprovante
                <input type="file" hidden (change)="uploadProof($event, inv)">
              </label>
            </div>
          </td>
        </tr>

        <tr *ngIf="!loading() && paged().length===0">
          <td colspan="6" class="text-center text-muted py-3">Nenhuma fatura encontrada.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- paginação simples -->
  <div class="d-flex justify-content-center mt-3" *ngIf="totalPages()>1">
    <ul class="pagination m-0">
      <li class="page-item" [class.disabled]="page()===1"><button class="page-link" (click)="go(page()-1)">«</button></li>
      <li class="page-item" *ngFor="let i of pagesArr()" [class.active]="i===page()"><button class="page-link" (click)="go(i)">{{ i }}</button></li>
      <li class="page-item" [class.disabled]="page()===totalPages()"><button class="page-link" (click)="go(page()+1)">»</button></li>
    </ul>
  </div>

  <!-- modalzinho simples (nova fatura) -->
  <div class="glass p-3 mt-3" *ngIf="creating()">
    <h3 class="h6 mb-2">Nova fatura</h3>
    <div class="row g-2">
      <div class="col-12 col-md-4">
        <label class="form-label">Subscription ID</label>
        <input class="form-control" [(ngModel)]="form.subscription_id" placeholder="sub_..." />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label">Valor (R$)</label>
        <input class="form-control" type="number" [(ngModel)]="form.amount" min="0" step="0.01" />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label">Vencimento</label>
        <input class="form-control" type="date" [(ngModel)]="form.due" />
      </div>
      <div class="col-12 col-md-4">
        <label class="form-label">Notas</label>
        <input class="form-control" [(ngModel)]="form.notes" placeholder="Ex.: Mensalidade out/2025" />
      </div>
    </div>
    <div class="d-flex gap-2 mt-2">
      <button class="btn btn-primary btn-sm" (click)="create()">Criar</button>
      <button class="btn btn-outline-secondary btn-sm" (click)="creating.set(false)">Cancelar</button>
    </div>
    <div *ngIf="formError()" class="text-danger small mt-1">{{ formError() }}</div>
  </div>
  `,
  styles: [`
    :root{ --brand:#0A4673; --radius:1rem; }
    .admin-hero{ border:1px solid #eef0f3; border-radius: calc(var(--radius) + .25rem);
      background: radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.20), transparent 60%),
                  linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%); padding:.9rem 1rem; }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
    .search-pill{ max-width:420px; border-radius:999px; overflow:hidden; box-shadow: 0 6px 16px rgba(0,0,0,.06); }
    .badge.pending{ background:#fff3cd; color:#997404; }
    .badge.paid{ background:#d1e7dd; color:#0f5132; }
    .badge.overdue{ background:#f8d7da; color:#842029; }
    .skel{ height:10px; border-radius:8px; background:#eef1f5; }
  `]
})
export class AdminInvoicesComponent {
  constructor(private billing: BillingService) { }

  items = signal<Invoice[]>([]);
  loading = signal(false);
  errorMsg = signal<string | null>(null);

  // filtros / paginação
  q = '';
  status = '';
  page = signal(1);
  pageSize = 12;

  // criação
  creating = signal(false);
  form = { subscription_id: '', amount: 0, due: '', notes: '' };
  formError = signal<string | null>(null);

  async ngOnInit() { await this.reload(); }

  async reload() {
    this.loading.set(true); this.errorMsg.set(null);
    try {
      const data = await this.billing.listInvoices({
        status: (this.status as any) || undefined,
        q: this.q || undefined
      });
      this.items.set(data || []);
      this.page.set(1);
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'Falha ao carregar faturas.');
    } finally { this.loading.set(false); }
  }

  apply() { this.reload(); }

  // helpers UI
  trackById = (_: number, x: Invoice) => x.id;
  badge(s: Invoice['status']) { return { 'pending': 'pending', 'paid': 'paid', 'overdue': 'overdue' }[s]; }
  label(s: Invoice['status']) { return s === 'pending' ? 'Pendente' : s === 'paid' ? 'Paga' : 'Atrasada'; }

  paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.items().slice(start, start + this.pageSize);
  });
  totalPages() { return Math.max(1, Math.ceil(this.items().length / this.pageSize)); }
  pagesArr() { return Array.from({ length: this.totalPages() }, (_, i) => i + 1); }
  go(i: number) { if (i < 1 || i > this.totalPages()) return; this.page.set(i); }

  // ações
  async markPaid(inv: Invoice) {
    if (!confirm('Marcar fatura como PAGA?')) return;
    this.loading.set(true);
    try {
      await this.billing.markInvoicePaid(inv.id);
      this.items.set(this.items().map(x => x.id === inv.id ? { ...x, status: 'paid', paid_at: new Date().toISOString() } : x));
    } finally { this.loading.set(false); }
  }

  async markOverdue(inv: Invoice) {
    if (!confirm('Marcar fatura como ATRASADA?')) return;
    this.loading.set(true);
    try {
      await this.billing.markInvoiceOverdue(inv.id);
      this.items.set(this.items().map(x => x.id === inv.id ? { ...x, status: 'overdue' } : x));
    } finally { this.loading.set(false); }
  }

  async uploadProof(e: Event, inv: Invoice) {
    const input = e.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    this.loading.set(true);
    try {
      const res = await this.billing.attachProof(inv.id, file);
      this.items.set(this.items().map(x => x.id === inv.id ? { ...x, payment_proof_url: res.url } : x));
    } finally {
      this.loading.set(false);
      if (input) input.value = '';
    }
  }

  openCreate() { this.creating.set(true); this.formError.set(null); }

  async create() {
    this.formError.set(null);
    if (!this.form.subscription_id || !this.form.due || !this.form.amount || this.form.amount <= 0) {
      this.formError.set('Preencha Subscription, Vencimento e Valor (> 0).');
      return;
    }
    this.loading.set(true);
    try {
      await this.billing.createInvoice({
        subscription_id: this.form.subscription_id,
        due_date: this.form.due,
        amount_cents: Math.round(this.form.amount * 100),
        notes: this.form.notes || undefined
      });
      this.creating.set(false);
      await this.reload();
    } finally { this.loading.set(false); }
  }
}
