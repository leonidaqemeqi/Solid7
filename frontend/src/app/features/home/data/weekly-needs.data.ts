import type { Need } from '../models/food-need.model';

// Demonstration needs from the supplied reference.
export const weeklyNeeds = [
  {
    title: 'Frutta e verdura',
    area: 'Torino Nord',
    description: 'Fruits et légumes frais',
    icon: 'vegetables',
    image: { src: 'produce-card', width: 1080, height: 360, focus: '45% 88%' },
    current: 350,
    target: 500,
    unit: 'kg',
  },
  {
    title: 'Pasta, riso e legumi',
    area: 'Torino Centro',
    description: 'Pâtes, riz et légumineuses',
    icon: 'pasta',
    image: { src: 'pantry-card', width: 1080, height: 360, focus: '20% 93%' },
    current: 120,
    target: 400,
    unit: 'kg',
  },
  {
    title: 'Latte e derivati',
    area: 'Torino Sud',
    description: 'Lait et produits laitiers',
    icon: 'dairy-products',
    image: { src: 'dairy-card', width: 1080, height: 540, focus: '52% 85%' },
    current: 150,
    target: 200,
    unit: 'kg',
  },
  {
    title: 'Prodotti per l’igiene',
    area: 'Torino Ovest',
    description: 'Produits d’hygiène',
    icon: 'hygiene-products',
    image: { src: 'hygiene-card', width: 1080, height: 360, focus: '78% 92%' },
    current: 80,
    target: 200,
    unit: 'unità',
  },
] satisfies readonly Need[];
