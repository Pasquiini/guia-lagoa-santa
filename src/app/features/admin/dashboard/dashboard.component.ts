import { CommonModule } from '@angular/common';
import { Component, signal, computed } from '@angular/core';
import { BillingService } from '../../../core/billing.service';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  imports: [CommonModule],
  template: `
  <section class="admin-hero mb-3">
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
      <div>
        <h1 class="h5 m-0">Dashboard</h1>
        <small class="text-muted">Panorama de assinaturas e faturas (mês atual).</small>
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-secondary btn-sm" (click)="reload()" [disabled]="loading()">Recarregar</button>
      </div>
    </div>
  </section>

  <div *ngIf="errorMsg()" class="alert alert-danger py-2 px-3">{{ errorMsg() }}</div>

  <!-- KPIs -->
  <div class="row g-3">
    <div class="col-12 col-md-6 col-lg-3">
      <div class="kcard glass">
        <div class="klabel">Recebido no mês</div>
        <div class="kvalue">R$ {{ (kpis().paid_cents/100) | number:'1.2-2' }}</div>
        <div class="khint">Faturas pagas</div>
      </div>
    </div>
    <div class="col-12 col-md-6 col-lg-3">
      <div class="kcard glass">
        <div class="klabel">Pagas</div>
        <div class="kvalue text-success">{{ kpis().paid_count }}</div>
        <div class="khint">Faturas no mês</div>
      </div>
    </div>
    <div class="col-12 col-md-6 col-lg-3">
      <div class="kcard glass">
        <div class="klabel">Pendentes</div>
        <div class="kvalue text-warning">{{ kpis().pending_count }}</div>
        <div class="khint">A vencer</div>
      </div>
    </div>
    <div class="col-12 col-md-6 col-lg-3">
      <div class="kcard glass">
        <div class="klabel">Atrasadas</div>
        <div class="kvalue text-danger">{{ kpis().overdue_count }}</div>
        <div class="khint">Cobrança necessária</div>
      </div>
    </div>
  </div>

  <!-- Assinaturas ativas -->
  <div class="glass p-3 mt-3 d-flex align-items-center justify-content-between">
    <div class="d-flex align-items-center gap-2">
      <i class="bi bi-people" aria-hidden="true"></i>
      <div>
        <div class="fw-semibold">Assinaturas ativas</div>
        <div class="text-muted small">Negócios com plano vigente</div>
      </div>
    </div>
    <div class="display-6 m-0">{{ kpis().active_subscriptions }}</div>
  </div>

  <!-- Chart receita 12 meses -->
  <div class="glass p-3 mt-3">
    <div class="d-flex align-items-center justify-content-between mb-2">
      <div class="fw-semibold">Receita recebida — últimos 12 meses</div>
      <small class="text-muted">Somente faturas pagas</small>
    </div>
    <div class="chart-wrap">
      <svg [attr.viewBox]="'0 0 ' + (series().length*barStep + pad*2) + ' ' + height" role="img" aria-label="Gráfico de barras de receita 12 meses">
        <!-- eixo -->
        <line [attr.x1]="0" [attr.y1]="height-20" [attr.x2]="series().length*barStep + pad*2" [attr.y2]="height-20" class="axis"/>
        <!-- barras -->
        <g *ngFor="let d of series(); index as i">
          <rect class="bar"
            [attr.x]="pad + i*barStep + (barStep-barWidth)/2"
            [attr.y]="y(d.paid_cents)"
            [attr.width]="barWidth"
            [attr.height]="height-20 - y(d.paid_cents)">
          </rect>
          <text class="tick" [attr.x]="pad + i*barStep + barStep/2" [attr.y]="height-4" text-anchor="middle">
            {{ monthLabel(d.month) }}
          </text>
        </g>
      </svg>
    </div>
    <div class="text-muted small mt-2">Total 12m: R$ {{ (sum12m()/100) | number:'1.2-2' }}</div>
  </div>
  `,
  styles: [`
    :root{ --brand:#0A4673; --radius:1rem; }
    .admin-hero{ border:1px solid #eef0f3; border-radius: calc(var(--radius) + .25rem);
      background: radial-gradient(60% 60% at 100% 0%, rgba(246,231,28,.20), transparent 60%),
                  linear-gradient(180deg,#f7f9ff 0%, #eef2f9 100%); padding:.9rem 1rem; }
    .glass{ background:#fff; border:1px solid #eef0f3; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
    .kcard{ padding: .9rem 1rem; }
    .klabel{ font-size:.9rem; color:#6b7280; }
    .kvalue{ font-size:1.5rem; font-weight:700; }
    .khint{ font-size:.8rem; color:#9aa3af; }
    .chart-wrap{ width:100%; overflow-x:auto; }
    svg{ width:100%; height:auto; display:block; }
    .axis{ stroke:#e5e7eb; stroke-width:1; }
    .bar{ fill: color-mix(in srgb, var(--brand) 65%, white); rx:4; }
    .bar:hover{ fill: color-mix(in srgb, var(--brand) 80%, white); }
    .tick{ fill:#6b7280; font-size:.72rem; }
  `]
})
export class DashboardComponent {
  constructor(private billing: BillingService) {}

  loading = signal(false);
  errorMsg = signal<string|null>(null);
  kpis = signal({ paid_count:0, pending_count:0, overdue_count:0, paid_cents:0, active_subscriptions:0 });
  series = signal<Array<{ month: string; paid_cents: number }>>([]);

  // chart props
  height = 180;
  pad = 16;
  barStep = 44;
  barWidth = 24;

  async ngOnInit(){ await this.reload(); }

  async reload(){
    this.loading.set(true); this.errorMsg.set(null);
    try{
      const [k, s] = await Promise.all([
        this.billing.adminKpis(),
        this.billing.adminRevenue12m()
      ]);
      this.kpis.set(k);
      this.series.set(s);
    } catch(e:any){
      this.errorMsg.set(e?.message || 'Falha ao carregar dashboard.');
    } finally { this.loading.set(false); }
  }

  // escala Y simples (0..max)
  y = (v:number) => {
    const max = Math.max(1, ...this.series().map(d => d.paid_cents));
    const top = 12; // margem superior
    const chartH = this.height - 20 - top; // 20px eixo x
    const norm = v / max;
    return top + (1 - norm) * chartH;
  };

  monthLabel(isoDate: string){
    // iso yyyy-mm-01 → mm/yy
    const d = new Date(isoDate);
    const mm = String(d.getMonth()+1).padStart(2,'0');
    const yy = String(d.getFullYear()).slice(-2);
    return `${mm}/${yy}`;
  }

  sum12m = computed(() => this.series().reduce((acc, d) => acc + (d.paid_cents||0), 0));
}
