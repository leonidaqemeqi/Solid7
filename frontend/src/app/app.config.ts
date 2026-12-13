import { providePrimeNG } from 'primeng/config';
import { bubyPreset } from './core/config/prime-theme';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { I18nService } from './core/i18n/i18n.service';
import { I18nTitleStrategy } from './core/i18n/i18n-title.strategy';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { languageInterceptor } from './core/i18n/language.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    providePrimeNG({theme:{preset:bubyPreset,options:{darkModeSelector:false}}}),
    provideHttpClient(withInterceptors([languageInterceptor])),
    // Start the language service at boot: <html lang>, PrimeNG texts and the tab title follow the chosen language.
    provideAppInitializer(() => void inject(I18nService)),
    { provide: TitleStrategy, useClass: I18nTitleStrategy },
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withViewTransitions(),
    ),
  ],
};
