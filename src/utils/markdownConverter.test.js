// Tests du convertisseur Markdown ↔ HTML (constat E2 de doc/REVUE_EDITEUR.md)
import { cleanBlankLines, htmlToMarkdown, markdownToHtml } from './markdownConverter';

const UL = '<ul style="padding-left: 2.5em;">';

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

  it('garde la ligne vide entre deux <div> séparées par un retour à la ligne (note de Gemini ouverte)', () => {
    const html = '<div>Texte un.</div>\n<div>---</div>\n<div>Texte deux.</div>';
    expect(htmlToMarkdown(html)).toBe('Texte un.\n\n---\n\nTexte deux.');
  });
});

describe('markdownToHtml : puces', () => {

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
    expect(markdownToHtml('- a\n- b\n\n- c')).toBe(`${UL}<li>a</li><li>b</li></ul>\n${UL}<li>c</li></ul>`);
  });

  it.each([
    ['*mot* au début'],
    ['***'],
    ['2 * 3 = 6'],
  ])('ne fait pas une puce de %p', (markdown) => {
    expect(markdownToHtml(markdown)).not.toContain('<li>');
  });
});

describe('markdownToHtml : texte autour d\'une liste ou d\'un titre', () => {
  it('met dans une <div> l\'explication sous une puce, séparée du --- suivant', () => {
    expect(markdownToHtml('* Réciproque :\nSi A, alors B.\n\n---'))
      .toBe(`${UL}<li>Réciproque :</li></ul><div>Si A, alors B.</div><hr>`);
  });

  it('regroupe dans une seule <div> les lignes de texte qui se suivent', () => {
    expect(markdownToHtml('* Exemple :\n$a = 1$\n$b = 2$'))
      .toBe(`${UL}<li>Exemple :</li></ul><div>$a = 1$<br>$b = 2$</div>`);
  });

  it('met dans une <div> la phrase collée avant une liste', () => {
    expect(markdownToHtml('Intro :\n* a\n* b')).toBe(`<div>Intro :</div>${UL}<li>a</li><li>b</li></ul>`);
  });

  it('met dans une <div> le texte collé sous un titre', () => {
    expect(markdownToHtml('### Titre\nTexte sous le titre.')).toBe('<h3>Titre</h3><div>Texte sous le titre.</div>');
  });
});

describe('ligne vide autour d\'une liste', () => {
  it('garde à l\'ouverture la ligne vide sous une liste (affichée par pre-wrap), comme celle au-dessus', () => {
    expect(markdownToHtml('Avant :\n\n- a\n- b\n\nAprès.'))
      .toBe(`<div>Avant :</div>\n${UL}<li>a</li><li>b</li></ul>\n<div>Après.</div>`);
  });

  it('colle à la liste le texte qui la touche dans le Markdown', () => {
    expect(markdownToHtml('Avant :\n- a\n- b\nAprès.'))
      .toBe(`<div>Avant :</div>${UL}<li>a</li><li>b</li></ul><div>Après.</div>`);
  });

  it('remet à la sauvegarde la ligne vide de chaque côté d\'une liste, et seulement là où il y en avait une', () => {
    expect(htmlToMarkdown('<div>Avant :</div>\n<ul><li>a</li></ul>\n<div>Après.</div>')).toBe('Avant :\n\n- a\n\nAprès.');
    expect(htmlToMarkdown('<div>Avant :</div><ul><li>a</li></ul><div>Après.</div>')).toBe('Avant :\n- a\nAprès.');
    expect(htmlToMarkdown('<div>Avant :</div><ol><li>un</li></ol>\n<div>Après.</div>')).toBe('Avant :\n1. un\n\nAprès.');
  });

  it('garde la ligne vide qui suit un bloc sur plusieurs lignes (formule $$)', () => {
    expect(htmlToMarkdown('<div>$$\nx = 1\n$$</div>\n<div>Fin.</div>\n<ul><li>a</li></ul>')).toBe('$$\nx = 1\n$$\n\nFin.\n\n- a');
    const markdown = '$$\nA = \\pi r^2\n$$\n\nFin.\n\n- a\n- b';
    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown);
  });

  it('commence toujours une liste sur une nouvelle ligne à la sauvegarde', () => {
    expect(htmlToMarkdown('<strong>Titre</strong><ul><li>Définition</li></ul>')).toBe('**Titre**\n- Définition');
  });
});

