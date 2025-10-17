import { Injectable } from '@angular/core';
import type { Place } from '../shared/models';
import { SupabaseService } from './supabase.client.service';

@Injectable({ providedIn: 'root' })
export class PlacesService {
  constructor(private sb: SupabaseService) {}

  // Cache simples de city_id por slug
  private cityIdCache = new Map<string, string>();

  private async resolveCityIdBySlug(slug: string): Promise<string> {
    const key = (slug || '').trim().toLowerCase();
    if (!key) throw new Error('city_slug ausente.');
    const cached = this.cityIdCache.get(key);
    if (cached) return cached;

    const { data, error } = await this.sb.client
      .from('cities')
      .select('id')
      .eq('slug', key)
      .single();

    if (error) throw error;
    if (!data?.id) throw new Error(`Cidade não encontrada para slug: ${key}`);

    this.cityIdCache.set(key, data.id);
    return data.id;
  }

  async list(options: {
    q?: string | null;
    category_slug?: string | null;
    only_open_now?: boolean;
    accessible_only?: boolean;
  } = {}, citySlug = 'lagoa-santa-go') {
    const { q = null, category_slug = null, only_open_now = false, accessible_only = false } = options;
    const { data, error } = await this.sb.client
      .rpc('places_search', { city_slug: citySlug, q, category_slug, only_open_now, accessible_only });
    if (error) throw error;
    return data as Place[];
  }

  async detail(citySlug: string, placeSlug: string) {
    const { data, error } = await this.sb.client
      .rpc('place_detail', { city_slug: citySlug, place_slug: placeSlug });
    if (error) throw error;
    return data?.[0] as any;
  }

  async categories() {
    const { data, error } = await this.sb.client
      .from('categories').select('id,slug,name').order('name');
    if (error) throw error;
    return data;
  }

  async listPaged(params: {
  q?: string;
  category_slug?: string;
  only_open_now?: boolean;
  accessible_only?: boolean;
  limit?: number;
  offset?: number;
}) {
  const { q, category_slug, only_open_now, accessible_only, limit = 12, offset = 0 } = params;
  const { data, error } = await this.sb.client.rpc('places_search_paged', {
    p_city_slug: 'lagoa-santa-go',
    p_q: q ?? null,
    p_category_slug: category_slug ?? null,
    p_only_open_now: !!only_open_now,
    p_accessible_only: !!accessible_only,
    p_limit: limit,
    p_offset: offset
  });
  if (error) throw error;

  // mapeia capa -> URL pública
  const out = (data || []).map((p: any) => ({
    ...p,
    cover_url: p.cover_path ? this.getPublicUrl(p.cover_path) : undefined
  }));
  return out;
}


  async submitPlace(payload: {
    category_slug: string;
    name: string;
    description?: string;
    address?: string;
    phone?: string;
    whatsapp?: string;
    website?: string;
    instagram?: string;
  }) {
    const { data, error } = await this.sb.client.rpc('submit_place', {
      p_city_slug: 'lagoa-santa-go',
      p_category_slug: payload.category_slug || null,
      p_name: payload.name,
      p_description: payload.description || null,
      p_address: payload.address || null,
      p_phone: payload.phone || null,
      p_whatsapp: payload.whatsapp || null,
      p_website: payload.website || null,
      p_instagram: payload.instagram || null
    });
    if (error) throw error;
    return data as string; // UUID criado
  }

  async listPending(citySlug = 'lagoa-santa-go') {
    const cityIds = (await this.sb.client
      .from('cities').select('id').eq('slug', citySlug)).data?.map(c => c.id) || [];

    const { data, error } = await this.sb.client
      .from('places')
      .select('id, name, slug, description, status')
      .eq('status', 'pending')
      .in('city_id', cityIds);

    if (error) throw error;
    return data;
  }

  async updateStatus(placeId: string, status: 'approved' | 'rejected') {
    const { error } = await this.sb.client
      .from('places')
      .update({ status })
      .eq('id', placeId);
    if (error) throw error;
  }

  getPublicUrl(storagePath: string) {
    const { data } = this.sb.client.storage.from('places').getPublicUrl(storagePath);
    return data.publicUrl;
  }

