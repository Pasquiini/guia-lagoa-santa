import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // garante que o AuthService inicializou (init() é chamado no AppComponent)
  if (auth.loadingProfile()) {
    // aguarda terminar (loop curto)
    await new Promise<void>(res => {
      const t = setInterval(() => {
        if (!auth.loadingProfile()) { clearInterval(t); res(); }
      }, 50);
    });
  }

  if (auth.isAdmin()) return true;

  // se logado mas não admin -> volta pra home
  if (auth.loggedIn()) return router.parseUrl('/');

  // se não logado -> manda pro /entrar com redirect
  const tree: UrlTree = router.createUrlTree(['/entrar'], { queryParams: { redirect: '/admin/pendentes' }});
  return tree;
};