describe('sous-listes', () => {
  const OL = '<ol style="padding-left: 2.5em;">';

  it('ouvre une sous-liste en retrait de 2 espaces dans l\'élément du dessus (réponse de Gemini)', () => {
    const markdown = '- Exemples avec des puissances de 10 :\n  - $10^3 = 1000$\n  - $10^6 = 1000000$\n'
      + '- Autres exemples :\n  - $2^3 = 8$\n'
      + '- Division : $a^m / a^n = a^{m-n}$\n  - Exemple : $5^4 / 5^2 = 5^2$';
    expect(markdownToHtml(markdown)).toBe(
      `${UL}<li>Exemples avec des puissances de 10 :${UL}<li>$10^3 = 1000$</li><li>$10^6 = 1000000$</li></ul></li>`
      + `<li>Autres exemples :${UL}<li>$2^3 = 8$</li></ul></li>`
      + `<li>Division : $a^m / a^n = a^{m-n}$${UL}<li>Exemple : $5^4 / 5^2 = 5^2$</li></ul></li></ul>`);
  });

  it('ouvre une sous-liste en retrait de 4 espaces, puces * de Gemini', () => {
    expect(markdownToHtml('*   **Exemples :**\n    *   Le charbon fossile\n    *   Le pétrole\n*   Suite'))
      .toBe(`${UL}<li><strong>Exemples :</strong>${UL}<li>Le charbon fossile</li><li>Le pétrole</li></ul></li><li>Suite</li></ul>`);
  });

  it('compte une tabulation comme un retrait', () => {
    expect(markdownToHtml('- a\n\t- b')).toBe(`${UL}<li>a${UL}<li>b</li></ul></li></ul>`);
  });

  it('met des puces sous un élément numéroté, et la numérotation continue après', () => {
    expect(markdownToHtml('1. Multiplication\n2. Division\n   - Exemple : 2\n3. Puissance'))
      .toBe(`${OL}<li>Multiplication</li><li>Division${UL}<li>Exemple : 2</li></ul></li><li>Puissance</li></ol>`);
  });

  it('garde le numéro de départ d\'une sous-liste numérotée', () => {
    expect(markdownToHtml('- a\n  3. trois\n  4. quatre'))
      .toBe(`${UL}<li>a<ol style="padding-left: 2.5em;" start="3"><li>trois</li><li>quatre</li></ol></li></ul>`);
  });

  it('revient d\'un coup du troisième niveau au premier', () => {
    expect(markdownToHtml('- a\n  - b\n    - c\n- d'))
      .toBe(`${UL}<li>a${UL}<li>b${UL}<li>c</li></ul></li></ul></li><li>d</li></ul>`);
  });

  it('met au même niveau une ligne revenue entre deux retraits', () => {
    expect(markdownToHtml('- a\n    - b\n  - c')).toBe(`${UL}<li>a${UL}<li>b</li><li>c</li></ul></li></ul>`);
  });

  it('enregistre une sous-liste avec 4 espaces de retrait par niveau', () => {
    expect(htmlToMarkdown('<ul><li>A<ul><li>a1</li><li>a2</li></ul></li><li>B</li></ul>'))
      .toBe('- A\n    - a1\n    - a2\n- B');
  });

  it('enregistre des puces sous un élément numéroté sans coller leur texte ni perdre la suite', () => {
    expect(htmlToMarkdown('<ol><li>Division<ul><li>Exemple</li></ul></li><li>Autre</li></ol>'))
      .toBe('1. Division\n    - Exemple\n2. Autre');
  });

  it('enregistre une sous-liste placée à côté de l\'élément et non dedans (forme produite par Chrome)', () => {
    expect(htmlToMarkdown('<ul><li>A</li><ul><li>a1</li></ul><li>B</li></ul>')).toBe('- A\n    - a1\n- B');
  });

  it('enregistre une sous-liste à lettres sous une liste numérotée qui ne commence pas à 1', () => {
    expect(htmlToMarkdown('<ol start="3"><li>x<ol style="list-style-type: lower-alpha;"><li>p</li><li>q</li></ol></li></ol>'))
      .toBe('3. x\n    a. p\n    b. q');
  });

  it('rouvre une note sauvegardée avec ses sous-listes', () => {
    const markdown = '**2. Les puissances**\n- Exemples :\n    - $10^3 = 1000$\n- Division\n    1. Exemple : 2\n        - détail\n\nFin.';
    const html = markdownToHtml(markdown);
    expect(htmlToMarkdown(html)).toBe(markdown);
  });

  it('enregistre avec 4 espaces une sous-liste ouverte avec 2, sans changer son affichage', () => {
    const html = markdownToHtml('- Autres exemples :\n  - $2^3 = 8$\n- Fin');
    const saved = htmlToMarkdown(html);
    expect(saved).toBe('- Autres exemples :\n    - $2^3 = 8$\n- Fin');
    expect(markdownToHtml(saved)).toBe(html);
  });
});

