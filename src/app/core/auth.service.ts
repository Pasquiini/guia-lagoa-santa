import { Injectable, signal, computed } from '@angular/core';
import { SupabaseService } from './supabase.client.service';

type Profile = { id: string; display_name?: string; role?: string } | null;

@Injectable({ providedIn: 'root' })
export class AuthService {
  // estado
  session = signal<any | null>(null);
  profile = signal<Profile>(null);
  loadingProfile = signal(false);

  // derivado
  loggedIn = computed(() => !!this.session());

  // guarda a assinatura para não registrar múltiplas vezes
  private unsubAuth?: () => void;

  constructor(private sb: SupabaseService) {}

  // chame isso 1x no AppComponent (ngOnInit)
  async init() {
    try {
      // 1) sessão atual
      const { data, error } = await this.sb.client.auth.getSession();
      if (error) console.warn('getSession error:', error);
      this.session.set(data?.session ?? null);

      // 2) carrega perfil (se houver sessão)
      await this.refreshProfile();

      // 3) registrar listener apenas 1 vez
      if (this.unsubAuth) this.unsubAuth(); // evita duplicar
      const { data: sub } = this.sb.client.auth.onAuthStateChange((_e, s) => {
        // nunca dar await aqui para não travar lock
        this.session.set(s);

        // Se deslogou, limpe rápido
        if (!s) {
          this.profile.set(null);
          this.loadingProfile.set(false);
          return;
        }

        // Agende a atualização do perfil fora do callback (sem await)
        // microtask é melhor que setTimeout 0
        queueMicrotask(() => { void this.refreshProfile(); });
      });

      this.unsubAuth = () => sub.subscription.unsubscribe();
    } catch (e) {
      console.error('Auth init error:', e);
      this.loadingProfile.set(false);
    }
  }

  async refreshProfile() {
    // timeout de segurança (evita spinner eterno)
    const SAFE_TIMEOUT_MS = 4000;
    this.loadingProfile.set(true);
    let timeoutId: any;
    try {
      timeoutId = setTimeout(() => this.loadingProfile.set(false), SAFE_TIMEOUT_MS);

      const uid = this.session()?.user?.id;
      if (!uid) { this.profile.set(null); return; }

      // usa RPC que devolve seu perfil (ajuste conforme seu SQL)
      const { data, error } = await this.sb.client.rpc('get_my_profile');
      if (error) {
        console.warn('get_my_profile error:', error);
        this.profile.set(null);
        return;
      }
      this.profile.set((Array.isArray(data) ? data[0] : data) ?? null);
    } catch (e) {
      console.error('refreshProfile error:', e);
      this.profile.set(null);
    } finally {
      clearTimeout(timeoutId);
      this.loadingProfile.set(false);
    }
  }

  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    // Opcional: adiante o load de perfil sem aguardar o onAuthStateChange
    // (não usar await aqui para não travar UI)
    queueMicrotask(() => { void this.refreshProfile(); });
    return data?.session ?? null;
  }

  async signOut() {
    try {
      await this.sb.client.auth.signOut();
    } finally {
      this.profile.set(null);
      this.session.set(null);
      this.loadingProfile.set(false);
    }
  }

  isAdmin() { return this.profile()?.role === 'admin'; }
}
