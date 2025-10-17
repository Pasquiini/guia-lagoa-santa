import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { PlacesService } from '../../../../core/places.service';

type Status = ''|'approved'|'pending'|'rejected'|'draft';

@Component({
  standalone: true,
  selector: 'app-admin-places-list',
  imports: [CommonModule, FormsModule, RouterModule],
  styles: [`
    :host { display:block; }

    /* Toolbar */
    .toolbar { gap:.6rem; }
    .segmented .btn {
      border-radius:999px; padding:.35rem .9rem; font-weight:500;
    }
    .segmented .btn.active {
      background: var(--brand);
      color:#fff; border-color: var(--brand);
    }

    /* Lista */
    .admin-list { display:flex; flex-direction:column; gap:.75rem; }
    .row-item {
      display:flex; gap:1rem; align-items:center;
      background:#fff; border:1px solid #eef0f3; border-radius:1rem;
      padding:.8rem 1rem; box-shadow: var(--shadow);
      transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease;
    }
    .row-item:hover { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(0,0,0,.08); border-color:#e6e9ee; }
    .thumb {
      width:64px; height:48px; object-fit:cover; border-radius:.6rem; background:#eef1f5;
      box-shadow:0 1px 3px rgba(0,0,0,.06);
      flex: 0 0 64px;
    }
    .title { font-weight:600; line-height:1.1; color:#1f2630; text-decoration:none; }
    .title:hover { text-decoration:underline; }
    .muted { color:#6b7480; }
    .meta { display:flex; gap:.5rem; align-items:center; margin-top:.25rem; }
    .dot { width:6px; height:6px; border-radius:999px; background:#d0d6de; display:inline-block; }

    /* Status chip */
    .chip {
      border-radius:999px; padding:.25rem .6rem; font-size:.78rem; font-weight:600;
      border:1px solid transparent;
    }
    .chip.approved   { background:#e9f7ef; color:#146c43; border-color:#ccebd8; }
    .chip.pending    { background:#fff7df; color:#8a6d00; border-color:#ffe9a8; }
    .chip.rejected   { background:#ffe6e6; color:#b02a37; border-color:#ffcccc; }
    .chip.draft      { background:#eef2f7; color:#49566a; border-color:#dfe5ee; }

    /* Ações */
    .row-actions {
      margin-left:auto;
      display:flex; align-items:center; gap:.6rem; flex-wrap:wrap;
    }
    .btn-soft { border:1px solid; background:#fff; }
    .btn-soft-success   { color:#198754; border-color:#ccebd8; }
    .btn-soft-success:hover { background:#e9f7ef; }
    .btn-soft-warning   { color:#8a6d00; border-color:#ffe9a8; }
    .btn-soft-warning:hover { background:#fff7df; }
    .btn-soft-danger    { color:#b02a37; border-color:#ffcccc; }
    .btn-soft-danger:hover { background:#ffe6e6; }
    .btn-soft-primary   { color:var(--brand); border-color:#dcd3ff; }
    .btn-soft-primary:hover { background: color-mix(in srgb, var(--brand) 10%, #fff); }
    .btn-soft-secondary { color:#49566a; border-color:#dfe5ee; }
    .btn-soft-secondary:hover { background:#eef2f7; }

    /* Skeleton */
    .skel { position:relative; overflow:hidden; background:#eef1f5; border-radius:.6rem; }
    .skel::after { content:""; position:absolute; inset:0; transform:translateX(-100%);
      background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,.6) 50%, transparent 100%);
      animation: skel 1.1s infinite; }
    @keyframes skel { 100% { transform: translateX(100%);} }

    /* Responsivo */
    @media (max-width: 720px){
      .row-actions { width:100%; margin: .5rem 0 0 0; }
      .row-item { flex-wrap:wrap; }
    }
  `],
  template: `
  <!-- Toolbar -->
  <div class="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center mb-3 toolbar">
    <h1 class="h5 mb-2 mb-lg-0">Admin • Lugares</h1>

    <div class="d-flex flex-wrap align-items-center toolbar">
      <!-- Filtros por status (segmented) -->
      <div class="btn-group segmented me-2" role="group" aria-label="Filtro de status">
        <button class="btn btn-outline-secondary" [class.active]="status===''" (click)="status=''; page=0; refresh()">Todos</button>
        <button class="btn btn-outline-secondary" [class.active]="status==='pending'" (click)="status='pending'; page=0; refresh()">Pendentes</button>
        <button class="btn btn-outline-secondary" [class.active]="status==='approved'" (click)="status='approved'; page=0; refresh()">Aprovados</button>
        <button class="btn btn-outline-secondary" [class.active]="status==='rejected'" (click)="status='rejected'; page=0; refresh()">Reprovados</button>
        <button class="btn btn-outline-secondary" [class.active]="status==='draft'" (click)="status='draft'; page=0; refresh()">Rascunho</button>
      </div>

      <!-- Busca -->
      <form class="input-group me-2" style="min-width:280px" (submit)="$event.preventDefault(); page=0; refresh()">
        <span class="input-group-text"><i class="bi bi-search"></i></span>
        <input class="form-control" [(ngModel)]="q" name="q" placeholder="Buscar por nome ou endereço..."
               (input)="debouncedRefresh()">
      </form>

      <a class="btn btn-accent" [routerLink]="['/admin/lugares','novo']">
        <i class="bi bi-plus-lg"></i> Novo
      </a>
    </div>
  </div>

  <!-- Lista -->
  <div class="admin-list" *ngIf="!loading(); else skelTpl">
    <div class="row-item" *ngFor="let p of items(); trackBy: trackById">
      <img class="thumb" [src]="thumb(p)" [alt]="p.name">

      <div class="flex-grow-1">
        <a class="title" [routerLink]="['/admin/lugares', p.id]">{{ p.name }}</a>
        <div class="muted small">{{ p.address || '—' }}</div>

        <div class="meta">
          <span class="chip" [ngClass]="chipClass(p.status)">{{ labelStatus(p.status) }}</span>
          <span class="dot"></span>
          <span class="muted small">{{ p.category_slug || 'sem categoria' }}</span>
          <span class="dot"></span>
          <span class="muted small">Atualizado: {{ p.updated_at || p.created_at | date:'short' }}</span>
        </div>
      </div>

      <div class="row-actions">
        <!-- Destaque -->
        <div class="form-check form-switch" title="Marcar como destaque">
          <input class="form-check-input" type="checkbox" [checked]="p.featured" (change)="toggleFeatured(p)">
        </div>

        <!-- Ações rápidas -->
        <div class="btn-group">
          <button class="btn btn-soft-success btn-sm" *ngIf="p.status!=='approved'" (click)="setStatus(p,'approved')">Aprovar</button>
          <button class="btn btn-soft-warning btn-sm" *ngIf="p.status!=='pending'" (click)="setStatus(p,'pending')">Pendente</button>
          <button class="btn btn-soft-danger btn-sm" *ngIf="p.status!=='rejected'" (click)="setStatus(p,'rejected')">Reprovar</button>
          <a class="btn btn-soft-primary btn-sm" [routerLink]="['/admin/lugares', p.id]">Editar</a>
          <a class="btn btn-soft-secondary btn-sm" [routerLink]="['/lugares', p.slug]" target="_blank">Ver</a>
        </div>
      </div>
    </div>

    <div *ngIf="items().length===0" class="text-center muted py-4">
      <div class="mb-2"><i class="bi bi-inboxes"></i></div>
      Nenhum lugar encontrado com esses filtros.
    </div>

    <!-- Paginação -->
    <div class="d-flex justify-content-between align-items-center mt-2">
      <div class="small muted">Página {{ page+1 }} — exibindo {{ items().length }} itens</div>
      <div class="btn-group">
        <button class="btn btn-outline-secondary btn-sm" (click)="prev()" [disabled]="page===0">Anterior</button>
        <button class="btn btn-outline-secondary btn-sm" (click)="next()" [disabled]="!hasMore">Próxima</button>
      </div>
    </div>
  </div>

  <!-- Skeleton -->
  <ng-template #skelTpl>
    <div class="admin-list">
      <div class="row-item" *ngFor="let _ of [1,2,3,4,5,6]">
        <div class="thumb skel"></div>
        <div class="flex-grow-1">
          <div class="skel" style="height:14px; width:220px; border-radius:6px;"></div>
          <div class="skel" style="height:12px; width:160px; margin-top:.4rem; border-radius:6px;"></div>
          <div class="skel" style="height:20px; width:120px; margin-top:.6rem; border-radius:999px;"></div>
        </div>
        <div style="width:240px; max-width:100%;">
          <div class="skel" style="height:32px; border-radius:10px;"></div>
        </div>
      </div>
    </div>
  </ng-template>
  `
})
export class AdminPlacesListComponent {
  q = '';
  status: Status = '';
  items = signal<any[]>([]);
  loading = signal(false);

