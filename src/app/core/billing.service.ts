import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.client.service';

export type BillingStatus = 'pending' | 'paid' | 'overdue';

export interface Subscription {
  id: string;
  place_id: string;
  plan_name: string;        // "Mensal"
  amount_cents: number;     // 3000 = R$30,00
  pix_key: string;          // chave pix exibida ao cliente
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Invoice {
  id: string;
  subscription_id: string;
  place_id: string;
  place_name?: string;      // opcional (join)
  due_date: string;         // YYYY-MM-DD
  amount_cents: number;
  status: BillingStatus;    // pending|paid|overdue
  payment_proof_url?: string;
  notes?: string;
  created_at?: string;
  paid_at?: string | null;
}

@Injectable({ providedIn: 'root' })
export class BillingService {
  constructor(private sb: SupabaseService) { }

  // -------- Invoices ----------
  async listInvoices(params?: { status?: BillingStatus | ''; q?: string; limit?: number; offset?: number }): Promise<Invoice[]> {
    const { status, q, limit = 200, offset = 0 } = params || {};
    // exemplo com join para trazer o nome do place
    let query = this.sb.client
      .from('invoices_view') // DICA: crie uma view com join para place_name, ver SQL abaixo
      .select('*')
      .order('due_date', { ascending: true })
      .range(offset, offset + limit - 1);

    if (status) query = query.eq('status', status);
    if (q) query = query.ilike('place_name', `%${q}%`);

    const { data, error } = await query;
    if (error) throw error;
    return (data as any[]) as Invoice[];
  }

  async createInvoice(payload: { subscription_id: string; due_date: string; amount_cents: number; notes?: string }): Promise<{ id: string }> {
    const { data, error } = await this.sb.client
      .from('invoices')
      .insert({
        subscription_id: payload.subscription_id,
        due_date: payload.due_date,
        amount_cents: payload.amount_cents,
        status: 'pending',
        notes: payload.notes ?? null
      })
      .select('id')
      .single();
    if (error) throw error;
    return data as { id: string };
  }

  async markInvoicePaid(id: string): Promise<void> {
    const { error } = await this.sb.client
      .from('invoices')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  }

  async markInvoiceOverdue(id: string): Promise<void> {
    const { error } = await this.sb.client
      .from('invoices')
      .update({ status: 'overdue' })
      .eq('id', id);
    if (error) throw error;
  }

  async attachProof(id: string, file: File): Promise<{ url: string }> {
    // bucket recomendado: 'billing'
    const clean = file.name.replace(/\s+/g, '-').toLowerCase();
    const path = `invoices/${id}/${Date.now()}_${clean}`;

    const { error: upErr } = await this.sb.client.storage.from('billing').upload(path, file, { upsert: false });
    if (upErr) throw upErr;

    const { data: pub } = this.sb.client.storage.from('billing').getPublicUrl(path);
    const publicUrl = pub.publicUrl;

    // salva URL na fatura
    const { error: updErr } = await this.sb.client
      .from('invoices')
      .update({ payment_proof_url: publicUrl })
      .eq('id', id);
    if (updErr) throw updErr;

    return { url: publicUrl };
  }

  async createSubscription(payload: { place_id: string; plan_name: string; amount_cents: number; pix_key: string; active?: boolean }): Promise<{ id: string }> {
    const { data, error } = await this.sb.client
      .from('subscriptions')
      .insert({
        place_id: payload.place_id,
        plan_name: payload.plan_name,
        amount_cents: payload.amount_cents,
        pix_key: payload.pix_key,
        active: payload.active ?? true
      })
      .select('id')
      .single();
    if (error) throw error;
    return data as { id: string };
  }

  async createMonthlyInvoice(subscription_id: string, due_date: string, amount_cents: number, notes?: string) {
    const { data, error } = await this.sb.client
      .rpc('create_monthly_invoice', {
        p_subscription_id: subscription_id,
        p_due_date: due_date,
        p_amount_cents: amount_cents,
        p_notes: notes ?? null
      });
    if (error) throw error;
    return data as string; // id da fatura criada/atualizada
  }

  async listSubscriptions() {
    const { data, error } = await this.sb.client
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  // KPIs do mês atual
  async adminKpis(): Promise<{
    paid_count: number; pending_count: number; overdue_count: number;
    paid_cents: number; active_subscriptions: number;
  }> {
    const { data, error } = await this.sb.client.rpc('admin_kpis');
    if (error) throw error;
    // rpc retorna array/row; normalizamos
    const row = Array.isArray(data) ? data[0] : data;
    return row || { paid_count: 0, pending_count: 0, overdue_count: 0, paid_cents: 0, active_subscriptions: 0 };
  }

  // Receita dos últimos 12 meses
  async adminRevenue12m(): Promise<Array<{ month: string; paid_cents: number }>> {
    const { data, error } = await this.sb.client.rpc('admin_revenue_12m');
    if (error) throw error;
    return (data || []).map((r: any) => ({ month: r.month, paid_cents: r.paid_cents }));
  }

}
