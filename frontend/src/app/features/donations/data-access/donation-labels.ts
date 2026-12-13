import { tDonations } from '../donations.i18n';
/** French labels for the stored `deperibilita` values. Pure data, safe to import from logic files. */
export const storageLabels: Record<string, string> = {
  get 'Alta (Fresco)'() { return tDonations('sto.fresh'); },
  get Immediata() { return tDonations('sto.now'); },
  get 'Lunga Conservazione'() { return tDonations('sto.long'); },
  get 'Media Conservazione'() { return tDonations('sto.medium'); },
  get 'Non Deperibile'() { return tDonations('sto.none'); },
};
