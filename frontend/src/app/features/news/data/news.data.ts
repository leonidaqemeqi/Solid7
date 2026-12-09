import { communityEvents } from '../../home/data/events.data';
import type { NewsItem } from '../data-access/news.logic';

/**
 * Demonstration articles (no editorial API yet, see task 17). Events are the homepage events,
 * so both pages always show the same dates.
 */
const articles: readonly NewsItem[] = [
  {
    slug: 'bilan-grande-collecte-torino',
    category: 'actions',
    date: '2024-12-16',
    title: 'Bilan de notre grande collecte solidaire à Torino',
    summary: 'Une semaine de mobilisation avec nos partenaires commerçants pour récupérer des denrées et les redistribuer aux familles.',
    image: 'images/produce.webp',
    body: [
      'Pendant une semaine, volontaires et commerçants partenaires se sont relayés pour récupérer les invendus encore consommables.',
      'Chaque lot a été trié dans nos points de retrait, puis remis aux foyers accompagnés par les centres sociaux du quartier.',
      'Les chiffres à jour de la collecte se trouvent dans le rapport d’impact de l’espace coordinateur.',
    ],
  },
  {
    slug: 'ils-s-engagent-avec-nous',
    category: 'temoignages',
    date: '2024-12-09',
    title: 'Ils s’engagent avec nous',
    summary: 'Des volontaires racontent leur première mission et ce qui les fait revenir chaque semaine.',
    image: 'images/team.webp',
    body: [
      '« Je pensais venir pour une matinée, je suis resté pour l’équipe », raconte un volontaire du point de Lingotto.',
      'Tri, accueil, transport : chacun choisit une mission adaptée à ses disponibilités depuis son espace bénévole.',
    ],
  },
  {
    slug: 'lutte-contre-le-gaspillage-nos-resultats',
    category: 'actions',
    date: '2024-12-02',
    title: 'Lutte contre le gaspillage : nos résultats',
    summary: 'Grâce à nos partenaires, nous donnons une seconde vie aux excédents alimentaires.',
    image: 'images/pantry.webp',
    body: [
      'Les excédents des boulangeries, primeurs et supermarchés partenaires sont collectés avant leur date limite.',
      'Le suivi en temps réel des stocks permet d’orienter chaque don vers le point de retrait qui en a besoin.',
    ],
  },
  {
    slug: 'cinq-gestes-anti-gaspillage',
    category: 'conseils',
    date: '2024-11-25',
    title: '5 gestes simples pour moins gaspiller à la maison',
    summary: 'Des astuces pratiques pour réduire le gaspillage alimentaire au quotidien.',
    image: 'images/harvest.jpg',
    body: [
      '1. Faire une liste avant les courses. 2. Ranger les produits les plus anciens devant. 3. Distinguer « à consommer jusqu’au » et « de préférence avant ».',
      '4. Congeler le pain et les restes en portions. 5. Cuisiner les fruits et légumes abîmés en soupes ou compotes.',
    ],
  },
  {
    slug: 'alimentation-durable',
    category: 'conseils',
    date: '2024-11-18',
    title: 'Alimentation durable : un impact pour tous',
    summary: 'Comment nos choix alimentaires peuvent contribuer à une société plus solidaire.',
    image: 'images/seedling.jpg',
    body: [
      'Chaque kilo d’aliments sauvé évite environ 2,5 kg de CO2e : c’est la valeur utilisée dans nos rapports d’impact.',
      'Acheter de saison, local et en juste quantité réduit à la fois le gaspillage et l’empreinte de nos repas.',
    ],
  },
];

export const newsItems: readonly NewsItem[] = [
  ...articles,
  ...communityEvents.map((e) => ({
    slug: 'evenement-' + e.date,
    category: 'evenements' as const,
    date: e.date,
    title: e.title,
    summary: e.summary,
    image: 'images/' + e.image,
    body: [e.summary, `${e.venue} · ${e.hours}.`],
    venue: e.venue,
    hours: e.hours,
  })),
];
