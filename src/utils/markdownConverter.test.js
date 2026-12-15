// Tests du convertisseur Markdown ↔ HTML (constat E2 de doc/REVUE_EDITEUR.md)
import { cleanBlankLines, htmlToMarkdown, markdownToHtml } from './markdownConverter';

describe('markdownToHtml : italique', () => {
  it('met en italique un mot entre étoiles', () => {
    expect(markdownToHtml('un *mot* ici')).toBe('<div>un <em>mot</em> ici</div>');
  });

  it('met en italique entre parenthèses et avant une ponctuation', () => {
    expect(markdownToHtml('(*relue*).')).toBe('<div>(<em>relue</em>).</div>');
  });

  it('met en italique une parenthèse entière', () => {
    expect(markdownToHtml('voir *(remarque)* ici')).toBe('<div>voir <em>(remarque)</em> ici</div>');
  });

  it('gère le gras et l\'italique ensemble', () => {
    expect(markdownToHtml('**gras** et *italique*')).toBe('<div><strong>gras</strong> et <em>italique</em></div>');
  });
});

describe('markdownToHtml : les étoiles des calculs ne sont pas de l\'italique', () => {
  it.each([
    ['a*b*c'],
    ['2*3*4 = 24'],
    ['2 * 3 * 4 = 24'],
    ['x*2 puis y*3'],
    ['café*crème*'],
    ['(x+1)*(x+2)*(x+3) on develope'],
    ['(a+b)*c*(a-b)'],
  ])('garde %p tel quel', (markdown) => {
    expect(markdownToHtml(markdown)).toBe(`<div>${markdown}</div>`);
  });
});

describe('markdownToHtml : les étoiles des puissances ne sont pas du gras', () => {
  it.each([
    ['2**3 = 8 et 3**2 = 9'],
    ['2 ** 3 = 8 et 3 ** 2 = 9'],
  ])('garde %p tel quel', (markdown) => {
    expect(markdownToHtml(markdown)).toBe(`<div>${markdown}</div>`);
  });

  it('garde le gras collé à une ponctuation', () => {
    expect(markdownToHtml('(**1. Les définitions**)')).toBe('<div>(<strong>1. Les définitions</strong>)</div>');
    expect(markdownToHtml('l\'**hypoténuse** :')).toBe('<div>l\'<strong>hypoténuse</strong> :</div>');
  });
});

describe('markdownToHtml : les formules restent intactes', () => {
  it.each([
    ['$x*y*z$'],
    ['$$a*b*c$$'],
    ['$x *y* z$'],
    ['$a*b$ et $c*d$'],
  ])('garde %p tel quel', (markdown) => {
    expect(markdownToHtml(markdown)).toBe(`<div>${markdown}</div>`);
  });

  it('n\'associe pas une étoile de formule à l\'italique d\'un paragraphe suivant', () => {
    const html = markdownToHtml('L\'aire vaut $L*l$.\n\nUn *carré* a 4 côtés.');
    expect(html).toBe('<div>L\'aire vaut $L*l$.</div>\n<div>Un <em>carré</em> a 4 côtés.</div>');
  });

  it('échappe toujours les < et > d\'une formule', () => {
    expect(markdownToHtml('$x<5$ et $y>3$')).toBe('<div>$x&lt;5$ et $y&gt;3$</div>');
  });

  it('garde une formule dans un titre', () => {
    expect(markdownToHtml('### Aire : $L*l*h$')).toBe('<h3>Aire : $L*l*h$</h3>');
  });
});

describe('cleanBlankLines', () => {
  it('garde au plus une ligne vide entre deux blocs, aucune au début ni à la fin', () => {
    expect(cleanBlankLines('\n\nA\n\n\n\nB\n\n')).toBe('A\n\nB');
  });

  it.each([
    ['5 * 3 = 15'],
    ['$L*l$ et $a*b*c$'],
    ['* pomme\n* poire'],
    ['un *mot* et du **gras**'],
  ])('garde les étoiles de %p', (markdown) => {
    expect(cleanBlankLines(markdown)).toBe(markdown);
  });
});

describe('htmlToMarkdown : lignes vides', () => {
  it('garde les lignes vides d\'une note collée (retours à la ligne dans le texte, affichés par pre-wrap)', () => {
    const html = '<p>Maths 3eme\n\nle teorem\ndans un triangle\n\nexemple\nAB = 3 cm</p>';
    expect(htmlToMarkdown(html)).toBe('Maths 3eme\n\nle teorem\ndans un triangle\n\nexemple\nAB = 3 cm');
  });

  it('garde les lignes vides d\'une note tapée (une <div> par ligne)', () => {
    const html = '<div>Maths 3eme</div><div><br></div><div>le teorem</div><div>dans un triangle</div>'
      + '<div><br></div><div>exemple</div>';
    expect(htmlToMarkdown(html)).toBe('Maths 3eme\n\nle teorem\ndans un triangle\n\nexemple');
  });

  it('ne garde jamais plus d\'une ligne vide', () => {
    expect(htmlToMarkdown('<p>a\n\n\n\nb</p>')).toBe('a\n\nb');
  });
});

describe('markdownToHtml : puces', () => {
  const UL = '<ul style="padding-left: 2.5em;">';

  it.each([
    ['- pomme\n- poire'],
    ['* pomme\n* poire'],
    ['+ pomme\n+ poire'],
  ])('fait une liste à puces de %p', (markdown) => {
    expect(markdownToHtml(markdown)).toBe(`${UL}<li>pomme</li><li>poire</li></ul>`);
  });

  it('applique l\'italique dans une puce *', () => {
    expect(markdownToHtml('* *mot* en italique')).toBe(`${UL}<li><em>mot</em> en italique</li></ul>`);
  });

  it('garde la <div> du paragraphe qui précède une liste', () => {
    expect(markdownToHtml('**Titre**\n\n* a\n* b')).toBe(`<div><strong>Titre</strong></div>\n${UL}<li>a</li><li>b</li></ul>`);
    expect(markdownToHtml('texte\n\n1. un')).toBe('<div>texte</div>\n<ol style="padding-left: 2.5em;"><li>un</li></ol>');
  });

  it('fait deux listes de deux listes séparées par une ligne vide', () => {
    expect(markdownToHtml('- a\n- b\n\n- c')).toBe(`${UL}<li>a</li><li>b</li></ul>${UL}<li>c</li></ul>`);
  });

  it.each([
    ['*mot* au début'],
    ['***'],
    ['2 * 3 = 6'],
  ])('ne fait pas une puce de %p', (markdown) => {
    expect(markdownToHtml(markdown)).not.toContain('<li>');
  });
});

describe('aller-retour Markdown → HTML → Markdown', () => {
  it('garde les lignes vides autour des listes, même après plusieurs passages', () => {
    const markdown = '**1. Le théorème**\n\n- Définition : le côté.\n- Propriété : $BC^2$.\n\n1. un\n2. deux\n\nFin.';
    const once = htmlToMarkdown(markdownToHtml(markdown));
    expect(once).toBe(markdown);
    expect(htmlToMarkdown(markdownToHtml(once))).toBe(markdown);
  });
});
