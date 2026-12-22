import { TFunction } from 'i18next';
import { Donor } from './DonorFormModal';

const profileTexts = (profile: string, es: TFunction, en: TFunction) => ({
  description: es(`donors.profiles.${profile}`),
  description_en: en(`donors.profiles.${profile}`),
});

/** Takes both languages because the saved list keeps both, whichever one the panel is in. */
export const getDefaultDonors = (es: TFunction, en: TFunction): Donor[] => [
  {
    id: '1',
    name: 'Killu Bysmali',
    skinUrl: '/skins/killu.png?v=fixed',
    ...profileTexts('killu', es, en),
    ranks: ['killu'],
  },
  {
    id: '2',
    name: 'Neroferno Ultranix',
    skinUrl: 'https://minotar.net/skin/344af588-8a7e-4053-9f03-92d68d96b86c',
    ...profileTexts('neroferno', es, en),
    ranks: ['neroferno'],
  },
  {
    id: '3',
    name: 'Lawchihuahua',
    skinUrl: '/skins/law.png',
    ...profileTexts('law', es, en),
    ranks: ['fundador'],
  },
  {
    id: '4',
    name: 'pixiesixer',
    skinUrl: 'https://minotar.net/skin/b47ee72ad3474abe9a081ab32f47153a',
    ...profileTexts('pixie', es, en),
    ranks: ['fundador'],
  },
  {
    id: '5',
    name: 'Zeta',
    skinUrl: '/skins/zeta.png',
    ...profileTexts('zeta', es, en),
    ranks: ['fundador'],
  },
  {
    id: '6',
    name: 'SendPles',
    skinUrl: 'https://minotar.net/skin/5bec40ab-e459-474b-b96c-21ee1eae7d29',
    ...profileTexts('sendples', es, en),
    ranks: ['fundador'],
  },
  {
    id: '7',
    name: 'ZenXeone',
    skinUrl: 'https://minotar.net/skin/eacfb70c-c83a-4e0b-8465-ee4b0b86e041',
    ...profileTexts('zen', es, en),
    ranks: ['donador'],
  },
  {
    id: '8',
    name: 'Churly',
    skinUrl: '/skins/churly.png',
    ...profileTexts('churly', es, en),
    ranks: ['donador', 'developer'],
  },
  {
    id: '9',
    name: 'Nana Fubuki',
    skinUrl: '/skins/nana-fubuki.png',
    ...profileTexts('nana', es, en),
    ranks: ['donador'],
  },
];
