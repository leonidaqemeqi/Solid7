import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ORGANIZATION } from '../tokens/organization.token';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  it('prepares an email with the selected collection and location', () => {
    const dialogs = TestBed.inject(DialogService);
    const organization = TestBed.inject(ORGANIZATION);
    dialogs.donate({ title: 'Frutta e verdura', area: 'Torino Nord' });
    const details = dialogs.content();
    const email = new URL(details?.links?.[0]?.href ?? '');

    expect(details?.title).toBe('Contribuer à la collecte');
    expect(email.pathname).toBe(organization.email);
    expect(email.searchParams.get('subject')).toContain('Frutta e verdura');
    expect(email.searchParams.get('body')).toContain('Torino Nord');
    dialogs.close();
    expect(dialogs.content()).toBeNull();
  });
});
