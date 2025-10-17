import { Component, ElementRef, ViewChild, signal, effect, OnDestroy, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PlacesService } from '../../../../core/places.service';
import { BlurUpDirective } from '../../../../shared/blur-up.directive';
import { waLink } from '../../../../shared/whatsapp.util';

type SortKey = 'relevance' | 'name' | 'price_low_high' | 'price_high_low';

@Component({
  selector: 'app-places-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BlurUpDirective],
  template: `
  <!-- Top bar -->
  <div class="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
    <h2 class="h4 mb-0">Lugares</h2>

    <form class="search-pill input-group" (submit)="$event.preventDefault(); resetAndLoad()">
      <input class="form-control" [(ngModel)]="q" name="q" placeholder="Buscar: restaurante, pousada, cachoeira..." />
      <button class="btn btn-primary" (click)="resetAndLoad()"><i class="bi bi-search"></i></button>
      <button class="btn btn-outline-secondary d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#filtersOffcanvas">
        <i class="bi bi-sliders"></i>
      </button>
    </form>
  </div>

  <!-- Chips categorias -->
  <div class="chip-row mb-3">
    <button class="chip" [class.active]="!categorySlug" (click)="setCategory()">Todas</button>
    <button class="chip" *ngFor="let c of categories()"
            [class.active]="categorySlug === c.slug"
            (click)="setCategory(c.slug)">
      {{ c.name }}
    </button>
  </div>

  <!-- Filtros desktop -->
  <div class="row g-3 mb-3 d-none d-lg-flex">
    <div class="col-auto form-check d-flex align-items-center gap-2">
      <input class="form-check-input" type="checkbox" id="openNow" [(ngModel)]="openNow" (change)="resetAndLoad()">
      <label class="form-check-label" for="openNow">Aberto agora</label>
    </div>
    <div class="col-auto form-check d-flex align-items-center gap-2">
      <input class="form-check-input" type="checkbox" id="accessible" [(ngModel)]="accessible" (change)="resetAndLoad()">
      <label class="form-check-label" for="accessible">Acessível</label>
    </div>

    <div class="col-auto">
      <div class="input-group">
        <span class="input-group-text">Ordenar</span>
        <select class="form-select" [(ngModel)]="sortBy" (change)="applySortInPlace()">
          <option value="relevance">Relevância</option>
          <option value="name">Nome (A → Z)</option>
          <option value="price_low_high">Preço ($ → $$$$)</option>
          <option value="price_high_low">Preço ($$$$ → $)</option>
        </select>
      </div>
    </div>

    <div class="col-auto">
      <button class="btn btn-outline-secondary" (click)="resetAll()">Limpar</button>
    </div>
  </div>

  <!-- Offcanvas mobile -->
  <div class="offcanvas offcanvas-end" tabindex="-1" id="filtersOffcanvas">
    <div class="offcanvas-header">
      <h5 class="offcanvas-title">Filtros</h5>
      <button type="button" class="btn-close" data-bs-dismiss="offcanvas"></button>
    </div>
    <div class="offcanvas-body">
      <div class="form-check mb-2">
        <input class="form-check-input" type="checkbox" id="openNowM" [(ngModel)]="openNow">
        <label class="form-check-label" for="openNowM">Aberto agora</label>
      </div>
      <div class="form-check mb-3">
        <input class="form-check-input" type="checkbox" id="accessibleM" [(ngModel)]="accessible">
        <label class="form-check-label" for="accessibleM">Acessível</label>
      </div>
      <div class="d-grid gap-2">
        <button class="btn btn-primary" data-bs-dismiss="offcanvas" (click)="resetAndLoad()">Aplicar</button>
        <button class="btn btn-outline-secondary" (click)="resetAll()">Limpar</button>
      </div>
    </div>
  </div>

  <!-- Grid -->
  <div class="grid">
    <!-- Skeletons no início ou ao carregar mais -->
    <ng-container *ngIf="loading() && items().length === 0">
      <div class="card card-hover" *ngFor="let _ of [1,2,3,4,5,6]">
        <div class="skel skel-rect"></div>
        <div class="card-body">
          <div class="skel-line skel-lg mb-2"></div>
          <div class="skel-line mb-2" style="width: 70%"></div>
          <div class="skel-pill"></div>
        </div>
      </div>
    </ng-container>

    <!-- Cards -->
    <div class="card card-hover" *ngFor="let p of items(); trackBy: trackById">
      <div class="ratio ratio-16x9 ratio-cover">
        <img class="d-block w-100"
     [src]="p.cover_url || 'https://picsum.photos/seed/'+p.id+'/800/450'"
     [alt]="p.name" />
      </div>
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-start">
          <h5 class="card-title mb-1">{{ p.name }}</h5>
          <span *ngIf="p.featured" class="badge badge-accent">Destaque</span>
        </div>
        <p class="card-text text-muted small">{{ p.description || 'Sem descrição' }}</p>
        <div class="d-flex gap-2 mb-2">
          <span *ngIf="p.price_level === 1" class="badge bg-light text-dark rounded">$</span>
          <span *ngIf="p.price_level === 2" class="badge bg-light text-dark rounded">$$</span>
          <span *ngIf="p.price_level === 3" class="badge bg-light text-dark rounded">$$$</span>
          <span *ngIf="p.price_level === 4" class="badge bg-light text-dark rounded">$$$$</span>
          <span *ngIf="p.accessible" class="badge bg-success rounded">Acessível</span>
        </div>
        <div class="d-flex gap-2">
          <a [routerLink]="['/lugares', p.slug]" class="btn btn-outline-primary btn-sm">Ver detalhes</a>
          <a *ngIf="wa(p)" class="btn btn-accent btn-sm" [href]="wa(p)" target="_blank" rel="noopener" aria-label="WhatsApp">
            <i class="bi bi-whatsapp"></i>
          </a>
        </div>
      </div>
    </div>

    <!-- Estado vazio -->
    <div *ngIf="!loading() && items().length === 0" class="card p-4 text-center">
      Nenhum lugar encontrado com esses filtros.
    </div>

    <!-- Sentinel do infinite scroll -->
    <div #sentinel class="sentinel"></div>

    <!-- Loader pequeno ao carregar mais -->
    <div *ngIf="loading() && items().length > 0" class="text-center py-3">
      <div class="spinner-border text-primary" role="status"></div>
    </div>

    <!-- Fim da lista -->
    <div *ngIf="done()" class="text-center text-muted py-3 small">
      Você chegou ao fim.
    </div>
  </div>
  `,
  styles: [`
    .search-pill { border-radius: 999px; box-shadow: 0 6px 20px rgba(0,0,0,.06); overflow: hidden; max-width: 840px; }
    .chip-row { display: flex; gap: .5rem; overflow-x: auto; padding-bottom: .25rem; -webkit-overflow-scrolling: touch; }
    .chip {
      border: 1px solid #e6e9ee; background: #fff; color: #3d4a5c;
      border-radius: 999px; padding: .35rem .8rem; font-size: .9rem; white-space: nowrap; transition: all .12s ease;
    }
    .chip:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0,0,0,.06); }
    .chip.active { border-color: var(--brand); color: var(--brand); background: color-mix(in srgb, var(--brand) 10%, #fff); }
    .card-hover { transition: transform .12s ease, box-shadow .12s ease; }
    .card-hover:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0,0,0,.08); }
    .sentinel { height: 1px; }
  `]
})
export class PlacesListComponent implements AfterViewInit, OnDestroy {
  q = '';
  categorySlug: string | undefined = undefined;
  openNow = false;
  accessible = false;
  sortBy: SortKey = 'relevance';

