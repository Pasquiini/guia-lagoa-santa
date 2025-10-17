import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlacesService } from '../../../core/places.service';
import { AuthService } from '../../../core/auth.service';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

type PendingItem = any; // ajuste se tiver um tipo

@Component({
  selector: 'app-pending-places',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <section class="admin-hero mb-3">
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
      <div>
        <h1 class="h5 m-0">Pendentes para aprovação</h1>
        <small class="text-muted">Revise, aprove ou reprove os cadastros enviados pela comunidade.</small>
      </div>
      <div class="d-flex align-items-center gap-2">
        <button class="btn btn-outline-secondary btn-sm" (click)="reload()" [disabled]="loading()">Recarregar</button>
      </div>
    </div>
  </section>

  <!-- Estado de perfil -->
  <div *ngIf="auth.loadingProfile()" class="alert alert-light border">Carregando perfil…</div>

  <ng-container *ngIf="!auth.loadingProfile()">
    <div *ngIf="!auth.isAdmin()" class="alert alert-warning">
      Acesso restrito. <a routerLink="/entrar">Faça login</a> com um usuário admin.
    </div>

    <div *ngIf="auth.isAdmin()">

      <!-- Toolbar -->
      <div class="toolbar glass p-2 mb-2">
        <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
          <div class="input-group search-pill">
            <span class="input-group-text"><i class="bi bi-search"></i></span>
            <input class="form-control" placeholder="Buscar por nome/descrição…" [(ngModel)]="q"
                   (ngModelChange)="applyFilter()" />
          </div>

          <div class="d-flex align-items-center gap-2">
            <div class="small text-muted">
              {{ loading() ? 'Carregando…' : (filtered().length + ' pendente' + (filtered().length===1 ? '' : 's')) }}
            </div>
            <div class="vr d-none d-md-block"></div>
            <div class="btn-group">
              <button class="btn btn-success btn-sm"
                      (click)="bulkApprove()"
                      [disabled]="selectedIds().size===0 || loading()">
                Aprovar selecionados
              </button>
              <button class="btn btn-outline-danger btn-sm"
                      (click)="bulkReject()"
                      [disabled]="selectedIds().size===0 || loading()">
                Reprovar selecionados
              </button>
            </div>
            <button class="btn btn-outline-secondary btn-sm"
                    (click)="clearSelection()"
                    [disabled]="selectedIds().size===0">
              Limpar seleção
            </button>
          </div>
        </div>
      </div>

      <!-- Alerts -->
      <div *ngIf="errorMsg()" class="alert alert-danger py-2 px-3">{{ errorMsg() }}</div>
      <div *ngIf="toast()" class="alert alert-success py-2 px-3">{{ toast() }}</div>

      <!-- Lista -->
      <div class="grid">
        <!-- skeletons -->
        <ng-container *ngIf="loading() && items().length===0">
          <div class="card card-hover" *ngFor="let _ of [1,2,3,4,5,6]">
            <div class="skel skel-rect"></div>
            <div class="card-body">
              <div class="skel-line skel-lg mb-2"></div>
              <div class="skel-line mb-2" style="width:75%"></div>
              <div class="d-flex gap-2"><div class="skel-pill"></div><div class="skel-pill"></div></div>
            </div>
          </div>
        </ng-container>

        <!-- cards -->
        <div class="card card-hover" *ngFor="let p of filtered(); trackBy: trackById">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start gap-2">
              <div class="d-flex align-items-start gap-2">
              <input class="form-check-input mt-1"
       type="checkbox"
       [checked]="selectedIds().has(p.id)"
       (change)="onToggleSelect($event, p.id)">
                <div>
                  <div class="d-flex align-items-center gap-2">
                    <h2 class="h6 m-0">{{ p.name }}</h2>
                    <span class="badge bg-warning-subtle text-dark" *ngIf="p.featured">Sugerido como destaque</span>
                  </div>
                  <p class="text-muted small mb-1">{{ p.description || 'Sem descrição' }}</p>
                  <div class="d-flex flex-wrap gap-2 small">
                    <span class="badge rounded-pill bg-light text-dark" *ngIf="p.category_slug">{{ p.category_slug }}</span>
                    <span class="badge rounded-pill bg-light text-dark" *ngIf="p.whatsapp">WhatsApp</span>
                    <span class="badge rounded-pill bg-light text-dark" *ngIf="p.instagram">Instagram</span>
                    <span class="badge rounded-pill bg-light text-dark" *ngIf="p.website">Site</span>
                  </div>
                </div>
              </div>

              <div class="btn-group btn-group-sm">
                <button class="btn btn-success" (click)="approve(p.id)" [disabled]="loading()">Aprovar</button>
                <button class="btn btn-outline-danger" (click)="reject(p.id)" [disabled]="loading()">Reprovar</button>
              </div>
            </div>
          </div>
        </div>

        <!-- vazio -->
        <div class="card p-4 text-center" *ngIf="!loading() && filtered().length===0">
          Nenhum cadastro pendente.
        </div>
      </div>
    </div>
  </ng-container>
  `,
  styles: [`
    :root{ --brand:#0A4673; --radius:1rem; }
    .admin-hero{
      border:1px solid #eef0f3; border-radius: calc(var(--radius) + .25rem);
      background: radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.20), transparent 60%),
                  linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%);
      padding: .9rem 1rem;
    }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
    .toolbar{ border-radius: var(--radius); }
    .search-pill{ max-width:520px; border-radius:999px; overflow:hidden; box-shadow: 0 6px 16px rgba(0,0,0,.06); }
    .grid{ display:grid; gap:1rem; }
    @media (min-width:576px){ .grid{ grid-template-columns: repeat(2, 1fr); } }
    @media (min-width:992px){ .grid{ grid-template-columns: repeat(3, 1fr); } }
    .card-hover{ transition: transform .12s ease, box-shadow .12s ease; border:1px solid #eef0f3; }
    .card-hover:hover{ transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0,0,0,.08); }

    /* skeleton */
    .skel{ position:relative; overflow:hidden; background:#eef1f5; border-radius:.9rem; }
    .skel-rect{ aspect-ratio: 16/9; }
    .skel-line{ height:12px; border-radius:8px; background:#eef1f5; }
    .skel-lg{ height:18px; }
    .skel-pill{ height:20px; width:56px; border-radius:999px; background:#e9edf3; }
    .skel::after{
      content:""; position:absolute; inset:0; transform:translateX(-100%);
      background:linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.6) 50%, rgba(255,255,255,0) 100%);
      animation: skel 1.1s infinite;
    }
    @keyframes skel{ 100%{ transform:translateX(100%);} }
  `]
})
export class PendingPlacesComponent {
  items = signal<PendingItem[]>([]);
  loading = signal(false);
  q = '';
  errorMsg = signal<string | null>(null);
  toast = signal<string | null>(null);

  // seleção
  selectedIds = signal<Set<string>>(new Set());

  filtered = computed(() => {
    const term = this.q.trim().toLowerCase();
    if (!term) return this.items();
    return this.items().filter(p =>
      (p.name || '').toLowerCase().includes(term) ||
      (p.description || '').toLowerCase().includes(term)
    );
  });

  constructor(public auth: AuthService, private places: PlacesService, private router: Router) { }

  async ngOnInit() { await this.reload(); }

  async reload() {
    this.errorMsg.set(null);
    if (!this.auth.isAdmin()) return;
    this.loading.set(true);
    try {
      const data = await this.places.listPending();
      this.items.set(data || []);
      this.selectedIds.set(new Set());
    } catch (e: any) {
      console.error(e);
      this.errorMsg.set(e?.message || 'Falha ao carregar pendentes.');
    } finally {
      this.loading.set(false);
    }
  }

  trackById = (_: number, p: PendingItem) => p.id;

  // seleção
  toggleSelect(id: string, checked: boolean) {
    const next = new Set(this.selectedIds());
    checked ? next.add(id) : next.delete(id);
    this.selectedIds.set(next);
  }

  onToggleSelect(event: Event, id: string) {
    const input = event.target as HTMLInputElement | null;
    const checked = !!input?.checked;
    this.toggleSelect(id, checked);
  }
  clearSelection() { this.selectedIds.set(new Set()); }

  // ações individuais
  async approve(id: string) {
    if (!confirm('Aprovar este cadastro?')) return;
    await this.doUpdate(id, 'approved');
  }
  async reject(id: string) {
    const reason = prompt('Motivo da reprovação (opcional):') ?? '';
    if (!confirm('Confirmar reprovação?')) return;
    await this.doUpdate(id, 'rejected', reason);
  }

  // ações em massa
  async bulkApprove() {
    if (this.selectedIds().size === 0) return;
    if (!confirm(`Aprovar ${this.selectedIds().size} selecionado(s)?`)) return;
    await this.doBulk('approved');
  }
  async bulkReject() {
    if (this.selectedIds().size === 0) return;
    const reason = prompt('Motivo da reprovação (opcional):') ?? '';
    if (!confirm(`Reprovar ${this.selectedIds().size} selecionado(s)?`)) return;
    await this.doBulk('rejected', reason);
  }

  // helpers
  private async doUpdate(id: string, status: 'approved' | 'rejected', reason = '') {
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      await this.places.updateStatus(id, status);
      // otimista: remove da lista
      this.items.set(this.items().filter(x => x.id !== id));
      this.toast.set(status === 'approved' ? 'Cadastro aprovado.' : 'Cadastro reprovado.');
      setTimeout(() => this.toast.set(null), 2500);
    } catch (e: any) {
      console.error(e);
      this.errorMsg.set(e?.message || 'Falha ao atualizar status.');
    } finally {
      this.loading.set(false);
    }
  }

  private async doBulk(status: 'approved' | 'rejected', reason = '') {
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const ids = Array.from(this.selectedIds());
      for (const id of ids) {
        // seu serviço espera apenas 2 args
        await this.places.updateStatus(id, status);
      }
      const set = new Set(ids);
      this.items.set(this.items().filter(x => !set.has(x.id)));
      this.selectedIds.set(new Set());
      this.toast.set(status === 'approved'
        ? 'Aprovados em massa com sucesso.'
        : 'Reprovados em massa com sucesso.');
      setTimeout(() => this.toast.set(null), 2500);
    } catch (e: any) {
      console.error(e);
      this.errorMsg.set(e?.message || 'Falha na operação em massa.');
    } finally {
      this.loading.set(false);
    }
  }

  applyFilter() { /* computed filtered já reage ao q */ }
}
