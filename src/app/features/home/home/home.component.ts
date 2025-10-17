import { Component, OnInit, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PlacesService } from '../../../core/places.service';
import { BlurUpDirective } from '../../../shared/blur-up.directive';
import { SeoService } from '../../../core/seo.service';
import { Place } from '../../../shared/models';

type PlaceCard = {
  id: string | number;
  slug: string;
  name: string;
  description?: string;
  featured?: boolean;
  category_slug?: string;
  price_level?: 1|2|3|4;
  cover_url?: string;    // opcional: use se já tiver thumb real
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BlurUpDirective],
  template: `
    <!-- HERO -->
    <section class="hero-modern mb-4">
      <div class="container container-narrow">
        <div class="row align-items-center g-4">
          <!-- Texto + busca -->
          <div class="col-lg-7">
            <div class="glass p-4 p-md-5">
              <h1 class="display-6 fw-bold mb-2 text-brand">Descubra Lagoa Santa (GO)</h1>
              <p class="lead text-muted mb-4">
                Onde comer, onde ficar e o que visitar — tudo num só lugar.
              </p>

              <form class="search-lg" role="search" aria-label="Buscar lugares"
                    (submit)="$event.preventDefault(); search()">
                <i class="bi bi-search" aria-hidden="true"></i>
                <label class="visually-hidden" for="home-q">Buscar</label>
                <input id="home-q" [(ngModel)]="q" name="q"
                       (keyup.enter)="search()"
                       inputmode="search" autocomplete="off"
                       placeholder="Buscar: pousada, restaurante, cachoeira..." />
                <button type="button" class="btn btn-primary" (click)="search()">Buscar</button>
              </form>

              <!-- Atalhos -->
              <div class="mt-3 small d-flex flex-wrap gap-2" aria-label="Atalhos de busca">
                <span class="muted me-1">Explore:</span>
                <button class="chip" type="button" (click)="quick('gastronomia')">
                  <i class="bi bi-egg-fried me-1" aria-hidden="true"></i>Gastronomia
                </button>
                <button class="chip" type="button" (click)="quick('hospedagem')">
                  <i class="bi bi-house-heart me-1" aria-hidden="true"></i>Hospedagem
                </button>
                <button class="chip" type="button" (click)="quick('natureza')">
                  <i class="bi bi-tree me-1" aria-hidden="true"></i>Natureza
                </button>
              </div>
            </div>

            <!-- “selos” -->
            <div class="d-flex gap-3 mt-3 small text-muted">
              <div class="d-flex align-items-center gap-1">
                <i class="bi bi-geo-alt" aria-hidden="true"></i> Conteúdo local
              </div>
              <div class="d-flex align-items-center gap-1">
                <i class="bi bi-shield-check" aria-hidden="true"></i> Curadoria do admin
              </div>
              <div class="d-flex align-items-center gap-1">
                <i class="bi bi-phone" aria-hidden="true"></i> 100% responsivo
              </div>
            </div>
          </div>

          <!-- Arte -->
          <div class="col-lg-5 d-none d-lg-block">
            <svg viewBox="0 0 1200 900" role="img" aria-label="Ilustração de Lagoa Santa"
                 class="hero-art">
              <!-- seu SVG aqui -->
            </svg>
          </div>
        </div>
      </div>
    </section>

    <!-- Categorias populares -->
    <section class="container container-narrow mb-4">
      <div class="row g-3">
        <div class="col-12 col-md-4">
          <a class="cat-card d-flex align-items-center p-3"
             [routerLink]="['/lugares']" [queryParams]="{ q:'restaurante' }">
            <div class="cat-ico"><i class="bi bi-egg-fried" aria-hidden="true"></i></div>
            <div>
              <div class="fw-semibold">Onde comer</div>
              <div class="text-muted small">Restaurantes, lanchonetes, cafés</div>
            </div>
          </a>
        </div>
        <div class="col-12 col-md-4">
          <a class="cat-card d-flex align-items-center p-3"
             [routerLink]="['/lugares']" [queryParams]="{ q:'pousada' }">
            <div class="cat-ico"><i class="bi bi-house-heart" aria-hidden="true"></i></div>
            <div>
              <div class="fw-semibold">Onde ficar</div>
              <div class="text-muted small">Pousadas e hotéis</div>
            </div>
          </a>
        </div>
        <div class="col-12 col-md-4">
          <a class="cat-card d-flex align-items-center p-3"
             [routerLink]="['/lugares']" [queryParams]="{ q:'cachoeira' }">
            <div class="cat-ico"><i class="bi bi-tree" aria-hidden="true"></i></div>
            <div>
              <div class="fw-semibold">O que visitar</div>
              <div class="text-muted small">Cachoeiras, trilhas, pontos turísticos</div>
            </div>
          </a>
        </div>
      </div>
    </section>

    <!-- Barra de CTA -->
    <section class="container container-narrow mb-4">
      <div class="cta-inline glass p-3 p-md-4">
        <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
          <div class="d-flex align-items-center gap-2">
            <i class="bi bi-megaphone-fill" aria-hidden="true"></i>
            <p class="m-0">
              Tem um negócio em Lagoa Santa? <strong>Divulguee</strong> no guia.
            </p>
          </div>
          <a class="btn btn-accent" [routerLink]="['/indique']">
            Indique seu negócio
          </a>
        </div>
      </div>
    </section>

    <!-- Destaques -->
    <section class="container container-narrow">
      <div class="d-flex align-items-baseline justify-content-between mb-2">
        <h2 class="h5 m-0">Destaques</h2>
        <a class="small link-brand" [routerLink]="['/lugares']">Ver todos</a>
      </div>

      <!-- Live region com contagem -->
      <p class="visually-hidden" aria-live="polite">
        {{ loading() ? 'Carregando destaques...' : items().length + ' itens em destaque.' }}
      </p>

      <!-- Skeleton -->
      <div class="grid" *ngIf="loading(); else gridTpl" aria-busy="true">
        <div class="card" *ngFor="let _ of [1,2,3,4,5,6]">
          <div class="skel skel-rect"></div>
          <div class="card-body">
            <div class="skel-line skel-lg mb-2"></div>
            <div class="skel-line mb-2" style="width: 80%"></div>
            <div class="d-flex gap-2">
              <div class="skel-pill"></div>
              <div class="skel-pill"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Grid real -->
      <ng-template #gridTpl>
        <div *ngIf="error()" class="alert alert-danger" role="alert">
          Ocorreu um erro ao carregar os destaques. Tente novamente.
          <button type="button" class="btn btn-link p-0 ms-2" (click)="search()">Recarregar</button>
        </div>

        <div *ngIf="!loading() && !error() && items().length === 0" class="alert alert-info">
          Ainda não temos destaques publicados. Volte em breve!
        </div>

        <div class="grid" *ngIf="items().length" role="list">
          <div class="spot" role="listitem" *ngFor="let p of items(); trackBy: trackById">
            <div class="spot-media">
              <img
                   [src]="p.cover_url || ('https://picsum.photos/seed/' + p.id + '/800/450')"
                   [alt]="p.name"
                   loading="lazy" width="800" height="450" />
              <span *ngIf="p.featured" class="ribbon">Destaque</span>
            </div>

            <div class="spot-body">
              <h3 class="spot-title h6 mb-1">{{ p.name }}</h3>

              <div class="spot-meta mb-2">
                <span class="chip">{{ p.category_slug || 'Categoria' }}</span>
                <span class="chip chip-price">
                  {{ priceLabel(p.price_level) }}
                </span>
              </div>

              <p class="text-muted small line-clamp-2 mb-3">
                {{ p.description || 'Sem descrição' }}
              </p>

              <a class="btn btn-primary btn-sm w-100" [routerLink]="['/lugares', p.slug]">
                Ver detalhes
              </a>
            </div>
          </div>
        </div>
      </ng-template>
    </section>
  `,
  styles: [`
    /* Fonte moderna */
    @import url("https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap");

    :root{
      --brand:#0A4673;
      --brand-2:#f6e71c;
      --surface:#ffffff;
      --muted:#6c757d;
      --radius:1.1rem;
      --shadow:0 8px 24px rgba(0,0,0,.07);
    }

    html, body{ height:100%; background:#f6f7fb; color:#1f2630; font-family:"Inter", system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
    .container-narrow{ max-width:1040px; }

    .btn{ border-radius:calc(var(--radius) - .4rem); transition:transform .12s ease, box-shadow .12s ease; }
    .btn:hover{ transform:translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,.08); }
    .btn-primary{
      --bs-btn-bg: var(--brand);
      --bs-btn-border-color: var(--brand);
      --bs-btn-hover-bg: color-mix(in srgb, var(--brand) 88%, black);
      --bs-btn-hover-border-color: var(--brand);
      color:#fff;
    }
    .btn-accent{
      --bs-btn-bg: var(--brand-2);
      --bs-btn-border-color: var(--brand-2);
      --bs-btn-hover-bg: color-mix(in srgb, var(--brand-2) 88%, black);
      --bs-btn-hover-border-color: var(--brand-2);
      color:#10321a;
    }

    .hero-modern{
      background:
        radial-gradient(800px 400px at 100% 0%, rgba(246,231,28,.25) 0%, transparent 60%),
        linear-gradient(180deg, #f7f9ff 0%, #eef2f9 100%);
      padding: clamp(1.25rem, 3vw, 2rem) 0;
      border-bottom: 1px solid #eef0f3;
    }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius:1.2rem; box-shadow: var(--shadow); }
    .hero-art{ width:100%; height:auto; display:block; border-radius:16px; }

    .search-lg{
      display:flex; align-items:center; gap:.6rem;
      background:#f7f9ff; border:1px solid #e7ebf3; border-radius:1rem;
      padding:.4rem .6rem .4rem .8rem;
    }
    .search-lg i{ color:#8590a3; font-size:1.1rem; }
    .search-lg input{
      border:0; outline:0; background:transparent; flex:1; padding:.6rem .4rem; font-size:1rem;
    }
    .search-lg .btn{ border-radius:.8rem; }

    .chip{
      background:#fff; border:1px solid #e7ebf3; color:#49566a;
      padding:.25rem .6rem; border-radius:999px; font-weight:500;
    }
    .chip:hover{ background:#f6f8fe; }

    .cat-card{
      border:1px solid #e7ebf3; border-radius:1rem; background:#fff; text-decoration:none;
      color:inherit; box-shadow: var(--shadow); transition:transform .12s ease, box-shadow .12s ease;
    }
    .cat-card:hover{ transform:translateY(-2px); box-shadow:0 10px 28px rgba(0,0,0,.08); }
    .cat-ico{
      width:44px; height:44px; border-radius:12px; display:grid; place-items:center;
      margin-right:.75rem; color:var(--brand); background:rgba(10,70,115,.08);
      font-size:1.25rem;
    }

    .cta-inline{ border:1px solid #eef0f3; border-radius:1rem; }

    .grid{ display:grid; gap:1rem; }
    @media (min-width:576px){ .grid{ grid-template-columns:repeat(2,1fr); } }
    @media (min-width:992px){ .grid{ grid-template-columns:repeat(3,1fr); } }

    .skel{ position:relative; overflow:hidden; background:#eef1f5; border-radius:.9rem; }
    .skel-line{ height:12px; border-radius:8px; background:#eef1f5; }
    .skel-lg{ height:18px; } .skel-rect{ aspect-ratio:16/9; }
    .skel-pill{ height:20px; width:56px; border-radius:999px; background:#e9edf3; }
    .skel::after{ content:""; position:absolute; inset:0; transform:translateX(-100%);
      background:linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.6) 50%, rgba(255,255,255,0) 100%);
      animation:skel 1.1s infinite;
    }
    @keyframes skel{ 100%{ transform:translateX(100%);} }

    .spot{
      display:flex; flex-direction:column; overflow:hidden;
      border:1px solid #e7ebf3; border-radius:1.1rem; background:#fff;
      box-shadow: var(--shadow);
      transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease;
    }
    .spot:hover{ transform: translateY(-3px); box-shadow: 0 12px 30px rgba(0,0,0,.10); border-color:#dde3ee; }
    .spot-media{ position:relative; aspect-ratio:16/9; background:#eef2f7; }
    .spot-media img{ width:100%; height:100%; object-fit:cover; display:block; }
    .ribbon{
      position:absolute; top:.75rem; left:.75rem; background: var(--brand-2); color:#2b2b2b; font-weight:700;
      font-size:.72rem; padding:.35rem .6rem; border-radius:.6rem; box-shadow:0 4px 14px rgba(0,0,0,.08);
    }
    .spot-body{ padding:.9rem .95rem 1rem; }
    .spot-title{ font-weight:700; color:#1f2630; }
    .spot-meta{ display:flex; gap:.4rem; flex-wrap:wrap; }
    .chip-price{ background:#f7faff; border-color:#d9e6ff; color:#345; }

    /* Acessibilidade: foco visível */
    a:focus, button:focus, input:focus{
      outline:2px solid color-mix(in srgb, var(--brand) 70%, white);
      outline-offset:2px;
    }

    .link-brand{ color:var(--brand); text-decoration:none; }
    .link-brand:hover{ text-decoration:underline; }

    .visually-hidden{
      position:absolute !important; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden;
      clip:rect(0,0,0,0); white-space:nowrap; border:0;
    }
  `]
})
export class HomeComponent implements OnInit {
  q = '';
  items = signal<PlaceCard[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  // título dinâmico “Destaques · N itens”
  highlightsTitle = computed(() =>
    `Destaques · ${this.items().length} ${this.items().length === 1 ? 'item' : 'itens'}`
  );

  constructor(private places: PlacesService, private seo: SeoService) {
    this.search();
    // mantém efeito para atualizar JSON-LD quando os destaques mudam
    effect(() => this.updateItemListJsonLd(this.items()));
  }

  async ngOnInit() {
    const origin = location.origin;
    this.seo.setMeta({
      title: 'Guia Lagoa Santa (GO) — Onde comer, onde ficar e o que visitar',
      description: 'Encontre restaurantes, pousadas e atrações em Lagoa Santa (GO). Guia local atualizado e gratuito.',
      image: `${origin}/assets/og-default.jpg`,
      url: origin + '/'
    });
    // JSON-LD do site + ação de busca
    this.seo.setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      'name': 'Guia Lagoa Santa (GO)',
      'url': origin + '/',
      'potentialAction': {
        '@type': 'SearchAction',
        'target': `${origin}/lugares?q={search_term}`,
        'query-input': 'required name=search_term'
      }
    });
  }

