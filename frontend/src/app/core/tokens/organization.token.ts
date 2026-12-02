import { InjectionToken } from '@angular/core';
import { organizationConfig } from '../config/organization.config';
import type { OrganizationConfig } from '../models/organization.model';

export const ORGANIZATION = new InjectionToken<OrganizationConfig>(
  'Buby Solidale contact details',
  {
    providedIn: 'root',
    factory: () => organizationConfig,
  },
);
