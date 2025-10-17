import { Component, signal, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';

import { PlacesService } from '../../../../core/places.service';
import { AuthService } from '../../../../core/auth.service';
import { BlurUpDirective } from '../../../../shared/blur-up.directive';
import { waLink } from '../../../../shared/whatsapp.util';
import { SeoService } from '../../../../core/seo.service';
import { OpeningHoursComponent } from '../../../../shared/opening-hours/opening-hours.component';
import { isOpenNow } from '../../../../time.utils';

@Component({
  selector: 'app-place-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, BlurUpDirective, OpeningHoursComponent],
  template: `
  <a routerLink="/lugares" class="btn btn-link p-0 mb-3">← Voltar</a>

  <!-- Skeleton enquanto carrega -->
  <ng-container *ngIf="!data(); else loaded">
    <div class="card overflow-hidden">
      <div class="skel skel-rect"></div>
      <div class="card-body">
        <div class="skel-line skel-lg mb-2"></div>
        <div class="skel-line mb-2" style="width:85%"></div>
        <div class="skel-line" style="width:60%"></div>
      </div>
    </div>
  </ng-container>

  <ng-template #loaded>
    <div class="card overflow-hidden">
      <!-- Galeria / Capa -->
      <ng-container *ngIf="photos().length > 0; else cover">
        <div class="ratio ratio-21x9 ratio-cover">
          <div class="carousel slide w-100 h-100" [attr.id]="'carousel-'+data().id" data-bs-ride="false">
            <div class="carousel-inner h-100">
              <div class="carousel-item h-100" [class.active]="i===0" *ngFor="let ph of photos(); let i = index">
                <img class="d-block w-100 h-100" [src]="places.getPublicUrl(ph.storage_path)" alt="Foto {{i+1}}" style="object-fit: cover;">
              </div>
            </div>
            <button class="carousel-control-prev" type="button" [attr.data-bs-target]="'#carousel-'+data().id" data-bs-slide="prev">
              <span class="carousel-control-prev-icon"></span>
            </button>
            <button class="carousel-control-next" type="button" [attr.data-bs-target]="'#carousel-'+data().id" data-bs-slide="next">
              <span class="carousel-control-next-icon"></span>
            </button>
          </div>
        </div>
      </ng-container>
      <ng-template #cover>
        <div class="ratio ratio-21x9 ratio-cover">
          <img src="https://picsum.photos/seed/{{data().id}}/1200/600" alt="{{data().name}}" />
        </div>
      </ng-template>

      <div class="card-body">
        <!-- Título + Badges -->
        <div class="d-flex flex-column flex-md-row gap-2 justify-content-between align-items-start mb-2">
          <h1 class="h4 mb-0">{{ data().name }}</h1>
          <div class="d-flex gap-2">
            <span *ngIf="isOpen()" class="badge bg-success rounded">Aberto agora</span>
            <span *ngIf="!isOpen()" class="badge bg-secondary rounded">Fechado</span>
            <span *ngIf="data().featured" class="badge badge-accent">Destaque</span>
          </div>
        </div>

        <!-- Ações rápidas (WhatsApp / Site / Insta) -->
        <div class="d-flex flex-wrap gap-2 mb-3">
          <a *ngIf="waUrl()" class="btn btn-accent" [href]="waUrl()" target="_blank" rel="noopener">
            <i class="bi bi-whatsapp me-1"></i> Falar no WhatsApp
          </a>
          <a *ngIf="data().website" class="btn btn-outline-primary" [href]="data().website" target="_blank" rel="noopener">
            <i class="bi bi-link-45deg me-1"></i> Site oficial
          </a>
          <a *ngIf="data().instagram" class="btn btn-outline-primary" [href]="'https://instagram.com/' + data().instagram" target="_blank" rel="noopener">
            <i class="bi bi-instagram me-1"></i> Instagram
          </a>
          <a *ngIf="mapsUrl()" class="btn btn-outline-primary" [href]="mapsUrl()" target="_blank" rel="noopener">
  <i class="bi bi-geo-alt me-1"></i> Como chegar
</a>
        </div>

        <p class="text-muted">{{ data().description || 'Sem descrição' }}</p>
<div class="mb-3" *ngIf="services().length">
  <div class="card p-3">
    <div class="d-flex align-items-center gap-2 mb-2">
      <i class="bi bi-stars"></i>
      <strong>Serviços oferecidos</strong>
    </div>
    <div class="d-flex flex-wrap gap-2">
      <span class="service-chip" *ngFor="let s of services()">
        <i class="bi me-1" [ngClass]="serviceIcon(s)"></i>{{ serviceLabel(s) }}
      </span>
    </div>
  </div>
</div>
        <!-- Horários bonitos -->
        <div class="mb-3" *ngIf="data()?.opening_hours">
          <app-opening-hours [hours]="data()?.opening_hours"></app-opening-hours>
        </div>

        <!-- Info em list-group -->
        <div class="row g-3 mb-3">
          <div class="col-md-6">
            <div class="list-group small">
              <div class="list-group-item" *ngIf="data().address"><i class="bi bi-geo me-2"></i>{{ data().address }}</div>
              <div class="list-group-item" *ngIf="data().phone"><i class="bi bi-telephone me-2"></i>{{ data().phone }}</div>
              <a class="list-group-item" *ngIf="waUrl()" [href]="waUrl()" target="_blank" rel="noopener">
                <i class="bi bi-whatsapp me-2"></i>{{ data().whatsapp }}
              </a>
            </div>
          </div>
        </div>

        <!-- Admin: upload/galeria mini -->
        <div *ngIf="auth.isAdmin()" class="card p-3 mb-3">
          <div class="d-flex flex-column flex-md-row align-items-md-end gap-2">
            <div>
              <label class="form-label">Enviar foto (JPEG/PNG)</label>
              <input class="form-control" type="file" (change)="onFile($event)" />
            </div>
            <div class="form-check ms-md-3">
              <input class="form-check-input" type="checkbox" id="coverCheck" [(ngModel)]="makeCover">
              <label class="form-check-label" for="coverCheck">Definir como capa</label>
            </div>
            <button class="btn btn-primary ms-md-auto" (click)="upload()" [disabled]="!file || uploading">Enviar</button>
          </div>
          <div class="small text-muted mt-2" *ngIf="uploading">Subindo imagem...</div>
        </div>

        <div *ngIf="auth.isAdmin() && photos().length" class="card p-2 mb-3">
          <div class="d-flex flex-wrap gap-2">
            <div class="position-relative" *ngFor="let ph of photos()">
              <img [src]="places.getPublicUrl(ph.storage_path)" style="width:140px;height:90px;object-fit:cover;border-radius:8px;">
              <span *ngIf="ph.is_cover" class="badge badge-accent position-absolute top-0 start-0 m-1">Capa</span>
              <button class="btn btn-sm btn-outline-danger position-absolute bottom-0 end-0 m-1"
                      (click)="remove(ph.id)">Excluir</button>
            </div>
          </div>
        </div>

        <!-- Mapa -->
        <div class="row g-3 mt-2">
          <div class="col-12">
            <div class="card p-2">
              <div #mapContainer style="width:100%; height: 320px; border-radius: 12px;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </ng-template>
  `,
  styles: [`
  .service-chip{
    border:1px solid #e6e9ee; background:#fff; color:#3d4a5c;
    border-radius:999px; padding:.35rem .7rem; font-size:.85rem;
  }
  .service-chip .bi{ font-size:.95em; }
`]
})
export class PlaceDetailComponent implements AfterViewInit {
  data = signal<any | null>(null);
  photos = signal<{ id: string; storage_path: string; is_cover: boolean }[]>([]);

  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;
  private map: L.Map | null = null;

  makeCover = false;
  file: File | null = null;
  uploading = false;

  constructor(
    private route: ActivatedRoute,
    public places: PlacesService,
    public auth: AuthService,
    private seo: SeoService
  ) { }

  isOpen(): boolean { return isOpenNow(this.data()?.opening_hours as any); }

  waUrl(): string | null {
    const d = this.data();
    if (!d?.whatsapp) return null;
    const msg = `Olá! Vi *${d.name}* no Guia Lagoa Santa (GO) e gostaria de mais informações.`;
    return waLink(d.whatsapp, msg) || null;
  }

  async ngOnInit() {
    const slug = this.route.snapshot.params['slug'];
    const place = await this.places.detail('lagoa-santa-go', slug);
    this.data.set(place);
    if (place?.id) this.photos.set(await this.places.listPhotos(place.id));

    // Mapa
    setTimeout(() => this.initMap(), 0);

    // SEO
    const origin = location.origin;
    const url = `${origin}/lugares/${slug}`;
    const cover = this.photos().find(p => p.is_cover) || this.photos()[0];
    const image = cover ? this.places.getPublicUrl(cover.storage_path) : `https://picsum.photos/seed/${place.id}/1200/630`;
    this.seo.setMeta({
      title: `${place.name} — Guia Lagoa Santa (GO)`,
      description: place.description || 'Lugar em Lagoa Santa (GO).',
      image, url
    });
    const jsonLd: any = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      'name': place.name,
      'url': url,
      'image': image,
      'address': place.address ? { '@type': 'PostalAddress', 'streetAddress': place.address } : undefined,
      'telephone': place.phone || undefined,
      'sameAs': [
        place.website || undefined,
        place.instagram ? `https://instagram.com/${place.instagram}` : undefined
      ].filter(Boolean),
      'geo': (place.lat && place.lng) ? { '@type': 'GeoCoordinates', 'latitude': place.lat, 'longitude': place.lng } : undefined
    };
    this.seo.setJsonLd(jsonLd);
  }

  ngAfterViewInit() { this.initMap(); }

  private initMap() {
    if (this.map || !this.mapContainer) return;
    const d = this.data();
    if (!d?.lat || !d?.lng) return;

    const iconRetinaUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png';
    const iconUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
    const shadowUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';
    L.Marker.prototype.options.icon = L.icon({ iconRetinaUrl, iconUrl, shadowUrl, iconSize: [25, 41], iconAnchor: [12, 41] });

    this.map = L.map(this.mapContainer.nativeElement, { scrollWheelZoom: false }).setView([d.lat, d.lng], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(this.map);
    L.marker([d.lat, d.lng]).addTo(this.map).bindPopup(d.name);
  }

  onFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    this.file = (input.files && input.files[0]) ? input.files[0] : null;
  }

  async upload() {
    if (!this.data()?.id || !this.file) return;
    this.uploading = true;
    try {
      await this.places.uploadPhoto(this.data().id, this.file, this.makeCover);
      this.photos.set(await this.places.listPhotos(this.data().id));
      this.file = null; this.makeCover = false;
    } catch (e) {
      console.error(e);
      alert('Erro ao enviar foto.');
    } finally {
      this.uploading = false;
    }
  }

  async remove(photoId: string) {
    if (!confirm('Excluir esta foto?')) return;
    await this.places.deletePhoto(photoId);
    this.photos.set(this.photos().filter(p => p.id !== photoId));
  }

  mapsUrl(): string | null {
    const d = this.data();
    if (!d) return null;

    // Preferimos coordenadas (mais preciso)
    if (d.lat && d.lng) {
      // Link de rota: abre navegação até o ponto
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.lat + ',' + d.lng)}`;
    }

    // Fallback: endereço texto
    if (d.address) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.address)}`;
    }
    return null;
  }

  /** Normaliza serviços/amenities vindos do backend
   * Aceita data().services (string[] ou jsonb[]),
   * ou data().amenities, ou flags booleanas (wifi, accessible, parking...).
   */
  services(): string[] {
    const d = this.data();
    if (!d) return [];

    // 1) Vetor explícito
    const raw = (d.services || d.amenities) as any;
    let list: string[] = [];
    if (Array.isArray(raw)) {
      list = raw.map((x: any) => (typeof x === 'string' ? x : String(x?.key || x?.name || ''))).filter(Boolean);
    }

    // 2) Flags booleanas comuns (mescla)
    const flags: Record<string, boolean> = {
      wifi: !!d.wifi,
      accessible: !!d.accessible,
      parking: !!d.parking,
      delivery: !!d.delivery,
      takeout: !!d.takeout,
      kids_friendly: !!d.kids_friendly,
      pets_friendly: !!d.pets_friendly,
      air_conditioned: !!d.air_conditioned,
      credit_card: !!d.credit_card,
      vegetarian: !!d.vegetarian,
    };
    for (const k of Object.keys(flags)) if (flags[k]) list.push(k);

    // 3) normaliza/unique
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '_');
    const set = new Set(list.map(norm));
    return Array.from(set);
  }

  serviceIcon(key: string): string {
    // mapeamento para Bootstrap Icons
    const map: Record<string, string> = {
      wifi: 'bi-wifi',
      accessible: 'bi-universal-access-circle',
      parking: 'bi-p-square',
      delivery: 'bi-truck',
      takeout: 'bi-bag-check',
      kids_friendly: 'bi-emoji-smile',
      pets_friendly: 'bi-paw',
      air_conditioned: 'bi-snow',
      credit_card: 'bi-credit-card',
      vegetarian: 'bi-egg-fried',
      breakfast: 'bi-cup-hot',
      restaurant: 'bi-restaurant',
      bar: 'bi-cup-straw',
      pool: 'bi-water',
      spa: 'bi-heart-pulse',
      laundry: 'bi-basket',
      gym: 'bi-activity',
      beach: 'bi-umbrella',
    };
    return map[key] || 'bi-check-circle';
  }

  serviceLabel(key: string): string {
    const map: Record<string, string> = {
      wifi: 'Wi-Fi',
      accessible: 'Acessível',
      parking: 'Estacionamento',
      delivery: 'Delivery',
      takeout: 'Para viagem',
      kids_friendly: 'Kids friendly',
      pets_friendly: 'Pet friendly',
      air_conditioned: 'Ar-condicionado',
      credit_card: 'Cartão',
      vegetarian: 'Vegetariano',
      breakfast: 'Café da manhã',
      restaurant: 'Restaurante',
      bar: 'Bar',
      pool: 'Piscina',
      spa: 'SPA',
      laundry: 'Lavanderia',
      gym: 'Academia',
      beach: 'Praia',
    };
    // Default: transforma "algo_exemplo" → "Algo exemplo"
    return map[key] || key.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
  }

  ngOnDestroy() { if (this.map) { this.map.remove(); this.map = null; } }
}
