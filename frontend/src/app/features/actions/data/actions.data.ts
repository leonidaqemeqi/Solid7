import type { IconName } from '../../../shared/ui/app-icon/icon-registry';
export interface SolidarityAction {
  category: string;
  icon: IconName;
  title: string;
  image: string;
  summary: string;
  detail: string;
}
export const actions: readonly SolidarityAction[] = [
  {
    category: 'Collecte',
    icon: 'transportation',
    title: 'Collecte des surplus',
    image: 'produce-card.webp',
    summary: 'Nous récupérons les aliments invendus des entreprises, commerces et producteurs.',
    detail:
      'Les partenaires signalent leurs surplus. Les bénévoles organisent une tournée pour les récupérer avant leur distribution.',
  },
  {
    category: 'Valorisation',
    icon: 'recycling',
    title: 'Gestion et valorisation',
    image: 'warehouse.jpg',
    summary: 'Nous trions, contrôlons et stockons les aliments pour garantir leur qualité.',
    detail:
      'À leur arrivée, les produits sont vérifiés puis rangés selon leurs conditions de conservation.',
  },
  {
    category: 'Distribution',
    icon: 'distribution',
    title: 'Distribution solidaire',
    image: 'distribution.webp',
    summary: 'Nous redistribuons les aliments aux personnes et familles dans le besoin.',
    detail:
      'Les colis sont préparés selon les disponibilités puis remis aux familles dans nos points de retrait.',
  },
  {
    category: 'Sensibilisation',
    icon: 'community',
    title: 'Lutte contre le gaspillage',
    image: 'workshop.jpg',
    summary: 'Nous organisons des ateliers pour une consommation plus responsable.',
    detail:
      'Nos ateliers proposent des gestes concrets pour conserver les aliments, cuisiner les restes et mieux prévoir ses achats.',
  },
  {
    category: 'Bénévolat',
    icon: 'volunteers',
    title: 'Mobilisation citoyenne',
    image: 'sunset-hero.webp',
    summary: 'Nous rassemblons des volontaires engagés au service de la solidarité.',
    detail:
      'Les volontaires participent aux collectes, au tri et à la préparation des colis selon leurs disponibilités.',
  },
  {
    category: 'Impact',
    icon: 'sustainability',
    title: 'Impact environnemental',
    image: 'seedling.jpg',
    summary: 'Nous réduisons les déchets alimentaires et les émissions de CO₂.',
    detail:
      'Suivre les quantités récupérées permet de mesurer les ressources préservées et de mieux organiser les prochaines collectes.',
  },
];
export const processSteps = [
  { icon: 'transportation', title: 'Collecter', text: 'les surplus' },
  { icon: 'search', title: 'Trier', text: 'et contrôler' },
  { icon: 'donation-boxes', title: 'Stocker', text: 'en toute sécurité' },
  { icon: 'community', title: 'Distribuer', text: 'aux bénéficiaires' },
  { icon: 'sustainability', title: 'Mesurer', text: 'notre impact' },
] satisfies { icon: IconName; title: string; text: string }[];
