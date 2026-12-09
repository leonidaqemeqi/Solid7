import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

import { canonicalUrl } from './app/core/config/legacy-url';
const canonical = canonicalUrl(new URL(location.href));
if(canonical !== location.pathname + location.search + location.hash) history.replaceState(history.state,'',canonical);

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
