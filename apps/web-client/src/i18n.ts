import i18n, { type BackendModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import { SERVER_ADDRESS, SERVER_VERSION } from './config/server';
import global_es from './locales/es/global.json';

const lazyLocales: BackendModule = {
  type: 'backend',
  init: () => {},
  read: (lng, ns, cb) => {
    const fileName = ns === 'translation' ? 'global' : ns;
    const normalizedLng = lng.split('-')[0];
    import(`./locales/${normalizedLng}/${fileName}.json`)
      .then((m) => cb(null, m.default))
      .catch((err: unknown) => {
        const error = err instanceof Error ? err : new Error(String(err));
        cb(error, undefined);
      });
  },
};

// eslint-disable-next-line import-x/no-named-as-default-member -- i18n default export instance exposes .use()
i18n
  .use(lazyLocales)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      es: { translation: global_es },
    },
    partialBundledLanguages: true,
    supportedLngs: ['es', 'en'],
    load: 'languageOnly',
    fallbackLng: 'es',
    detection: {
      order: ['querystring', 'localStorage'],
      lookupQuerystring: 'lang',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
      defaultVariables: { serverAddress: SERVER_ADDRESS, serverVersion: SERVER_VERSION },
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;
