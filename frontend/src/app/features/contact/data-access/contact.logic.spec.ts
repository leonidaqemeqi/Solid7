import { tContact } from '../contact.i18n';
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { faq, mailtoLink, mapLink, subjects } from './contact.logic';

describe('contact', () => {
  it('builds an encoded e-mail draft with the sender in the body', () => {
    const link = mailtoLink('info@bubysolidale.it', { name: ' Ada ', email: 'ada@example.test', subject: subjects()[1], message: 'Bonjour & merci\n' });
    expect(link.startsWith('mailto:info@bubysolidale.it?subject=Proposer%20un%20don')).toBe(true);
    expect(decodeURIComponent(link.split('body=')[1])).toBe('Bonjour & merci\n\n— Ada (ada@example.test)');
  });
  it('links the city to OpenStreetMap and keeps four FAQ entries', () => {
    expect(mapLink('Torino, Italie')).toBe('https://www.openstreetmap.org/search?query=Torino%2C%20Italie');
    expect(faq().length).toBe(4);
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