describe('séparateur ---', () => {
  it('fait un trait du --- seul sur sa ligne', () => {
    expect(markdownToHtml('Texte un.\n\n---\n\nTexte deux.')).toBe('<div>Texte un.</div><hr><div>Texte deux.</div>');
  });

  it('colle le trait à ses voisins, quels qu\'ils soient : sa marge fait seule l\'écart, le même partout', () => {
    expect(markdownToHtml('- a\n\n---\n\n### Titre')).toBe(`${UL}<li>a</li></ul><hr><h3>Titre</h3>`);
    expect(markdownToHtml('### Titre\n\n---\n\n1. un')).toBe('<h3>Titre</h3><hr><ol style="padding-left: 2.5em;"><li>un</li></ol>');
  });

  it.each([
    ['***'],
    ['___'],
    ['- - -'],
    ['-----'],
  ])('fait aussi un trait de %p', (markdown) => {
    expect(markdownToHtml(markdown)).toBe('<hr>');
  });

  it.each([
    ['-- deux tirets'],
    ['--- au début d\'une phrase'],
    ['$a --- b$'],
  ])('ne fait pas de trait de %p', (markdown) => {
    expect(markdownToHtml(markdown)).not.toContain('<hr');
  });

  it('remet un --- entouré de lignes vides à la sauvegarde', () => {
    expect(htmlToMarkdown('<div>Texte un.</div>\n<hr>\n<div>Texte deux.</div>')).toBe('Texte un.\n\n---\n\nTexte deux.');
    expect(htmlToMarkdown('<div>Texte un.</div><hr><div>Texte deux.</div>')).toBe('Texte un.\n\n---\n\nTexte deux.');
  });
});

describe('aller-retour Markdown → HTML → Markdown', () => {
  it('rouvre une note de Gemini sauvegardée avec la même mise en page', () => {
    const markdown = '**1. Le théorème de Pythagore**\n\n'
      + '* Définition de l\'hypoténuse :\nL\'hypoténuse est le côté le plus grand.\n\n'
      + '* La réciproque :\nSi $BC^2 = AB^2 + AC^2$, alors le triangle est rectangle.\n\n'
      + '---\n\n**2. Les puissances**\n\n* Autres exemples :\n$2^3 = 8$\n$3^2 = 9$\n\n---';
    const html = markdownToHtml(markdown);
    expect(html).toContain('rectangle.</div><hr><div><strong>2. Les puissances</strong></div>');
    const saved = htmlToMarkdown(html);
    expect(saved).toContain('rectangle.\n\n---\n\n**2. Les puissances**');
    expect(markdownToHtml(saved)).toBe(html);
  });

  it('rouvre une liste précédée d\'un texte collé et suivie d\'une ligne vide comme à la première ouverture', () => {
    const markdown = '- Formule : $BC^2 = AB^2 + AC^2$.\n\nExemple d\'application :\n- On a $AB = 3$.\n- $BC = 5$\n\n'
      + 'La réciproque du théorème :\n- Si $BC^2 = AB^2 + AC^2$, alors le triangle est rectangle.\n\n---\n\n**2. Les puissances**';
    const html = markdownToHtml(markdown);
    expect(htmlToMarkdown(html)).toBe(markdown);
  });

  it('garde les lignes vides autour des listes, même après plusieurs passages', () => {
    const markdown = '**1. Le théorème**\n\n- Définition : le côté.\n- Propriété : $BC^2$.\n\n1. un\n2. deux\n\nFin.';
    const once = htmlToMarkdown(markdownToHtml(markdown));
    expect(once).toBe(markdown);
    expect(htmlToMarkdown(markdownToHtml(once))).toBe(markdown);
  });
});
