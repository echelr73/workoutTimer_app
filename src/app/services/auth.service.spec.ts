import { emailLanguage } from './auth.service';

describe('emailLanguage', () => {
  it('usa español para cualquier variante de español', () => {
    expect(emailLanguage('es')).toBe('es');
    expect(emailLanguage('es-AR')).toBe('es');
    expect(emailLanguage('ES-es')).toBe('es');
  });

  it('usa inglés para el resto de los idiomas o si no hay idioma', () => {
    expect(emailLanguage('en-US')).toBe('en');
    expect(emailLanguage('pt-BR')).toBe('en');
    expect(emailLanguage(undefined)).toBe('en');
  });
});
