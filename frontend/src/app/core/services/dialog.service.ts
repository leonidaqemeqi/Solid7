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
    const email = this.email('Écrire à Buby Solidale', 'Contact — Buby Solidale');
    const entries: Record<SiteDialog, DialogContent> = {
      donate: {
        title: 'Faire un don',
        text: 'Vous souhaitez donner des aliments ou du matériel ? Décrivez votre proposition et le lieu de collecte dans un e-mail.',
        links: [this.email('Préparer un e-mail', 'Proposition de don')],
      },
      volunteer: {
        title: 'Devenir volontaire',
        text: 'Parlez-nous des missions qui vous intéressent et de vos disponibilités à Torino. Le bouton ouvre un brouillon dans votre messagerie.',
        links: [this.email('Préparer ma candidature', 'Candidature bénévole')],
      },
      partner: {
        title: 'Devenir partenaire',
        text: 'Votre organisation souhaite donner des surplus ou soutenir nos collectes ? Présentez votre proposition à notre équipe.',
        links: [this.email('Proposer un partenariat', 'Proposition de partenariat')],
      },
      contact: {
        title: 'Contact',
        text: this.organization.city,
        links: [email, { label: this.organization.phone, href: this.organization.phoneHref }],
      },
      news: {
        title: 'Actualités',
        text: 'Les actualités seront publiées dans cette rubrique. Retrouvez les collectes présentées sur la page d’accueil.',
        links: [{ label: 'Voir les besoins actuels', section: 'needs' }],
      },
      privacy: {
        title: 'Politique de confidentialité',
        text: 'Ce site de démonstration ouvre les demandes dans votre messagerie. Pour toute question sur vos données, contactez Buby Solidale.',
        links: [email],
      },
      legal: {
        title: 'Mentions légales',
        text: 'Buby Solidale · Torino, Italie. Les chiffres et les besoins présentés sur ce site sont des exemples.',
        links: [email, { label: 'Crédits des icônes', href: 'icons/credits.html' }],
      },
      social: {
        title: 'Suivez-nous',
        text: 'Les profils officiels seront ajoutés ici dès qu’ils seront confirmés.',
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
