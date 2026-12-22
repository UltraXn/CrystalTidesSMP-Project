import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { getDefaultDonors } from '@/components/Admin/Donors/defaultDonors';
import english from '@/locales/en/global.json';
import spanish from '@/locales/es/global.json';

afterEach(async () => {
  await i18n.changeLanguage('es');
});

describe('getDefaultDonors', () => {
  it.each(['es', 'en'])('saves both languages when the panel is in "%s"', async (language) => {
    await i18n.changeLanguage(language);
    await i18n.loadLanguages('en');

    const [killu] = getDefaultDonors(i18n.getFixedT('es'), i18n.getFixedT('en'));

    expect(killu.description).toBe(spanish.donors.profiles.killu);
    expect(killu.description_en).toBe(english.donors.profiles.killu);
  });
});
