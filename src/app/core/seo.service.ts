import { Injectable, Inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
@Injectable({ providedIn: 'root' })
export class SeoService {
  constructor(private meta: Meta, private title: Title, @Inject(DOCUMENT) private doc: Document) {}

  setMeta(opts: { title: string; description?: string; image?: string; url?: string }) {
    const { title, description, image, url } = opts;
    this.title.setTitle(title);

    const set = (name: string, content?: string) => {
      if (!content) return;
      this.meta.updateTag({ name, content });
    };
    const setProp = (property: string, content?: string) => {
      if (!content) return;
      this.meta.updateTag({ property, content });
    };

    set('description', description);
    // Open Graph
    setProp('og:title', title);
    setProp('og:description', description);
    setProp('og:type', 'website');
    setProp('og:url', url);
    setProp('og:image', image);
    // Twitter
    set('twitter:card', image ? 'summary_large_image' : 'summary');
    set('twitter:title', title);
    set('twitter:description', description);
    set('twitter:image', image);

    // canonical
    if (url) this.setCanonical(url);
  }

  setCanonical(url: string) {
    let link: HTMLLinkElement | null = this.doc.querySelector('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  setJsonLd(json: object) {
    // remove existente
    const old = this.doc.head.querySelector('script[data-jsonld="1"]');
    if (old) old.remove();
    const script = this.doc.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-jsonld', '1');
    script.text = JSON.stringify(json);
    this.doc.head.appendChild(script);
  }
}
