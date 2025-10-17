import { Component, Input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

type Range = [string, string];
export type OpeningHours = Partial<Record<'sun'|'mon'|'tue'|'wed'|'thu'|'fri'|'sat', Range[]>>;

const DAY_LABEL: Record<string,string> = {
  sun: 'Domingo', mon: 'Segunda', tue: 'Terça', wed: 'Quarta', thu: 'Quinta', fri: 'Sexta', sat: 'Sábado'
};

@Component({
  selector: 'app-opening-hours',
  standalone: true,
  imports: [CommonModule],
  styles: [`
    .oh-card { border-radius: var(--radius); box-shadow: var(--shadow); }
    .oh-row { display:flex; justify-content:space-between; align-items:center; padding:.5rem .75rem; border-bottom:1px solid #eef0f3; }
    .oh-row:last-child { border-bottom:0; }
    .oh-day { font-weight:600; color:#3d4a5c; }
    .oh-time { color:#5a687a; }
    .oh-badge { background: var(--brand-2); color:#10321a; border-radius:999px; padding:.1rem .5rem; font-size:.75rem; }
    .oh-today { background: color-mix(in srgb, var(--brand) 6%, #fff); }
    .oh-closed { color:#9aa7b3; font-style: italic; }
  `],
  template: `
    <div class="card oh-card">
      <div class="card-header bg-white d-flex align-items-center gap-2">
        <i class="bi bi-clock"></i> <strong>Horários de funcionamento</strong>
      </div>

      <div class="card-body p-0">
        <div *ngFor="let d of daysOrder; let i = index"
             class="oh-row" [class.oh-today]="d === todayKey()">
          <div class="oh-day">
            {{ label(d) }}
            <span *ngIf="d===todayKey()" class="oh-badge ms-2">Hoje</span>
          </div>

          <div class="oh-time" *ngIf="hours?.[d]?.length; else fechado">
            <ng-container *ngFor="let r of hours?.[d]; let last = last">
              {{ r[0] }}–{{ r[1] }}<span *ngIf="!last">, </span>
            </ng-container>
          </div>

          <ng-template #fechado>
            <span class="oh-closed">Fechado</span>
          </ng-template>
        </div>
      </div>
    </div>
  `
})
export class OpeningHoursComponent {
  @Input() hours: OpeningHours | null = null;

  daysOrder: Array<keyof OpeningHours> = ['mon','tue','wed','thu','fri','sat','sun'];

  todayKey = computed<keyof OpeningHours>(() => {
    const map: Array<keyof OpeningHours> = ['sun','mon','tue','wed','thu','fri','sat'];
    return map[new Date().getDay()];
  });

  label(key: string) { return DAY_LABEL[key] || key; }
}
