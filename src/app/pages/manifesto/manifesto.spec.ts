import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ManifestoComponent } from './manifesto';

describe('ManifestoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManifestoComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('deve apresentar as sete referências e o protocolo de autonomia', () => {
    const fixture = TestBed.createComponent(ManifestoComponent);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Homem de Ferro');
    expect(texto).toContain('Michael Jordan');
    expect(texto).toContain('Gandalf');
    expect(texto).toContain('Rocky Balboa');
    expect(texto).toContain('Jiraiya, o Incrível Ninja');
    expect(texto).toContain('A sabedoria da oração do terço');
    expect(texto).toContain('São Jorge');
    expect(fixture.nativeElement.querySelectorAll('.archetype-card')).toHaveLength(7);
    expect(texto).toContain('Desenvolver a inteligência');
    expect(texto).toContain('Fomentar a resolução de problemas');
    expect(texto).toContain('Esforço constante e vontade de não desistir');
    expect(fixture.nativeElement.querySelectorAll('.autonomy-protocol li')).toHaveLength(5);
  });

  it('deve conduzir para a metodologia e para o caminho', () => {
    const fixture = TestBed.createComponent(ManifestoComponent);
    fixture.detectChanges();

    const links = Array.from(fixture.nativeElement.querySelectorAll('.footer-actions a'))
      .map((link: unknown) => (link as HTMLAnchorElement).getAttribute('href'));

    expect(links).toEqual(['/metodologia', '/caminho']);
  });

  it('deve exibir o retrato do Manifesto RFX', () => {
    const fixture = TestBed.createComponent(ManifestoComponent);
    fixture.detectChanges();

    const retrato = fixture.nativeElement.querySelector('.hero-portrait img') as HTMLImageElement;
    expect(retrato.getAttribute('src')).toBe('/imagens/manifesto-rfx-lisan-al-gaib.png');
    expect(retrato.getAttribute('alt')).toContain('Retrato épico');
  });
});
