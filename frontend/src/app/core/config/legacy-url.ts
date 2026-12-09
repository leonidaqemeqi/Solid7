// Normalize bookmarked URLs before Angular matches its first route.
const paths: Record<string, string> = {
  '/a-propos': '/about',
  '/nos-actions': '/actions',
  '/connexion': '/login',
  '/inscription': '/register',
  '/coordinateur': '/coordinator',
  '/coordinateur/dons': '/coordinator/donations',
  '/faire-un-don': '/donate',
  '/benevole': '/volunteer',
  '/benevole/missions': '/volunteer/missions',
  '/benevole/reservations': '/volunteer/bookings',
  '/benevole/impact': '/volunteer/impact',
  '/profil': '/profile',
};
const anchors: Record<string, string> = {
  accueil: 'home',
  besoins: 'needs',
  participer: 'get-involved',
  evenements: 'events',
  parametres: 'settings',
  contenu: 'content',
};
export function canonicalUrl(url: URL, nested = true): string {
  const path = url.pathname.replace(/\/$/, '');
  if (Object.hasOwn(paths, path)) url.pathname = paths[path];
  const fragment = url.hash.slice(1);
  if (Object.hasOwn(anchors, fragment)) url.hash = anchors[fragment];
  for (const [old, key] of [
    ['collecte', 'collection'],
    ['retour', 'returnUrl'],
  ]) {
    if (url.searchParams.has(old)) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, url.searchParams.get(old)!);
      url.searchParams.delete(old);
    }
  }
  const back = url.searchParams.get('returnUrl');
  if (nested && back?.startsWith('/') && !back.startsWith('//')) {
    const destination = new URL(back, url);
    if (destination.origin === url.origin)
      url.searchParams.set('returnUrl', canonicalUrl(destination, false));
  }
  return url.pathname + url.search + url.hash;
}
