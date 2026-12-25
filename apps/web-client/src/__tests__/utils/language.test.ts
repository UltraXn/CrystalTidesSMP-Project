import { describe, expect, it } from 'vitest';
import { createSuggestionPayloadSchema, hasOffensiveLanguage } from '@crystaltides/shared';

describe('hasOffensiveLanguage', () => {
  it.each([
    'el staff es una mierda',
    'Son unos IDIOTAS',
    'eres un imbécil',
    'idiota',
    'qué coño pasa',
    'admin culiao',
    'hdp',
    'this is bullshit',
    'fucking lag',
    'puuuuta lag',
    'put4 lag',
    'm1erda!!',
    '$hit server',
    'sh!t server',
    'p u t a',
    'eres p.u.t.a',
    'pu\u200bta',
    'El_Puto',
    'puta123',
  ])('stops "%s"', (text) => {
    expect(hasOffensiveLanguage(text)).toBe(true);
  });

  it.each([
    'Mi computadora va lenta con el mod',
    'Un cono de luz sobre el faro',
    'El disputado torneo de reputación',
    'Más recetas con pollo y un vergel',
    'Viaje a Niger y Nigeria',
    'Calcular el cálculo de la ruta',
    'Una maraca como instrumento',
    'Scunthorpe, assassin y shiitake',
    'Subir de 4 a 5 bloques en la 1.21.1',
    'La perra que domestiqué, el lobo negro y la zorra',
    'El evento salió retrasado, weón',
    'a b c d e f',
    '',
  ])('lets "%s" through', (text) => {
    expect(hasOffensiveLanguage(text)).toBe(false);
  });
});

describe('createSuggestionPayloadSchema', () => {
  const valid = { nickname: 'Steve', type: 'General', message: 'Añadir un puerto con barcos' };

  it('accepts a clean suggestion', () => {
    expect(createSuggestionPayloadSchema.safeParse(valid).success).toBe(true);
  });

  it.each(['nickname', 'message'] as const)('refuses an offensive %s', (field) => {
    const result = createSuggestionPayloadSchema.safeParse({
      ...valid,
      [field]: 'puta mierda de lag',
    });
    expect(result.error?.issues).toMatchObject([{ code: 'custom', path: [field] }]);
  });
});
