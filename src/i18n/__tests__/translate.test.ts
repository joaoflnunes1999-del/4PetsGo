import { convertDates, translate } from '../translate';

const dict = {
  'Profil': 'Perfil',
  'Garde': 'Estadia',
  'Encore {0} Paw Points pour atteindre {1}.': 'Faltam {0} Paw Points para chegar a {1}.',
  '{0} jour{1}': '{0} dia{1?s:}',
  'Propriétaire · {0} animal': 'Dono · {0} animal',
  'Propriétaire · {0} animaux': 'Dono · {0} animais',
  'Envoyer à {0} Pet Sitter{1}': 'Enviar a {0} Pet Sitter{1?s:}',
  '{0} ne propose pas « {1} », le service que vous recherchez.': '{0} não oferece «{1}», o serviço que procura.',
  'Photo de {0}': 'Fotografia de {0}',
  'Photo {0}': 'Fotografia {0}',
  'Prêt pour une nouvelle aventure ?': 'Pronto para uma nova aventura?',
  '({0} avis)': '({0} {0|avaliação|avaliações})',
  '{0} mission{1} réalisée{2}{3}': '{0} miss{1?ões:ão} realizada{2?s:}{3}',
  '· encore {0} Paw Points avant {1}': '· faltam {0} Paw Points para {1}',
};

describe('translate', () => {
  it('keeps French as is and translates exact sentences, keeping outer spaces', () => {
    expect(translate('Profil', 'fr', dict)).toBe('Profil');
    expect(translate(' Profil ', 'pt', dict)).toBe(' Perfil ');
    expect(translate('Inès', 'pt', dict)).toBe('Inès');
    expect(translate('Prêt pour une nouvelle aventure ?', 'pt', dict)).toBe('Pronto para uma nova aventura?');
  });

  it('fills patterns, plural choices and translated values', () => {
    expect(translate('Encore 200 Paw Points pour atteindre Explorer.', 'pt', dict)).toBe('Faltam 200 Paw Points para chegar a Explorer.');
    expect(translate('3 jours', 'pt', dict)).toBe('3 dias');
    expect(translate('1 jour', 'pt', dict)).toBe('1 dia');
    expect(translate('Propriétaire · 2 animaux', 'pt', dict)).toBe('Dono · 2 animais');
    expect(translate('Propriétaire · 1 animal', 'pt', dict)).toBe('Dono · 1 animal');
    expect(translate('Envoyer à 2 Pet Sitters', 'pt', dict)).toBe('Enviar a 2 Pet Sitters');
    expect(translate('Léa ne propose pas « Garde », le service que vous recherchez.', 'pt', dict)).toBe('Léa não oferece «Estadia», o serviço que procura.');
    expect(translate('(1 avis)', 'pt', dict)).toBe('(1 avaliação)');
    expect(translate('(40 avis)', 'pt', dict)).toBe('(40 avaliações)');
    expect(translate('52 missions réalisées · encore 1280 Paw Points avant Master', 'pt', dict)).toBe('52 missões realizadas · faltam 1280 Paw Points para Master');
    expect(translate('1 mission réalisée', 'pt', dict)).toBe('1 missão realizada');
    expect(translate('Photo de Pistache', 'pt', dict)).toBe('Fotografia de Pistache'); // the more specific pattern wins
  });

  it('converts French dates', () => {
    expect(convertDates('mar. 22 déc. → lun. 28 déc. · 7 jours')).toBe('ter. 22 dez. → seg. 28 dez. · 7 jours');
    expect(convertDates('22 déc. · 14:05')).toBe('22 dez. · 14:05');
    expect(convertDates('novembre 2026')).toBe('novembro de 2026');
    expect(translate('mar. 1 déc.', 'pt', dict)).toBe('ter. 1 dez.');
    expect(convertDates('Les mardis')).toBe('Les mardis');
  });
});
