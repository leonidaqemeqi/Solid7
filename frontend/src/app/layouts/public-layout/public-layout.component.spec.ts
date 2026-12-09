import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { PublicLayoutComponent } from './public-layout.component';

describe('Buby Solidale shell', () => {
  it('renders the primary navigation and the French skip link', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(PublicLayoutComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('nav[aria-label="Navigation principale"]')?.textContent).toContain(
      'Actualités',
    );
    expect(element.querySelector('.skip')?.getAttribute('href')).toBe('#content');
  });
});
