import { defineDictionary, translator } from '../../core/i18n';

const card = (title: string, text: string, p1: string, p2: string, p3: string) => ({ title, text, p1, p2, p3 });

export const demoText = defineDictionary(
  {
    eyebrow: 'Spazio demo',
    title: 'Scopri Buby Solidale dall’interno',
    intro: 'Scegli un ruolo: entri nel suo spazio con un account dimostrativo e dati fittizi.',
    signedIn: 'Sei connesso come {name} ({role}). Scegliere un ruolo sostituisce questa sessione.',
    loadError: 'Impossibile caricare lo spazio demo.',
    disabled: 'Lo spazio demo è disattivato su questo server',
    useOwn: 'Accedi con il tuo account.',
    login: 'Accedi',
    demoAccount: 'Account dimostrativo',
    enterAs: 'Entra come {role}',
    noAccount: 'Nessun account dimostrativo per questo ruolo.',
    enterError: 'Accesso dimostrativo impossibile. Riprova.',
    donor: card('Donatore', 'Proponi una donazione e seguila fino alle famiglie.', 'Donare più prodotti insieme', 'Seguire ogni donazione', 'Il mio impatto in pasti e CO2e'),
    volunteer: card('Volontario', 'Prenota una missione e ritrova le tue ore verificate.', 'Missioni aperte vicino a te', 'Le mie prenotazioni', 'Storico e ore'),
    coordinator: card('Coordinatore', 'Accetta le donazioni, gestisci le scorte e organizza i turni.', 'Pannello in tempo reale', 'Scorte e scadenze', 'Distribuzioni e report'),
  },
  {
    en: {
      eyebrow: 'Demo space',
      title: 'Discover Buby Solidale from the inside',
      intro: 'Choose a role: you enter its space with a demo account and made-up data.',
      signedIn: 'You are signed in as {name} ({role}). Choosing a role replaces this session.',
      loadError: 'Could not load the demo space.',
      disabled: 'The demo space is turned off on this server',
      useOwn: 'Sign in with your own account.',
      login: 'Sign in',
      demoAccount: 'Demo account',
      enterAs: 'Enter as {role}',
      noAccount: 'No demo account for this role.',
      enterError: 'Demo sign-in failed. Try again.',
      donor: card('Donor', 'Offer a donation and follow it all the way to families.', 'Donate several products at once', 'Track every donation', 'My impact in meals and CO2e'),
      volunteer: card('Volunteer', 'Book a mission and find your verified hours.', 'Open missions near you', 'My bookings', 'History and hours'),
      coordinator: card('Coordinator', 'Accept donations, manage stock and plan the teams.', 'Live dashboard', 'Stock and expiry dates', 'Distributions and report'),
    },
    fr: {
      eyebrow: 'Espace démo',
      title: 'Découvrez Buby Solidale de l’intérieur',
      intro: 'Choisissez un rôle : vous entrez dans son espace avec un compte de démonstration et des données fictives.',
      signedIn: 'Vous êtes connecté en tant que {name} ({role}). Choisir un rôle remplace cette session.',
      loadError: 'Impossible de charger l’espace démo.',
      disabled: 'L’espace démo est désactivé sur ce serveur',
      useOwn: 'Connectez-vous avec votre propre compte.',
      login: 'Se connecter',
      demoAccount: 'Compte de démonstration',
      enterAs: 'Entrer comme {role}',
      noAccount: 'Aucun compte de démonstration pour ce rôle.',
      enterError: 'Connexion de démonstration impossible. Réessayez.',
      donor: card('Donateur', 'Proposez un don et suivez-le jusqu’aux familles.', 'Faire un don en plusieurs produits', 'Suivi de chaque don', 'Mon impact en repas et CO2e'),
      volunteer: card('Bénévole', 'Réservez une mission et retrouvez vos heures vérifiées.', 'Missions ouvertes près de chez vous', 'Mes réservations', 'Historique et heures'),
      coordinator: card('Coordinateur', 'Acceptez les dons, gérez les stocks et planifiez les équipes.', 'Tableau de bord en direct', 'Stocks et péremptions', 'Distributions et rapport'),
    },
  },
);

export const tDemo = translator(demoText);
