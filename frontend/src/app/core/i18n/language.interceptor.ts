import type { HttpInterceptorFn } from '@angular/common/http';
import { activeLang } from './i18n.state';

/** Tell the API which language the person reads, so server messages can follow it (backend support to come). */
export const languageInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.headers.has('Accept-Language') ? req : req.clone({ setHeaders: { 'Accept-Language': activeLang() } }));
