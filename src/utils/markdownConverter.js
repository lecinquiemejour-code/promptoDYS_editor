// Convertisseur HTML ↔ Markdown pour l'éditeur

/**
 * Normalise le HTML en enveloppant le texte orphelin (sans balises) dans des <div>
 * Corrige le bug où la première ligne tapée n'a pas de <div> et fusionne avec la suivante
 * @param {string} html - Le contenu HTML brut
 * @returns {string} - Le contenu HTML normalisé
 */
const normalizeOrphanText = (html) => {
  // Créer un div temporaire pour parser le HTML
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;

  // Parcourir tous les nœuds enfants directs
  const normalizedNodes = [];

  tempDiv.childNodes.forEach(node => {
    if (node.nodeType === Node.TEXT_NODE) {
      // C'est du texte brut orphelin (comme "salut" sans <div>)
      const text = node.textContent.trim();
      if (!text && node.textContent.includes('\n')) {
        // Retour à la ligne entre deux blocs : l'éditeur est en pre-wrap, il s'affiche comme une ligne vide.
        // Le jeter faisait perdre à la sauvegarde la ligne vide entre deux paragraphes
        normalizedNodes.push('\n');
      } else if (text) {
        console.log('🔧 [normalizeOrphanText] Texte orphelin détecté:', text);
        normalizedNodes.push(`<div>${text}</div>`);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      // C'est déjà une balise HTML, garder tel quel
      normalizedNodes.push(node.outerHTML);
    }
  });

  const normalized = normalizedNodes.join('');
  console.log('✅ [normalizeOrphanText] HTML normalisé:', normalized);
  return normalized;
};

// Retrait d'un niveau de sous-liste à la sauvegarde : une marque, remplacée par 4 espaces après le nettoyage des
// espaces de htmlToMarkdown, qui l'effacerait. 4 espaces conviennent sous tous les marqueurs (« - », « 1. », « 10. »)
const LIST_INDENT_MARKER = '__LIST_INDENT__';
const LIST_TAG_PATTERN = /<(\/?)(ul|ol|li)\b([^>]*)>/gi;

/**
 * Écrit en Markdown les listes du HTML, sous-listes comprises : une ligne par élément, en retrait selon sa profondeur.
 * Les balises sont lues dans l'ordre avec un compteur de profondeur : une expression régulière <ul>(.*?)</ul>
 * s'arrêtait à la fin de la première sous-liste (« - Aa1 », puis « B » sans puce). Seules les listes ouvertes
 * comptent, donc une sous-liste à côté de son élément (<li>A</li><ul>…</ul>, forme produite par Chrome) passe aussi.
 * Une liste n'ajoute pas de ligne vide : celles de l'écran sont les retours à la ligne entre les blocs, gardés par
 * normalizeOrphanText. Elle commence quand même sur une nouvelle ligne : sinon, au passage suivant par
 * markdownToHtml, le texte d'avant se colle à la première puce (« **Titre**- Définition »)
 * @param {string} text - Le HTML en cours de conversion
 * @returns {string} - Le même texte, listes écrites en Markdown
 */
const listsToMarkdown = (text) => {
  let output = '';
  let position = 0;
  const openLists = []; // { marker: (index) => string, count }
  let lines = [];
  let line = null; // élément en cours : { prefix, text }

  const endLine = () => {
    if (line) {
      lines.push(line.prefix + line.text.trim());
      line = null;
    }
  };

  // Lignes de la liste finie, sur une nouvelle ligne
  const writeLines = () => {
    const newLine = output && !output.endsWith('\n') ? '\n' : '';
    output += newLine + lines.join('\n') + '\n';
  };

  const openList = (name, attributes) => {
    const startMatch = attributes.match(/start="(\d+)"/i);
    const start = startMatch ? parseInt(startMatch[1], 10) : 1;
    let marker;
    if (name === 'ul') marker = () => '- ';
    else if (/lower-alpha/i.test(attributes)) marker = (index) => `${String.fromCharCode(96 + start + index)}. `;
    else marker = (index) => `${start + index}. `;
    openLists.push({ marker, count: 0 });
  };

  LIST_TAG_PATTERN.lastIndex = 0;
  let match;
  while ((match = LIST_TAG_PATTERN.exec(text)) !== null) {
    const [, closing, rawName, attributes] = match;
    const name = rawName.toLowerCase();
    const before = text.slice(position, match.index);
    position = LIST_TAG_PATTERN.lastIndex;

    if (openLists.length === 0) {
      output += before;
      // Une balise <li> ou fermante hors de toute liste est ignorée
      if (!closing && name !== 'li') {
        lines = [];
        openList(name, attributes);
      }
      continue;
    }

    // Texte entre deux balises : celui de l'élément en cours ; hors élément (après une sous-liste), une ligne à part
    if (line) line.text += before;
    else if (before.trim()) lines.push(LIST_INDENT_MARKER.repeat(openLists.length - 1) + before.trim());

    if (name === 'li') {
      endLine();
      if (!closing) {
        const list = openLists[openLists.length - 1];
        line = { prefix: LIST_INDENT_MARKER.repeat(openLists.length - 1) + list.marker(list.count), text: '' };
        list.count += 1;
      }
    } else if (!closing) {
      // Sous-liste : le texte de l'élément qui la contient forme sa ligne
      endLine();
      openList(name, attributes);
    } else {
      endLine();
      openLists.pop();
      if (openLists.length === 0) writeLines();
    }
  }

  const rest = text.slice(position);
  if (openLists.length === 0) return output + rest;

  // Liste jamais fermée : ses éléments et le texte qui suit ne sont pas perdus
  if (line) line.text += rest;
  else if (rest.trim()) lines.push(rest.trim());
  endLine();
  writeLines();
  return output;
};

/**
 * Convertit du HTML en Markdown
 * @param {string} html - Le contenu HTML à convertir
 * @returns {string} - Le contenu Markdown
 */
export const htmlToMarkdown = (html) => {
  if (!html) return '';

  // 🆕 Normaliser le HTML pour envelopper le texte orphelin dans des <div>
  console.log('🔍 [htmlToMarkdown] HTML avant normalisation:', html);
  html = normalizeOrphanText(html);
  console.log('✅ [htmlToMarkdown] HTML après normalisation:', html);

  // Fonction pour normaliser les couleurs RGB vers hex
  const rgbToHex = (rgb) => {
    const match = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!match) return rgb;

    const r = parseInt(match[1]);
    const g = parseInt(match[2]);
    const b = parseInt(match[3]);

    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };

  // 🆕 Préserver les équations MathJax (traitement PRIORITAIRE avant tout nettoyage)
  const mathMarkers = [];
  // Cibler les éléments MathJax (mjx-container) qui ont notre attribut data-tex
  // Utilisation d'une regex pour capturer l'attribut data-tex et data-display
  let tempHtml = html.replace(/<mjx-container[^>]*data-tex="([^"]*)"[^>]*>.*?<\/mjx-container>/gis, (match, texContent) => {
    // Récupérer aussi l'attribut data-display s'il existe
    const displayMatch = match.match(/data-display="(true|false)"/i);
    const isDisplay = displayMatch ? displayMatch[1] === 'true' : false;

    // Nettoyer le code TeX (décoder entités HTML si nécessaire)
    const cleanTex = texContent
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    const marker = `__MATHJAX_Marker_${mathMarkers.length}__`;
    // Formater selon le type (inline $ ou block $$)
    const markdownMath = isDisplay ? `$$${cleanTex}$$` : `$${cleanTex}$`;

    mathMarkers.push(markdownMath);
    return marker;
  });

  // Utiliser tempHtml pour la suite du traitement des couleurs
  // Préserver les spans colorés en les marquant temporairement ET normaliser les couleurs
  const colorSpanMarkers = [];
  tempHtml = tempHtml.replace(/<span[^>]*style="[^"]*color:[^"]*"[^>]*>.*?<\/span>/gis, (match) => {
    // Normaliser rgb() vers hex dans le span
    const normalizedMatch = match.replace(/color:\s*rgb\([^)]+\)/gi, (colorMatch) => {
      const hexColor = rgbToHex(colorMatch.replace('color:', '').trim());
      return `color: ${hexColor}`;
    });

    const marker = `__COLOR_SPAN_${colorSpanMarkers.length}__`;
    colorSpanMarkers.push(normalizedMatch);
    return marker;
  });

  let markdown = tempHtml
    // Décoder les entités HTML AVANT tout traitement
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")

    // Nettoyer le HTML d'abord. Les lignes vides ne sont pas supprimées ici : l'éditeur est en pre-wrap, et un
    // texte collé garde ses retours à la ligne dans le texte (<p>a\n\nb</p>). Elles sont limitées à une à la fin.
    .replace(/^\s+|\s+$/g, '') // Trim

    // Titres H1-H6
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n')
    .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n')
    .replace(/<h5[^>]*>(.*?)<\/h5>/gi, '##### $1\n')
    .replace(/<h6[^>]*>(.*?)<\/h6>/gi, '###### $1\n')

    // Images - préserver width, height et data-image-id comme attributs HTML
    .replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*(width="[^"]*"|height="[^"]*"|data-image-id="[^"]*")[^>]*\/?>/gi, (match, src, alt) => {
      const widthMatch = match.match(/width="([^"]*)"/i);
      const heightMatch = match.match(/height="([^"]*)"/i);
      const imageIdMatch = match.match(/data-image-id="([^"]*)"/i);
      let result = `![${alt}](${src})`;

      const attrs = [];
      if (widthMatch) attrs.push(`width=${widthMatch[1]}`);
      if (heightMatch) attrs.push(`height=${heightMatch[1]}`);
      if (imageIdMatch) attrs.push(`id=${imageIdMatch[1]}`);

      if (attrs.length > 0) {
        result += `{${attrs.join(' ')}}`;
      }
      return result;
    })
    .replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*(width="[^"]*"|height="[^"]*"|data-image-id="[^"]*")[^>]*\/?>/gi, (match, alt, src) => {
      const widthMatch = match.match(/width="([^"]*)"/i);
      const heightMatch = match.match(/height="([^"]*)"/i);
      const imageIdMatch = match.match(/data-image-id="([^"]*)"/i);
      let result = `![${alt}](${src})`;

      const attrs = [];
      if (widthMatch) attrs.push(`width=${widthMatch[1]}`);
      if (heightMatch) attrs.push(`height=${heightMatch[1]}`);
      if (imageIdMatch) attrs.push(`id=${imageIdMatch[1]}`);

      if (attrs.length > 0) {
        result += `{${attrs.join(' ')}}`;
      }
      return result;
    })
    .replace(/<img[^>]*src="([^"]*)"[^>]*(width="[^"]*"|height="[^"]*"|data-image-id="[^"]*")[^>]*\/?>/gi, (match, src) => {
      const widthMatch = match.match(/width="([^"]*)"/i);
      const heightMatch = match.match(/height="([^"]*)"/i);
      const imageIdMatch = match.match(/data-image-id="([^"]*)"/i);
      let result = `![](${src})`;

      const attrs = [];
      if (widthMatch) attrs.push(`width=${widthMatch[1]}`);
      if (heightMatch) attrs.push(`height=${heightMatch[1]}`);
      if (imageIdMatch) attrs.push(`id=${imageIdMatch[1]}`);

      if (attrs.length > 0) {
        result += `{${attrs.join(' ')}}`;
      }
      return result;
    })
    // Images sans dimensions (fallback)
    .replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)')
    .replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/gi, '![$1]($2)')
    .replace(/<img[^>]*src="([^"]*)"[^>]*\/?>/gi, '![]($1)')

    // Formatage gras et italique
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
    .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')

    // Paragraphes et divs : drapeau s, car leur contenu peut tenir sur plusieurs lignes (formule $$ sur plusieurs
    // lignes, texte collé). Sans lui, la balise fermante n'était pas convertie en retour à la ligne, et la ligne vide
    // qui suivait ce bloc disparaissait à la sauvegarde

    // Paragraphes - vrais blocs avec double saut de ligne
    .replace(/<p[^>]*>(.*?)<\/p>/gis, (match, content) => {
      const trimmed = content.trim();
      return trimmed ? `${trimmed}\n\n` : '';
    })

    // Divs génériques - lignes simples
    .replace(/<div[^>]*>(.*?)<\/div>/gis, '$1\n')

    // Sauts de ligne
    .replace(/<br\s*\/?>/gi, '\n')

    // Séparateur : entouré d'une ligne vide, sans quoi le texte collé au-dessus en ferait un titre en Markdown.
    // Sans cette ligne, la suppression des balises inconnues plus bas le faisait disparaître à la sauvegarde
    .replace(/<hr[^>]*>/gi, '\n\n---\n\n');

  // Listes et sous-listes, lues balise par balise (listsToMarkdown) : une expression régulière n'y suffit pas
  markdown = listsToMarkdown(markdown)
    // Restaurer les spans colorés
    .replace(/__COLOR_SPAN_(\d+)__/g, (match, index) => {
      return colorSpanMarkers[parseInt(index)] || '';
    })

    // Restaurer les équations MathJax
    .replace(/__MATHJAX_Marker_(\d+)__/g, (match, index) => {
      return mathMarkers[parseInt(index)] || '';
    })

    // Supprimer toutes les autres balises HTML SAUF les spans colorés
    .replace(/<(?!span\s+style="[^"]*color:|\/span>)[^>]+>/gi, '')

    // Nettoyer les espaces multiples
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')

    // Retrait des sous-listes, après le nettoyage des espaces qui l'effacerait
    .replace(new RegExp(LIST_INDENT_MARKER, 'g'), '    ')

    // Normaliser les sauts de ligne sans détruire la structure
    .replace(/\n{3,}/g, '\n\n') // Maximum 2 sauts consécutifs

    .trim();

  return markdown;
};

