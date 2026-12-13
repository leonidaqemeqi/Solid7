import { tContact } from '../../contact.i18n';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion';
import { accountPaths } from '../../../../core/config/site-paths';
import { ORGANIZATION } from '../../../../core/tokens/organization.token';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { SiteHeroComponent } from '../../../../shared/ui/site-hero/site-hero.component';
import { faq, mailtoLink, mapLink, subjects } from '../../data-access/contact.logic';

/** Public « Contact » page (reference 06), built on the organisation details in core/config. */
@Component({
  selector: 'b-contact-page',
  imports: [RouterLink, ReactiveFormsModule, Accordion, AccordionPanel, AccordionHeader, AccordionContent,
    AppIconComponent, SectionBadgeComponent, SiteHeroComponent],
  templateUrl: './contact-page.component.html',
  styleUrl: './contact-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactPageComponent {
  protected readonly tx = tContact;
  protected readonly org = inject(ORGANIZATION);
  protected get subjects() {
    return subjects();
  }
  protected get faq() {
    return faq();
  }
  protected readonly map = mapLink(this.org.city);
  protected readonly register = { path: accountPaths.register, query: { role: 'volunteer', returnUrl: accountPaths.missions } };
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    subject: new FormControl('', { nonNullable: true, validators: Validators.required }),
    message: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(500)] }),
  });
  protected readonly opened = signal(false);

  protected invalid(name: keyof typeof this.form.controls) {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  protected send() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    window.location.href = mailtoLink(this.org.email, this.form.getRawValue());
    this.opened.set(true);
  }

  protected again() {
    this.opened.set(false);
    this.form.reset();
  }
}