async search() {
  this.loading.set(true);
  this.error.set(null);
  try {
    // busca os destaques públicos já ordenados do backend
    const res: Place[] = await this.places.publicHighlights(9, 'lagoa-santa-go');

    // mapeia para PlaceCard (sem filtrar featured no cliente)
    const cards: PlaceCard[] = (res ?? []).map(p => this.placeToCard(p));
    this.items.set(cards);
  } catch (e: any) {
    console.error(e);
    this.error.set('Falha ao carregar');
  } finally {
    this.loading.set(false);
  }
}

 toPriceLevel(n?: number): 1 | 2 | 3 | 4 | undefined {
  if (n == null) return undefined;
  const v = Math.min(4, Math.max(1, Math.round(n)));
  return v as 1 | 2 | 3 | 4;
}

 ensureSlug(name: string, slug?: string) {
  if (slug) return slug;
  return name
    .toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

 placeToCard(p: Place): PlaceCard {
  return {
    id: p.id,
    slug: this.ensureSlug(p.name, p.slug),
    name: p.name,
    description: p.description,
    featured: !!p.featured,
    // se seu Place tiver category_slug em outro campo, mapeie aqui
    category_slug: (p as any).category_slug,
    price_level: this.toPriceLevel(p.price_level),
    cover_url: (p as any).cover_url,
  };
}

  quick(term: string) {
    this.q = term;
    this.search();
  }

  trackById = (_: number, p: PlaceCard) => p.id;

  priceLabel(level?: number) {
    return level === 1 ? '$' :
           level === 2 ? '$$' :
           level === 3 ? '$$$' :
           level === 4 ? '$$$$' : '—';
  }

  /** Cria JSON-LD ItemList para os destaques (SEO rico) */
  private updateItemListJsonLd(items: PlaceCard[]) {
    if (!items?.length) return;
    const origin = location.origin;
    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      'itemListElement': items.map((p, i) => ({
        '@type': 'ListItem',
        'position': i + 1,
        'url': `${origin}/lugares/${p.slug}`,
        'name': p.name
      }))
    };
    this.seo.setJsonLd(itemList);
  }
}
