import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { centerCrop, centerSquare, photoProblem } from './profile-photo.logic';

describe('profile photo', () => {
  it('keeps the centred square of the picture', () => {
    expect(centerSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
    expect(centerSquare(300, 500)).toEqual({ x: 0, y: 100, side: 300 });
    expect(centerSquare(200, 200)).toEqual({ x: 0, y: 0, side: 200 });
  });

  it('keeps the centred 3:1 band for covers', () => {
    expect(centerCrop(1200, 900, 3)).toEqual({ x: 0, y: 250, w: 1200, h: 400 });
    expect(centerCrop(3000, 500, 3)).toEqual({ x: 750, y: 0, w: 1500, h: 500 });
  });

  it('refuses other formats and huge files', () => {
    expect(photoProblem({ type: 'image/png', size: 1000 })).toBe('');
    expect(photoProblem({ type: 'image/gif', size: 1000 })).toContain('JPEG');
    expect(photoProblem({ type: 'image/jpeg', size: 20 * 1024 * 1024 })).toContain('15 Mo');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
