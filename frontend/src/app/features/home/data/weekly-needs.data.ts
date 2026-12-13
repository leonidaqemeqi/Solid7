import { tHome } from '../home.i18n';
import type { Need } from '../models/food-need.model';

// Demonstration needs from the supplied reference.
export const weeklyNeeds = [
  {
    title: 'Frutta e verdura',
    area: 'Torino Nord',
    get description() { return tHome('wn.fruit'); },
    categories: ['Frutta e Verdura'],
    icon: 'vegetables',
    image: { src: 'produce-card', width: 1080, height: 360, focus: '45% 88%' },
    current: 350,
    target: 500,
    unit: 'kg',
  },
  {
    title: 'Pasta, riso e legumi',
    area: 'Torino Centro',
    get description() { return tHome('wn.pasta'); },
    categories: ['Pasta e Cereali', 'Scatolame e Legumi'],
    icon: 'pasta',
    image: { src: 'pantry-card', width: 1080, height: 360, focus: '20% 93%' },
    current: 120,
    target: 400,
    unit: 'kg',
  },
  {
    title: 'Latte e derivati',
    area: 'Torino Sud',
    get description() { return tHome('wn.dairy'); },
    categories: ['Latticini e Formaggi'],
    icon: 'dairy-products',
    image: { src: 'dairy-card', width: 1080, height: 540, focus: '52% 85%' },
    current: 150,
    target: 200,
    unit: 'kg',
  },
  {
    title: 'Prodotti per l’igiene',
    area: 'Torino Ovest',
    get description() { return tHome('wn.hygiene'); },
    categories: ['Beni Prima Necessità (Igiene)'],
    icon: 'hygiene-products',
    image: { src: 'hygiene-card', width: 1080, height: 360, focus: '78% 92%' },
    current: 80,
    target: 200,
    unit: 'unità',
  },
] satisfies readonly (Need & { categories: string[] })[];
