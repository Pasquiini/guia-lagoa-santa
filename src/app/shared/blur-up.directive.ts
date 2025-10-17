import { Directive, ElementRef, HostBinding, HostListener, Input } from '@angular/core';

@Directive({ selector: 'img[blurUp]' })
export class BlurUpDirective {
  @Input() blurUp: boolean | string = true;
  @HostBinding('style.filter') filter = 'blur(12px) saturate(120%)';
  @HostBinding('style.transition') transition = 'filter .35s ease';

  constructor(private el: ElementRef<HTMLImageElement>) {
    // se já vier cacheada
    queueMicrotask(() => { if (this.el.nativeElement.complete) this.onLoad(); });
  }

  @HostListener('load') onLoad() {
    if (this.blurUp) { this.filter = 'blur(0) saturate(100%)'; }
  }

  @HostListener('error') onError() {
    this.filter = 'none';
  }
}
