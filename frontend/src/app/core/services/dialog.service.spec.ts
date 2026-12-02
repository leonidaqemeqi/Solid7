import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { expect, it, vi } from 'vitest';
import { DialogService } from './dialog.service';

it('opens the donation form with collection context', () => {
  const navigate = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { navigate } }] });
  TestBed.inject(DialogService).donate({ title: 'Frutta e verdura', area: 'Torino Nord' });
  expect(navigate).toHaveBeenCalledWith(['/faire-un-don'], {
    queryParams: { collecte: 'Frutta e verdura · Torino Nord' },
  });
});