// Formules MathJax : $$...$$ (sur plusieurs lignes possibles) puis $...$ (sur une ligne)
const MATH_PATTERN = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g;

// Gras **texte** et italique *texte* : pas d'espace juste après les étoiles ouvrantes ni juste avant les fermantes
// (règle de Markdown), et pas au milieu d'un mot. Ainsi 2*3*4, a*b*c, 2 * 3 * 4 et 2**3 gardent leurs étoiles.
// L'italique ne commence pas non plus juste après ) et ne finit pas juste avant ( : (x+1)*(x+2)*(x+3) est un produit.
// Même règle que le rapport PDF de PromptoDYS_app (pdf_report._BOLD_PATTERN et _ITALIC_PATTERN).
// \p{L}\p{N} plutôt que \w, qui ignore les lettres accentuées.
const BOLD_PATTERN = /(?<![\p{L}\p{N}_*])\*\*(?![\s*])([^*\n]+?)(?<![\s*])\*\*(?![\p{L}\p{N}_*])/gu;
const ITALIC_PATTERN = /(?<![\p{L}\p{N}_*)])\*(?![\s*])([^*\n]+?)(?<![\s*])\*(?![\p{L}\p{N}_*(])/gu;

// Séparateur : une ligne faite seulement d'au moins trois -, * ou _ (le même caractère), espaces permis (règle de Markdown)
const HORIZONTAL_RULE_PATTERN = /^[ \t]*(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/gm;

// Ligne de liste : retrait, puis puce (-, * ou +, Gemini écrit souvent *), numéro (1.) ou lettre (a.), puis un espace.
// Retrait [ \t]* et non \s*, qui avalerait la ligne vide d'avant (le paragraphe précédent perdait sa <div>, et deux
// listes séparées par une ligne vide fusionnaient)
const LIST_LINE_PATTERN = /^([ \t]*)(?:([-*+])|(\d+)\.|([a-z])\.)[ \t]+(.+)$/;
// Suite de lignes de liste qui se suivent, sans ligne vide entre elles
const LIST_RUN_PATTERN = /^(?:[ \t]*(?:[-*+]|\d+\.|[a-z]\.)[ \t]+.+(?:\n|$))+/gm;
const LIST_STYLE = 'padding-left: 2.5em;';

/**
 * Fait le HTML d'une suite de lignes de liste, sous-listes comprises.
 * Le retrait est comparé d'une ligne à l'autre, sans valeur fixe (Gemini en met 2 ou 4, une tabulation compte 4) :
 * plus à droite, la ligne ouvre une sous-liste dans l'élément du dessus ; plus à gauche, elle ferme les sous-listes
 * jusqu'au niveau dont elle est le plus proche. Au même niveau, un autre type (puce, numéro, lettre) commence une
 * nouvelle liste. Une liste numérotée ou à lettres part du numéro ou de la lettre de son premier élément
 * @param {string} run - Lignes de liste consécutives
 * @returns {string} - Les listes en HTML, sur une seule ligne suivie d'un retour à la ligne
 */
const listRunToHtml = (run) => {
  const levels = []; // listes ouvertes, de la plus à gauche à la plus à droite : { indent, type, tag }
  let html = '';

  const openList = (indent, type, number, letter) => {
    let tag = 'ul';
    let attributes = ` style="${LIST_STYLE}"`;
    if (type === 'number') {
      tag = 'ol';
      const start = parseInt(number, 10);
      if (start > 1) attributes += ` start="${start}"`;
    } else if (type === 'letter') {
      tag = 'ol';
      attributes = ` style="list-style-type: lower-alpha; ${LIST_STYLE}"`;
      const start = letter.charCodeAt(0) - 96; // a=1, b=2...
      if (start > 1) attributes += ` start="${start}"`;
    }
    html += `<${tag}${attributes}><li>`;
    levels.push({ indent, type, tag });
  };

  const closeList = () => {
    html += `</li></${levels.pop().tag}>`;
  };

  for (const rawLine of run.split('\n')) {
    const match = rawLine.match(LIST_LINE_PATTERN);
    if (!match) continue;
    const [, spaces, bullet, number, letter, content] = match;
    const indent = spaces.replace(/\t/g, '    ').length;
    const type = bullet ? 'bullet' : (number ? 'number' : 'letter');

    // Fermer les sous-listes dont la ligne est au niveau du parent ou plus à gauche
    while (levels.length > 1 && indent <= levels[levels.length - 2].indent) closeList();

    const current = levels[levels.length - 1];
    if (!current || indent > current.indent) {
      openList(indent, type, number, letter);
    } else if (type !== current.type) {
      closeList();
      openList(current.indent, type, number, letter);
    } else {
      html += '</li><li>';
    }
    html += content;
  }

  while (levels.length > 0) closeList();
  return html + '\n';
};

/**
 * Convertit du Markdown en HTML
 * @param {string} markdown - Le contenu Markdown à convertir
 * @returns {string} - Le contenu HTML
 */
export const markdownToHtml = (markdown) => {
  if (!markdown) return '';

  // Préserver les spans HTML existants dans le Markdown
  const spanMarkers = [];
  let tempMarkdown = markdown.replace(/<span[^>]*style="[^"]*color:[^"]*"[^>]*>.*?<\/span>/gis, (match) => {
    const marker = `__SPAN_PRESERVE_${spanMarkers.length}__`;
    spanMarkers.push(match);
    return marker;
  });

  const mathMarkers = [];

  let html = tempMarkdown
    // Échapper les caractères HTML spéciaux SAUF pour les spans préservés
    .replace(/&(?!__SPAN_PRESERVE_)/g, '&amp;')
    .replace(/<(?!__SPAN_PRESERVE_)/g, '&lt;')
    .replace(/>(?!__SPAN_PRESERVE_)/g, '&gt;')

    // Mettre les formules à l'abri, après l'échappement (x<5 reste x&lt;5) : rien ne doit les modifier
    .replace(MATH_PATTERN, (match) => {
      const marker = `__MATH_PRESERVE_${mathMarkers.length}__`;
      mathMarkers.push(match);
      return marker;
    })

    // Titres H1-H6
    .replace(/^#{6}\s+(.+)$/gm, '<h6>$1</h6>')
    .replace(/^#{5}\s+(.+)$/gm, '<h5>$1</h5>')
    .replace(/^#{4}\s+(.+)$/gm, '<h4>$1</h4>')
    .replace(/^#{3}\s+(.+)$/gm, '<h3>$1</h3>')
    .replace(/^#{2}\s+(.+)$/gm, '<h2>$1</h2>')
    .replace(/^#{1}\s+(.+)$/gm, '<h1>$1</h1>')

    // Images - traiter AVANT les autres conversions pour éviter les conflits
    .replace(/!\[([^\]]*)\]\(([^)]+)\)\{([^}]+)\}/g, (match, alt, src, attributes) => {
      let imgTag = `<img src="${src}" alt="${alt}"`;

      // Parser les attributs width=X height=Y id=Z
      const widthMatch = attributes.match(/width=([\w%]+)/);
      const heightMatch = attributes.match(/height=([\w%]+)/);
      const idMatch = attributes.match(/id=([a-f0-9-]+)/);

      if (widthMatch) {
        imgTag += ` width="${widthMatch[1]}"`;
      }
      if (heightMatch) {
        imgTag += ` height="${heightMatch[1]}"`;
      }
      if (idMatch) {
        imgTag += ` data-image-id="${idMatch[1]}"`;
      }

      imgTag += ' style="max-width: 100%; height: auto; display: block;" />';

      // Envelopper dans un paragraphe conteneur comme dans Toolbar.js
      return `<p class="image-line" style="display: block; margin: 1em 0; text-align: left;">${imgTag}</p>`;
    })
    // Images sans dimensions (fallback)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<p class="image-line" style="display: block; margin: 1em 0; text-align: left;"><img src="$2" alt="$1" style="max-width: 100%; height: auto; display: block;" /></p>')

    // Séparateur (imposé par le prompt entre deux blocs) : un trait au lieu de trois tirets. Avant les puces,
    // car « - - - » en serait une
    .replace(HORIZONTAL_RULE_PATTERN, '<hr>')

    // Formatage gras et italique
    .replace(BOLD_PATTERN, '<strong>$1</strong>')
    .replace(ITALIC_PATTERN, '<em>$1</em>')

    // Listes et sous-listes, avant la conversion \n -> <br>. L'italique est déjà converti : une étoile de puce,
    // suivie d'un espace, n'en est jamais une
    .replace(LIST_RUN_PATTERN, listRunToHtml)

    // Traiter les paragraphes par blocs séparés par double saut AVANT conversion \n → <br>
    .split('\n\n')
    .map(block => {
      block = block.trim();
      if (!block) return '';

      // Bloc qui contient un titre ou une liste : ces lignes restent telles quelles, et le texte autour (explication
      // sous une puce, phrase avant une liste ou sous un titre) devient une <div> comme les autres paragraphes.
      // Laissé nu, ce texte n'avait pas d'espacement : le \n qui le suivait finissait sa ligne au lieu de s'afficher
      // comme une ligne vide (pre-wrap), et le --- suivant se collait à lui. Même traitement pour un séparateur
      if (/<(?:h[1-6]|ul|ol|hr)[ >]/.test(block)) {
        const parts = [];
        let textLines = [];
        const flushText = () => {
          if (textLines.length > 0) {
            parts.push(`<div>${textLines.join('<br>')}</div>`);
            textLines = [];
          }
        };
        for (const rawLine of block.split('\n')) {
          const line = rawLine.trim();
          if (!line) continue;
          if (/^<(?:h[1-6]|ul|ol|p|hr)[ >]/.test(line)) {
            flushText();
            parts.push(line);
          } else {
            textLines.push(line);
          }
        }
        flushText();
        return parts.join('');
      }

      // Pour les autres blocs, convertir \n → <br> puis traiter
      const processedBlock = block.replace(/\n(?!\n)(?!$)/g, '<br>');
      const lines = processedBlock.split('<br>').map(line => line.trim()).filter(line => line);

      if (lines.length === 1) {
        // Une seule ligne → <div> (ligne simple)
        return `<div>${lines[0]}</div>`;
      } else {
        // Plusieurs lignes → <div> avec <br> pour préserver les sauts
        return `<div>${lines.join('<br>')}</div>`;
      }
    })
    .filter(block => block)
    .join('\n')

    // Restaurer les spans colorés préservés
    .replace(/__SPAN_PRESERVE_(\d+)__/g, (match, index) => {
      return spanMarkers[parseInt(index)] || '';
    })

    // Nettoyer les <br> et espaces indésirables après les balises de bloc
    .replace(/(<\/(?:ul|ol|h[1-6])>)\s*<br>/g, '$1')
    // Après un titre seulement : sa marge fait déjà l'écart. Après une liste, le retour à la ligne est la ligne vide
    // du Markdown (affichée par pre-wrap) : l'enlever collait à la liste le texte ou le trait suivant
    .replace(/(<\/h[1-6]>)\s*\n/g, '$1')

    // Le trait se colle à ses voisins : sa marge (Editor.js) fait seule l'écart, le même au-dessus et au-dessous.
    // Avec les retours à la ligne, il y avait une ligne vide au-dessus d'un trait sous un paragraphe, mais aucune
    // sous une liste ou un titre (le retour à la ligne qui les suit est enlevé juste au-dessus)
    .replace(/\s*<hr>\s*/g, '<hr>')

    // Nettoyer les lignes vides multiples
    .replace(/\n{2,}/g, '\n')
    .replace(/^\n+|\n+$/g, '')

    // Restaurer les formules en dernier, telles quelles
    .replace(/__MATH_PRESERVE_(\d+)__/g, (match, index) => {
      return mathMarkers[parseInt(index)] || '';
    });

  return html;
};

/**
 * Nettoie le Markdown envoyé par Python avant de l'afficher : au plus une ligne vide entre deux blocs,
 * aucune au début ni à la fin. Les astérisques sont du contenu (calculs, formules, puces) : on n'y touche pas.
 * @param {string} markdown - Le contenu Markdown à nettoyer
 * @returns {string} - Le contenu nettoyé
 */
export const cleanBlankLines = (markdown) => {
  if (!markdown) return '';
  return markdown.replace(/\n{3,}/g, '\n\n').trim();
};