  // paginação simples em memória
  limit = 12;
  page = 0;
  hasMore = false;

  private debounce?: any;

  constructor(private places: PlacesService) { this.refresh(); }

  async refresh() {
    this.loading.set(true);
    try {
      const data = await this.places.adminList({ q: this.q || undefined, status: (this.status || undefined) as any });

      // sort por atualizado mais recente primeiro (se quiser outra ordem, mova pro service)
      data.sort((a:any,b:any)=> new Date(b.updated_at||b.created_at||0).getTime() - new Date(a.updated_at||a.created_at||0).getTime());

      const start = this.page * this.limit;
      const slice = data.slice(start, start + this.limit + 1);
      this.hasMore = slice.length > this.limit;
      this.items.set(slice.slice(0, this.limit));
    } finally {
      this.loading.set(false);
    }
  }

  debouncedRefresh() {
    clearTimeout(this.debounce);
    this.page = 0;
    this.debounce = setTimeout(()=> this.refresh(), 250);
  }

  next(){ if(this.hasMore){ this.page++; this.refresh(); } }
  prev(){ if(this.page>0){ this.page--; this.refresh(); } }

  async setStatus(p: any, s: Exclude<Status,''>) {
    await this.places.adminSetStatus(p.id, s);
    p.status = s;
  }

  async toggleFeatured(p: any) {
    await this.places.adminToggleFeatured(p.id, !p.featured);
    p.featured = !p.featured;
  }

  trackById(_i: number, it: any){ return it.id; }

  chipClass(s?: string){
    return {
      'approved': s==='approved',
      'pending':  s==='pending',
      'rejected': s==='rejected',
      'draft':    s==='draft'
    };
  }
  labelStatus(s?: string){
    switch(s){
      case 'approved': return 'aprovado';
      case 'pending': return 'pendente';
      case 'rejected': return 'reprovado';
      case 'draft': return 'rascunho';
      default: return '—';
    }
  }

  thumb(p:any){
    // se tiver cover_url na sua API, use aqui; senão placeholder por ID
    return p.cover_url || `https://picsum.photos/seed/${p.id}/400/300`;
  }
}
