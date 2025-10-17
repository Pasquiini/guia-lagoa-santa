import { Component, signal, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import * as L from 'leaflet';
import { PlacesService } from '../../../../core/places.service';
import { BlurUpDirective } from '../../../../shared/blur-up.directive';
import { toE164 } from '../../../../shared/whatsapp.util';

type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
const DAY_LABEL: Record<DayKey, string> = {
  mon: 'Segunda', tue: 'Terça', wed: 'Quarta', thu: 'Quinta', fri: 'Sexta', sat: 'Sábado', sun: 'Domingo'
};

@Component({
  standalone: true,
  selector: 'app-admin-place-edit',
  imports: [CommonModule, FormsModule, RouterModule, BlurUpDirective],
  styles: [`
    .nav-pills .nav-link { border-radius: 999px; }
    .chip {
      border:1px solid #e6e9ee; background:#fff; color:#3d4a5c;
      border-radius:999px; padding:.35rem .7rem; font-size:.85rem; cursor:pointer;
    }
    .chip.active { border-color: var(--brand); color: var(--brand); background: color-mix(in srgb, var(--brand) 10%, #fff); }
    .form-hint { color:#6b7480; font-size:.85rem; }
    .invalid { border-color:#dc3545 !important; }
  `],
  template: `
  <form #f="ngForm" (ngSubmit)="save(f)" novalidate>
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h1 class="h5 mb-0">Editar lugar</h1>
      <div class="d-flex flex-wrap gap-2 align-items-center">
        <span class="badge"
              [ngClass]="{
                'bg-success': model.status==='approved',
                'bg-warning text-dark': model.status==='pending',
                'bg-danger': model.status==='rejected',
                'bg-secondary': model.status==='draft'
              }">
          {{ model.status || 'draft' }}
        </span>

        <div class="input-group input-group-sm" style="width: 220px;">
          <span class="input-group-text">Status</span>
          <select class="form-select" [(ngModel)]="model.status" name="status">
            <option value="draft">Rascunho</option>
            <option value="pending">Pendente</option>
            <option value="approved">Aprovado</option>
            <option value="rejected">Reprovado</option>
          </select>
        </div>

        <div class="btn-group btn-group-sm">
          <button type="button" class="btn btn-outline-secondary" (click)="setStatus('pending')">Marcar pendente</button>
          <button type="button" class="btn btn-outline-success" (click)="setStatus('approved')">Publicar</button>
          <button type="button" class="btn btn-outline-danger" (click)="setStatus('rejected')">Reprovar</button>
        </div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-danger" type="button" *ngIf="model.id" (click)="delete()">Excluir</button>
        <button class="btn btn-primary" type="submit">Salvar</button>
      </div>
    </div>

    <!-- Abas -->
    <ul class="nav nav-pills gap-2 mb-3 flex-wrap">
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='dados'" (click)="tab='dados'">Dados</button></li>
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='contato'" (click)="tab='contato'">Contato</button></li>
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='mapa'" (click)="tab='mapa'">Localização</button></li>
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='servicos'" (click)="tab='servicos'">Serviços</button></li>
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='horarios'" (click)="tab='horarios'">Horários</button></li>
      <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab==='midia'" (click)="tab='midia'">Mídia</button></li>
    </ul>

    <div class="row g-3">
      <!-- COLUNA ESQUERDA -->
      <div class="col-lg-8">
        <!-- DADOS -->
        <div class="card p-3" *ngIf="tab==='dados'">
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label">Nome *</label>
              <input class="form-control" name="name" required [(ngModel)]="model.name" (blur)="touchSlug()"
                     [ngClass]="{'invalid': f.submitted && !model.name}">
            </div>
            <div class="col-md-4">
              <label class="form-label">Slug</label>
              <input class="form-control" [(ngModel)]="model.slug" name="slug">
              <div class="form-hint">URL: /lugares/{{ model.slug || '...' }}</div>
            </div>

            <div class="col-12">
              <label class="form-label">Descrição</label>
              <textarea class="form-control" rows="3" [(ngModel)]="model.description" name="description"></textarea>
            </div>

            <div class="col-md-4">
              <label class="form-label">Categoria (slug)</label>
              <input class="form-control" [(ngModel)]="model.category_slug" name="category_slug" placeholder="ex.: gastronomia">
            </div>

            <div class="col-md-4">
              <label class="form-label">Nível de preço</label>
              <select class="form-select" [(ngModel)]="model.price_level" name="price_level">
                <option [ngValue]="undefined">—</option>
                <option [ngValue]="1">$</option>
                <option [ngValue]="2">$$</option>
                <option [ngValue]="3">$$$</option>
                <option [ngValue]="4">$$$$</option>
              </select>
            </div>

            <div class="col-md-4 d-flex align-items-center">
              <div class="form-check mt-4">
                <input class="form-check-input" type="checkbox" [(ngModel)]="model.featured" name="featured" id="featured">
                <label class="form-check-label" for="featured">Destaque</label>
              </div>
            </div>

            <div class="col-12">
              <label class="form-label">Acessibilidade</label><br>
              <div class="form-check form-switch">
                <input class="form-check-input" type="checkbox" id="acc" [(ngModel)]="model.accessible" name="accessible">
                <label class="form-check-label" for="acc">Acessível</label>
              </div>
            </div>
          </div>
        </div>

        <!-- CONTATO -->
        <div class="card p-3" *ngIf="tab==='contato'">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label">Endereço</label>
              <input class="form-control" [(ngModel)]="model.address" name="address" placeholder="Rua..., Bairro...">
            </div>
            <div class="col-md-3">
              <label class="form-label">Telefone</label>
              <input class="form-control" [(ngModel)]="model.phone" name="phone">
            </div>
            <div class="col-md-3">
              <label class="form-label">WhatsApp</label>
              <input class="form-control" [(ngModel)]="whatsInput" name="whatsapp" placeholder="(62) 9 9999-9999" (blur)="normalizeWhats()">
              <div class="form-hint" *ngIf="model.whatsapp">Formatado: {{ model.whatsapp }}</div>
            </div>

            <div class="col-md-6">
              <label class="form-label">Instagram (usuário)</label>
              <input class="form-control" [(ngModel)]="instaInput" name="instagram" placeholder="@meunegocio" (blur)="normalizeInstagram()">
              <div class="form-hint" *ngIf="model.instagram">Perfil: instagram.com/{{ model.instagram }}</div>
            </div>
            <div class="col-md-6">
              <label class="form-label">Site</label>
              <input class="form-control" [(ngModel)]="siteInput" name="website" placeholder="https://..." (blur)="normalizeSite()">
              <div class="form-hint" *ngIf="model.website">{{ model.website }}</div>
            </div>
          </div>
        </div>

        <!-- LOCALIZAÇÃO -->
        <div class="card p-3" *ngIf="tab==='mapa'">
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label">Cole a URL do Google Maps (opcional)</label>
              <input class="form-control" [(ngModel)]="mapsUrlPaste" name="mapsUrlPaste" placeholder="https://maps.google.com/..." (blur)="parseMaps()">
              <div class="form-hint">Ao colar, tentamos extrair latitude, longitude e endereço.</div>
            </div>
            <div class="col-md-2">
              <label class="form-label">Latitude</label>
              <input type="number" step="any" class="form-control" [(ngModel)]="model.lat" name="lat" (change)="refreshMap()">
            </div>
            <div class="col-md-2">
              <label class="form-label">Longitude</label>
              <input type="number" step="any" class="form-control" [(ngModel)]="model.lng" name="lng" (change)="refreshMap()">
            </div>
          </div>
          <div class="mt-3">
            <div #mapContainer style="width:100%; height: 260px; border-radius: 12px; background:#eef2f6;"></div>
            <div class="small text-muted mt-2">Ajuste lat/lng e salve para atualizar o mapa.</div>
          </div>
        </div>

        <!-- SERVIÇOS -->
        <div class="card p-3" *ngIf="tab==='servicos'">
          <div class="form-hint mb-2">Clique para marcar/desmarcar. (Você pode salvar mesmo sem serviços)</div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="chip" [class.active]="hasService(s)" *ngFor="let s of servicesCatalog"
                    (click)="toggleService(s)">
              <i class="bi me-1" [ngClass]="serviceIcon(s)"></i>{{ serviceLabel(s) }}
            </button>
          </div>
        </div>

        <!-- HORÁRIOS -->
        <div class="card p-3" *ngIf="tab==='horarios'">
          <div class="row g-2">
            <div class="col-12 d-flex gap-2 flex-wrap">
              <button class="btn btn-outline-secondary btn-sm" type="button" (click)="presetMF_8_18()">Seg–Sex 08:00–18:00</button>
              <button class="btn btn-outline-secondary btn-sm" type="button" (click)="presetSat_9_13()">Sábado 09:00–13:00</button>
              <button class="btn btn-outline-secondary btn-sm" type="button" (click)="clearAll()">Limpar tudo</button>
            </div>
            <div class="col-12"><hr></div>

            <div class="col-12" *ngFor="let d of days">
              <div class="row g-2 align-items-center">
                <div class="col-12 col-md-3"><strong>{{ label(d) }}</strong></div>
                <div class="col-5 col-md-3">
                  <input class="form-control" type="time" [(ngModel)]="hoursForm[d].start" name="{{d}}_start">
                </div>
                <div class="col-5 col-md-3">
                  <input class="form-control" type="time" [(ngModel)]="hoursForm[d].end" name="{{d}}_end">
                </div>
                <div class="col-2 col-md-3">
                  <button type="button" class="btn btn-link text-danger p-0" (click)="clearDay(d)">Limpar</button>
                </div>
              </div>
            </div>
          </div>
          <div class="form-text mt-2">Salvará como JSON (compatível com o componente de exibição).</div>
        </div>

        <!-- MÍDIA -->
        <div class="card p-3" *ngIf="tab==='midia'">
          <div class="d-flex justify-content-between align-items-center mb-2" *ngIf="model.id">
            <strong>Galeria</strong>
            <div class="d-flex align-items-center gap-2">
              <input type="file" (change)="onFile($event)" />
              <div class="form-check">
                <input class="form-check-input" type="checkbox" id="coverCheck" [(ngModel)]="makeCover" name="makeCover">
                <label class="form-check-label" for="coverCheck">Definir como capa</label>
              </div>
              <button class="btn btn-primary btn-sm" type="button" (click)="upload()" [disabled]="!file || uploading">Enviar</button>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-2" *ngIf="model.id">
            <div class="position-relative" *ngFor="let ph of photos()">
              <img [src]="places.getPublicUrl(ph.storage_path)" style="width:160px;height:100px;object-fit:cover;border-radius:8px;">
              <span *ngIf="ph.is_cover" class="badge bg-warning text-dark position-absolute top-0 start-0 m-1">Capa</span>
              <button class="btn btn-sm btn-outline-danger position-absolute bottom-0 end-0 m-1" type="button" (click)="remove(ph.id)">Excluir</button>
            </div>
          </div>
          <div class="text-muted" *ngIf="!model.id">Salve primeiro para enviar fotos.</div>
        </div>
      </div>

      <!-- COLUNA DIREITA (preview simples) -->
      <div class="col-lg-4">
        <div class="card p-3">
          <div class="ratio ratio-16x9 ratio-cover mb-2">
            <img blurUp [src]="'https://picsum.photos/seed/' + (model.id || 1) + '/800/450'">
          </div>
          <div class="d-flex justify-content-between align-items-start">
            <h6 class="mb-1">{{ model.name || 'Nome do lugar' }}</h6>
            <span *ngIf="model.featured" class="badge badge-accent">Destaque</span>
          </div>
          <div class="small text-muted mb-2">{{ model.category_slug || 'categoria' }} • {{ priceLabel(model.price_level) }}</div>
          <div class="text-muted small">{{ model.description || 'Descrição breve...' }}</div>
        </div>
      </div>
    </div>
  </form>
  `
})
export class AdminPlaceEditComponent {
  tab: 'dados' | 'contato' | 'mapa' | 'servicos' | 'horarios' | 'midia' = 'dados';

  // Agora objeto plano (two-way binding funciona)
  model: any = { city_slug: 'lagoa-santa-go', status: 'draft' };
  photos = signal<{ id: string; storage_path: string; is_cover: boolean }[]>([]);

  // contato (inputs brutos para normalização)
  whatsInput = '';
  instaInput = '';
  siteInput = '';

  // localização
  mapsUrlPaste = '';
  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;
  private map: L.Map | null = null;

  // serviços
  servicesCatalog = [
    'wifi', 'accessible', 'parking', 'delivery', 'takeout', 'kids_friendly', 'pets_friendly',
    'air_conditioned', 'credit_card', 'vegetarian', 'breakfast', 'restaurant', 'bar', 'pool', 'spa', 'laundry', 'gym'
  ];

  // horários (um range simples por dia)
  days: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  hoursForm: Record<DayKey, { start: string, end: string }> = {
    mon: { start: '', end: '' }, tue: { start: '', end: '' }, wed: { start: '', end: '' },
    thu: { start: '', end: '' }, fri: { start: '', end: '' }, sat: { start: '', end: '' }, sun: { start: '', end: '' }
  };

  // mídia
  file: File | null = null;
  uploading = false;
  makeCover = false;

  constructor(private route: ActivatedRoute, private router: Router, public places: PlacesService) { }

  async ngOnInit() {
    const id = this.route.snapshot.params['id'];
    if (id && id !== 'novo') {
      const p = await this.places.adminGetById(id);
      this.model = p;
      // contato
      this.whatsInput = p.whatsapp || '';
      this.instaInput = p.instagram || '';
      this.siteInput = p.website || '';
      // fotos
      this.photos.set(await this.places.listPhotos(p.id));
      // horários -> para o form simples
      if (p.opening_hours) this.fromOpeningJson(p.opening_hours);
    }
    setTimeout(() => this.initMap(), 0);
  }

  // ====== Normalizadores ======
  normalizeWhats() {
    const n = toE164(this.whatsInput || '');
    if (n) this.model.whatsapp = n;
  }
  normalizeInstagram() {
    let u = (this.instaInput || '').trim();
    u = u.replace(/^@+/, ''); // remove @
    u = u.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
    this.model.instagram = u || undefined;
  }
  normalizeSite() {
    let s = (this.siteInput || '').trim();
    if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s;
    this.model.website = s || undefined;
  }

  // ====== Maps ======
  parseMaps() {
    const url = this.mapsUrlPaste || '';
    // tenta extrair @lat,lng do Google Maps
    const m = url.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (m) {
      this.model.lat = parseFloat(m[1]);
      this.model.lng = parseFloat(m[2]);
      this.refreshMap();
      return;
    }
    // tenta query ?q=lat,lng
    const q = url.match(/[?&]q=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (q) {
      this.model.lat = parseFloat(q[1]);
      this.model.lng = parseFloat(q[2]);
      this.refreshMap();
    }
  }

  initMap() {
    const d = this.model;
    if (!this.mapContainer) return;
    if (!(d?.lat && d?.lng)) return;

    const iconRetinaUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png';
    const iconUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
    const shadowUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';
    L.Marker.prototype.options.icon = L.icon({ iconRetinaUrl, iconUrl, shadowUrl, iconSize: [25, 41], iconAnchor: [12, 41] });

    this.map = L.map(this.mapContainer.nativeElement, { scrollWheelZoom: false }).setView([d.lat, d.lng], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(this.map);
    L.marker([d.lat, d.lng]).addTo(this.map).bindPopup(d.name || 'Local');
  }

  refreshMap() {
    if (this.map) { this.map.remove(); this.map = null; }
    this.initMap();
  }

  // ====== Serviços ======
  hasService(k: string) {
    const arr: string[] = this.model.services || [];
    return Array.isArray(arr) && arr.includes(k);
  }
  toggleService(k: string) {
    const arr: string[] = Array.isArray(this.model.services) ? [...this.model.services] : [];
    const i = arr.indexOf(k);
    if (i >= 0) arr.splice(i, 1); else arr.push(k);
    this.model.services = arr;
  }
  serviceIcon(key: string) {
    const map: Record<string, string> = {
      wifi: 'bi-wifi', accessible: 'bi-universal-access-circle', parking: 'bi-p-square',
      delivery: 'bi-truck', takeout: 'bi-bag-check', kids_friendly: 'bi-emoji-smile',
      pets_friendly: 'bi-paw', air_conditioned: 'bi-snow', credit_card: 'bi-credit-card',
      vegetarian: 'bi-egg-fried', breakfast: 'bi-cup-hot', restaurant: 'bi-restaurant',
      bar: 'bi-cup-straw', pool: 'bi-water', spa: 'bi-heart-pulse', laundry: 'bi-basket', gym: 'bi-activity'
    };
    return map[key] || 'bi-check-circle';
  }
  serviceLabel(key: string) {
    const map: Record<string, string> = {
      wifi: 'Wi-Fi', accessible: 'Acessível', parking: 'Estacionamento', delivery: 'Delivery',
      takeout: 'Para viagem', kids_friendly: 'Kids friendly', pets_friendly: 'Pet friendly',
      air_conditioned: 'Ar-condicionado', credit_card: 'Cartão', vegetarian: 'Vegetariano',
      breakfast: 'Café da manhã', restaurant: 'Restaurante', bar: 'Bar', pool: 'Piscina',
      spa: 'SPA', laundry: 'Lavanderia', gym: 'Academia'
    };
    return map[key] || key.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
  }

  // ====== Horários (form simples -> JSON compatível) ======
  label(d: DayKey) { return DAY_LABEL[d]; }
  presetMF_8_18() { (['mon', 'tue', 'wed', 'thu', 'fri'] as DayKey[]).forEach(k => this.hoursForm[k] = { start: '08:00', end: '18:00' }); }
  presetSat_9_13() { this.hoursForm.sat = { start: '09:00', end: '13:00' }; }
  clearDay(d: DayKey) { this.hoursForm[d] = { start: '', end: '' }; }
  clearAll() { this.days.forEach(d => this.clearDay(d)); }

  toOpeningJson() {
    const out: any = {};
    for (const d of this.days) {
      const { start, end } = this.hoursForm[d];
      if (start && end) out[d] = [[start, end]];
    }
    return Object.keys(out).length ? out : null;
  }
  fromOpeningJson(json: any) {
    try {
      for (const d of this.days) {
        const arr = json?.[d];
        if (Array.isArray(arr) && arr[0] && arr[0][0] && arr[0][1]) {
          this.hoursForm[d] = { start: arr[0][0], end: arr[0][1] };
        }
      }
    } catch { /* ignore */ }
  }

  // ====== Helpers ======
  touchSlug() {
    if (!this.model.slug && this.model.name) this.model.slug = this.places.toSlug(this.model.name);
  }
  priceLabel(n?: number) { return !n ? '—' : '$'.repeat(n); }

  // ====== Persistência ======
  async save(form: NgForm) {
    if (!this.model.name) {
      this.tab = 'dados';
      return;
    }
    // normalizar antes de salvar
    this.normalizeWhats();
    this.normalizeInstagram();
    this.normalizeSite();

    const payload = { ...this.model, opening_hours: this.toOpeningJson() };
    const saved = await this.places.adminSave(payload);
    this.model = saved;

    // se era "novo", redireciona para a página do item
    if (this.route.snapshot.params['id'] === 'novo') {
      this.router.navigate(['/admin/lugares', saved.id]);
    }
    alert('Salvo!');
  }

  async delete() {
    if (!this.model.id) return;
    if (!confirm('Excluir este lugar?')) return;
    await this.places.adminDelete(this.model.id);
    this.router.navigate(['/admin/lugares']);
  }

  onFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    this.file = (input.files && input.files[0]) ? input.files[0] : null;
  }
  async upload() {
    if (!this.model.id || !this.file) return;
    this.uploading = true;
    try {
      await this.places.uploadPhoto(this.model.id, this.file, this.makeCover);
      this.photos.set(await this.places.listPhotos(this.model.id));
      this.file = null; this.makeCover = false;
    } finally { this.uploading = false; }
  }
  async remove(photoId: string) {
    if (!confirm('Excluir esta foto?')) return;
    await this.places.deletePhoto(photoId);
    this.photos.set(this.photos().filter(p => p.id !== photoId));
  }

  async setStatus(s: 'approved' | 'pending' | 'rejected' | 'draft') {
    if (!this.model.id) {
      // se ainda não existe no banco, salva primeiro como rascunho e depois seta status
      const saved = await this.places.adminSave({ ...this.model, status: 'draft' });
      this.model = saved;
    }
    await this.places.adminSetStatus(this.model.id, s);
    this.model = { ...this.model, status: s };
    alert(`Status alterado para: ${s}`);
  }
}
