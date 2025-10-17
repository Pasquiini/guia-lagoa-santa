// src/app/core/supabase.client.service.ts
import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

// Singleton em nível de módulo (evita múltiplas instâncias em HMR/rotas/guards)
let _singletonClient: SupabaseClient | null = null;

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private _client: SupabaseClient;

  constructor() {
    if (!_singletonClient) {
      _singletonClient = createClient(
        environment.supabaseUrl,
        environment.supabaseAnonKey,
        {
          auth: {
            // 🔑 chave de armazenamento própria da sua app (evita lock com "sb-...-auth-token")
            storageKey: 'gls-auth-v1',
            persistSession: true,
            autoRefreshToken: true,
            // se você NÃO usa OAuth (Google, etc.) com redirecionamento,
            // desligar isso evita uma tentativa extra de leitura de sessão logo ao carregar
            detectSessionInUrl: false,
          },
        }
      );
    }
    this._client = _singletonClient;
  }

  get client(): SupabaseClient {
    return this._client;
  }
}