  async listPhotos(placeId: string) {
    const { data, error } = await this.sb.client
      .from('place_photos')
      .select('id, storage_path, is_cover, created_at')
      .eq('place_id', placeId)
      .order('is_cover', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async uploadPhoto(placeId: string, file: File, makeCover = false) {
    const clean = file.name.replace(/\s+/g, '-').toLowerCase();
    const path = `${placeId}/${Date.now()}_${clean}`;

    const { error: upErr } = await this.sb.client.storage.from('places').upload(path, file, { upsert: false });
    if (upErr) throw upErr;

    const { error: insErr } = await this.sb.client
      .from('place_photos')
      .insert({ place_id: placeId, storage_path: path, is_cover: makeCover });
    if (insErr) throw insErr;

    if (makeCover) {
      await this.sb.client
        .from('place_photos')
        .update({ is_cover: false })
        .eq('place_id', placeId)
        .neq('storage_path', path);
      await this.sb.client
        .from('place_photos')
        .update({ is_cover: true })
        .eq('place_id', placeId)
        .eq('storage_path', path);
    }

    return path;
  }

  async deletePhoto(photoId: string) {
    const { data, error } = await this.sb.client
      .from('place_photos')
      .delete()
      .eq('id', photoId)
      .select('storage_path')
      .single();
    if (error) throw error;
    await this.sb.client.storage.from('places').remove([data.storage_path]);
  }

  toSlug(name: string) {
    return (name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  async adminList(params: { q?: string; status?: 'approved' | 'pending' | 'rejected' | 'draft' | '' }) {
    const { q, status } = params || {};
    let query = this.sb.client
      .from('places')
      .select('*')
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status);
    if (q) query = query.ilike('name', `%${q}%`);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async adminGetById(id: string) {
    const { data, error } = await this.sb.client.from('places').select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async adminSave(place: any) {
    const payload: any = { ...place };

    // slug do lugar
    if (!payload.slug && payload.name) payload.slug = this.toSlug(payload.name);

    // 🔹 GARANTIR city_slug (NOT NULL) e city_id (consistentes)
    if (!payload.city_slug) {
      payload.city_slug = (place.city_slug || 'lagoa-santa-go').toLowerCase();
    } else {
      payload.city_slug = String(payload.city_slug).toLowerCase();
    }
    payload.city_id = await this.resolveCityIdBySlug(payload.city_slug);

    // nunca envie null onde o schema não espera
    Object.keys(payload).forEach(k => payload[k] === null && delete payload[k]);

    if (payload.id) {
      const { data, error } = await this.sb.client
        .from('places')
        .update(payload)
        .eq('id', payload.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      const { data, error } = await this.sb.client
        .from('places')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  }

  async adminSetStatus(id: string, status: 'approved' | 'pending' | 'rejected' | 'draft') {
    const { error } = await this.sb.client.from('places').update({ status }).eq('id', id);
    if (error) throw error;
  }

  async adminToggleFeatured(id: string, featured: boolean) {
    const { error } = await this.sb.client.from('places').update({ featured }).eq('id', id);
    if (error) throw error;
  }

  async adminDelete(id: string) {
    const { error } = await this.sb.client.from('places').delete().eq('id', id);
    if (error) throw error;
  }

  async publicHighlights(limit = 9, citySlug = 'lagoa-santa-go') {
  // Busca os lugares + suas fotos
  const { data, error } = await this.sb.client
    .from('places')
    .select(`
      id, slug, name, description, featured, category_slug, price_level, created_at,
      place_photos(
        storage_path,
        is_cover,
        created_at
      )
    `) // <- nested select nas fotos
    .eq('city_slug', citySlug)
    .eq('status', 'approved')
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;

  // Mapeia a cover (se houver capa, usa ela; senão usa a 1ª foto; senão undefined)
  const withCover = (data || []).map((p: any) => {
    const photos = Array.isArray(p.place_photos) ? p.place_photos : [];
    const cover =
      photos.find((ph: any) => ph.is_cover) ||
      photos[0];

    const cover_url = cover ? this.getPublicUrl(cover.storage_path) : undefined;

    return {
      ...p,
      cover_url
    };
  });

  return withCover;
}
}
