window.addEventListener('unhandledrejection', (e) => {
  const msg = String(e?.reason?.message || e?.reason || '');
  if (msg.includes('NavigatorLockAcquireTimeoutError') || msg.includes('LockManager')) {
    e.preventDefault(); // silencia apenas esse aviso interno do lock
  }
});
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
