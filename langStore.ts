let currentLang: 'ru' | 'sah' = 'sah';
const listeners: Array<(l: 'ru' | 'sah') => void> = [];

export const getLang = () => currentLang;

export const setGlobalLang = (newLang: 'ru' | 'sah') => {
  currentLang = newLang;
  listeners.forEach((fn) => fn(newLang));
};

export const subscribeLang = (fn: (l: 'ru' | 'sah') => void) => {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx > -1) listeners.splice(idx, 1);
  };
};
