import { tCore } from '../i18n';
import { sitePaths } from '../config/site-paths';
import { Router } from '@angular/router';
import { inject, Injectable, signal } from '@angular/core';
import { ORGANIZATION } from '../tokens/organization.token';
import type { SiteDialog } from '../models/site-navigation.model';
import type { DialogContent, DialogLink } from '../models/dialog-content.model';

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly router = inject(Router);
  private readonly organization = inject(ORGANIZATION);
  private readonly current = signal<DialogContent | null>(null);
  readonly content = this.current.asReadonly();

  open(content: DialogContent): void {
    this.current.set(content);
  }

  close(): void {
    this.current.set(null);
  }

  donate(need?: { title: string; area: string }): void {
    this.close();
    void this.router.navigate(['/donate'], {
      queryParams: need ? { collection: need.title + ' · ' + need.area } : {},
    });
  }

  show(id: SiteDialog): void {
    if (id === 'donate') return this.donate();
    // These three now have their own public pages (tasks 16–18).
    const pages: Partial<Record<SiteDialog, string>> = { volunteer: sitePaths.volunteering, news: sitePaths.news, contact: sitePaths.contact };
    if (pages[id]) {
      this.close();
      void this.router.navigateByUrl(pages[id]!);
      return;
    }
    const email = this.email(tCore('dialog.write'), tCore('dialog.contactSubject'));
    const entries: Record<SiteDialog, DialogContent> = {
      donate: {
        title: tCore('dialog.donateTitle'),
        text: tCore('dialog.donateText'),
        links: [this.email(tCore('dialog.prepareEmail'), tCore('dialog.donateSubject'))],
      },
      volunteer: {
        title: tCore('dialog.volTitle'),
        text: tCore('dialog.volText'),
        links: [this.email(tCore('dialog.volLink'), tCore('dialog.volSubject'))],
      },
      partner: {
        title: tCore('dialog.partnerTitle'),
        text: tCore('dialog.partnerText'),
        links: [this.email(tCore('dialog.partnerLink'), tCore('dialog.partnerSubject'))],
      },
      contact: {
        title: tCore('dialog.contactTitle'),
        text: this.organization.city,
        links: [email, { label: this.organization.phone, href: this.organization.phoneHref }],
      },
      news: {
        title: tCore('dialog.newsTitle'),
        text: tCore('dialog.newsText'),
        links: [{ label: tCore('dialog.seeNeeds'), section: 'needs' }],
      },
      privacy: {
        title: tCore('dialog.privacyTitle'),
        text: tCore('dialog.privacyText'),
        links: [email],
      },
      legal: {
        title: tCore('dialog.legalTitle'),
        text: tCore('dialog.legalText'),
        links: [email, { label: tCore('dialog.iconCredits'), href: 'icons/credits.html' }],
      },
      social: {
        title: tCore('dialog.socialTitle'),
        text: tCore('dialog.socialText'),
        links: [email],
      },
    };
    this.open(entries[id]);
  }

  private email(label: string, subject: string, message = ''): DialogLink {
    const body = message ? '&body=' + encodeURIComponent(message) : '';
    return {
      label,
      href: 'mailto:' + this.organization.email + '?subject=' + encodeURIComponent(subject) + body,
    };
  }
}