  items = signal<any[]>([]);
  categories = signal<any[]>([]);
  loading = signal(false);

  // paginação
  pageSize = 12;
  offset = 0;
  done = signal(false);

  @ViewChild('sentinel', { static: false }) sentinel?: ElementRef<HTMLDivElement>;
  private io?: IntersectionObserver;

  constructor(private places: PlacesService) { }

  async ngOnInit() {
    await this.loadCategories();
    await this.resetAndLoad();          // 1ª página
  }

 ngAfterViewInit() {
  setTimeout(() => {
    this.io = new IntersectionObserver((entries) => {
      const [entry] = entries;
      if (entry.isIntersecting && !this.loading() && !this.done()) {
        this.loadMore();
      }
    }, { rootMargin: '1200px 0px 0px 0px' });

    if (this.sentinel?.nativeElement) {
      this.io.observe(this.sentinel.nativeElement);
    }
  }, 500); // <-- aguarda meio segundo após renderização
}

  ngOnDestroy() {
    this.io?.disconnect();
  }

  async loadCategories() {
    try { this.categories.set(await this.places.categories()); }
    catch (e) { console.error(e); }
  }

  private sortInPlace(arr: any[]) {
    const key = this.sortBy;
    const priceOr = (p: any, or = Number.POSITIVE_INFINITY) => (typeof p?.price_level === 'number' ? p.price_level : or);

    if (key === 'name') {
      arr.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (key === 'price_low_high') {
      arr.sort((a, b) => priceOr(a) - priceOr(b));
    } else if (key === 'price_high_low') {
      arr.sort((a, b) => priceOr(b, -1) - priceOr(a, -1));
    } // relevance = deixa ordem do backend
  }

  applySortInPlace() {
    const next = [...this.items()];
    this.sortInPlace(next);
    this.items.set(next);
  }

  async resetAndLoad() {
    this.items.set([]);
    this.offset = 0;
    this.done.set(false);
    await this.loadMore();
  }

  async loadMore() {
    this.loading.set(true);
    try {
      const batch = await this.places.listPaged({
        q: this.q || undefined,
        category_slug: this.categorySlug,
        only_open_now: this.openNow,      // pode ser ignorado no RPC
        accessible_only: this.accessible, // pode ser ignorado no RPC
        limit: this.pageSize,
        offset: this.offset
      });

      // --- FILTRO CLIENTE (garante funcionamento) ---
      let filtered = batch || [];
      if (this.accessible) {
        filtered = filtered.filter((p: any) => !!p.accessible);
      }
      if (this.openNow) {
        filtered = filtered.filter((p: any) => this.isOpenNow(p.opening_hours));
      }
      // -----------------------------------------------

      // fim?
      if (filtered.length < this.pageSize) this.done.set(true);

      // acumula
      const merged = [...this.items(), ...filtered];
      if (this.sortBy !== 'relevance') this.sortInPlace(merged);
      this.items.set(merged);

      this.offset += this.pageSize;
    } finally {
      this.loading.set(false);
    }
  }

  setCategory(slug?: string) {
    this.categorySlug = slug;
    this.resetAndLoad();
  }

  resetAll() {
    this.q = '';
    this.categorySlug = undefined;
    this.openNow = false;
    this.accessible = false;
    this.sortBy = 'relevance';
    this.resetAndLoad();
  }

  wa(p: any) {
    if (!p?.whatsapp) return null;
    const msg = `Olá! Vi *${p.name}* no Guia Lagoa Santa (GO). Podemos conversar?`;
    return waLink(p.whatsapp, msg);
  }

  trackById(_i: number, item: any) { return item.id; }

  private isOpenNow(oh: any): boolean {
    if (!oh) return false;
    const now = new Date();
    // Map JS getDay() -> seu JSON
    const map: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
    const key = map[now.getDay()];
    const day = oh[key];
    if (!Array.isArray(day)) return false;

    const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
    const cur = `${pad(now.getHours())}:${pad(now.getMinutes())}`; // "HH:MM"

    // cada item é [start,end] como "08:00"
    return day.some((rng: any) => {
      const [start, end] = rng || [];
      if (typeof start !== 'string' || typeof end !== 'string') return false;
      return start <= cur && cur <= end;
    });
  }
}
