/**
 * DOM-accurate inline text editing for raw HTML regions (AI-authored custom_html sections and slot injections).
 *
 * Why: string/regex replacement breaks as soon as a sentence contains inline tags (<strong>, <span>), <br>,
 * entities, or repeated phrases. Here we parse the stored HTML, locate the exact element the user edited
 * (by its visible text + occurrence order), and patch only the characters that changed, so every surrounding
 * tag, class, and inline style is preserved.
 */

const BLOCK_SELECTOR =
  'div, section, article, header, footer, nav, aside, main, ul, ol, li, table, form, h1, h2, h3, h4, h5, h6, p, blockquote, figure';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'SVG']);

const TEMPLATE_TOKEN_RE = /\{\{\s*(?:icon|social_url|brand_logo)(?::[^}]*)?\s*\}\}/gi;

function collapse(raw: string): string {
  return raw.replace(/[\s\u00a0]+/g, ' ').trim();
}

interface CharRef {
  node: Text | null; // null = virtual char (e.g. <br>)
  offset: number;
  br?: Element;
}

/**
 * Walks an element and returns its visible characters (with <br> as a newline) mapped back to DOM positions.
 * Skips `<svg>`/`<style>`/`<script>` and raw Cuzmify template tokens (`{{icon:...}}`, `{{social_url:...}}`,
 * `{{brand_logo...}}`) so stored HTML matches its rendered visible text 1:1 without corrupting tokens on edit.
 */
function collectChars(el: Element): { chars: string[]; refs: CharRef[] } {
  const chars: string[] = [];
  const refs: CharRef[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const t = node as Text;
      const data = t.data;
      const skipRanges: Array<[number, number]> = [];
      TEMPLATE_TOKEN_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = TEMPLATE_TOKEN_RE.exec(data)) !== null) {
        skipRanges.push([m.index, m.index + m[0].length]);
      }
      let rIdx = 0;
      for (let i = 0; i < data.length; i++) {
        while (rIdx < skipRanges.length && i >= skipRanges[rIdx][1]) rIdx++;
        if (rIdx < skipRanges.length && i >= skipRanges[rIdx][0] && i < skipRanges[rIdx][1]) {
          continue;
        }
        chars.push(data[i]);
        refs.push({ node: t, offset: i });
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const elNode = node as Element;
    const tag = elNode.tagName.toUpperCase();
    if (tag === 'BR') {
      chars.push('\n');
      refs.push({ node: null, offset: 0, br: elNode });
      return;
    }
    if (SKIP_TAGS.has(tag)) return;
    elNode.childNodes.forEach(walk);
  };
  el.childNodes.forEach(walk);
  return { chars, refs };
}

/** Collapses whitespace runs to one space (keeping the first char's DOM ref) and trims. */
function normalizeWithRefs(chars: string[], refs: CharRef[]): { text: string; refs: CharRef[] } {
  const outChars: string[] = [];
  const outRefs: CharRef[] = [];
  let prevSpace = true; // trims leading whitespace
  for (let i = 0; i < chars.length; i++) {
    const isSpace = /[\s\u00a0]/.test(chars[i]);
    if (isSpace) {
      if (prevSpace) continue;
      outChars.push(' ');
      outRefs.push(refs[i]);
      prevSpace = true;
    } else {
      outChars.push(chars[i]);
      outRefs.push(refs[i]);
      prevSpace = false;
    }
  }
  while (outChars.length && outChars[outChars.length - 1] === ' ') {
    outChars.pop();
    outRefs.pop();
  }
  return { text: outChars.join(''), refs: outRefs };
}

/** Visible, whitespace-normalised text of an element (treats <br> as a space, ignores <style>/<svg>). */
export function getVisibleText(el: Element): string {
  const { chars } = collectChars(el);
  return collapse(chars.join(''));
}

/**
 * Deepest elements inside `root` whose visible text equals `text` (an element is skipped when one of its
 * children carries the same text, so wrappers never double-count). Document order.
 */
export function findTextMatches(root: Element, text: string): Element[] {
  const target = collapse(text);
  if (!target) return [];
  const out: Element[] = [];
  root.querySelectorAll('*').forEach((el) => {
    if (SKIP_TAGS.has(el.tagName.toUpperCase())) return;
    if (getVisibleText(el) !== target) return;
    const childHasSame = Array.from(el.children).some((c) => getVisibleText(c) === target);
    if (!childHasSame) out.push(el);
  });
  return out;
}

/** Occurrence index of `el` among {@link findTextMatches} for its own text inside `root` (0 when unknown). */
export function getTextOccurrenceIndex(root: Element, el: Element): number {
  const matches = findTextMatches(root, getVisibleText(el));
  const idx = matches.findIndex((m) => m === el || m.contains(el) || el.contains(m));
  return idx < 0 ? 0 : idx;
}

/**
 * Minimal-diff patch of an element's visible text: only the changed span is rewritten, so inline tags and
 * text outside the edit keep their exact markup. Newlines in `nextText` become <br> when inserted.
 */
export function patchElementText(el: Element, nextText: string): boolean {
  const doc = el.ownerDocument;
  const { chars, refs } = collectChars(el);
  const old = normalizeWithRefs(chars, refs);
  const next = nextText.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').trim();
  const nextFlat = next.replace(/\n/g, ' ');
  if (old.text === nextFlat) return false;

  // Common prefix / suffix on the flattened forms
  let p = 0;
  const maxP = Math.min(old.text.length, nextFlat.length);
  while (p < maxP && old.text[p] === nextFlat[p]) p++;
  let s = 0;
  while (
    s < old.text.length - p &&
    s < nextFlat.length - p &&
    old.text[old.text.length - 1 - s] === nextFlat[nextFlat.length - 1 - s]
  ) {
    s++;
  }
  const delFrom = p;
  const delTo = old.text.length - s;
  const insertRaw = next.slice(p, next.length - s);

  // Resolve insertion anchor BEFORE deleting (offsets shift after deletion)
  let anchorNode: Text | null = null;
  let anchorOffset = 0;
  let anchorBefore: Node | null = null; // insert before this node when no text anchor exists
  const firstDel = old.refs[delFrom];
  if (firstDel?.node) {
    anchorNode = firstDel.node;
    anchorOffset = firstDel.offset;
  } else if (delFrom > 0 && old.refs[delFrom - 1]?.node) {
    anchorNode = old.refs[delFrom - 1].node;
    anchorOffset = old.refs[delFrom - 1].offset + 1;
  } else if (firstDel?.br) {
    anchorBefore = firstDel.br;
  } else if (delFrom > 0 && old.refs[delFrom - 1]?.br) {
    anchorBefore = old.refs[delFrom - 1].br!.nextSibling;
  }

  // Delete the old span (group by text node, delete from the end so offsets stay valid)
  const perNode = new Map<Text, number[]>();
  const brsToRemove: Element[] = [];
  for (let i = delFrom; i < delTo; i++) {
    const r = old.refs[i];
    if (r.node) {
      // A collapsed whitespace run maps to its first char; remove the whole run
      const list = perNode.get(r.node) || [];
      list.push(r.offset);
      let j = r.offset + 1;
      while (old.text[i] === ' ' && j < r.node.data.length && /[\s\u00a0]/.test(r.node.data[j])) {
        list.push(j);
        j++;
      }
      perNode.set(r.node, list);
    } else if (r.br) {
      brsToRemove.push(r.br);
    }
  }
  let anchorShift = 0;
  perNode.forEach((offsets, node) => {
    const sorted = Array.from(new Set(offsets)).sort((a, b) => b - a);
    for (const off of sorted) {
      node.deleteData(off, 1);
      if (node === anchorNode && off < anchorOffset) anchorShift++;
    }
  });
  anchorOffset -= anchorShift;

  // Insert the replacement
  if (insertRaw) {
    const parts = insertRaw.split('\n');
    const frag = doc.createDocumentFragment();
    parts.forEach((part, idx) => {
      if (idx > 0) frag.appendChild(doc.createElement('br'));
      if (part) frag.appendChild(doc.createTextNode(part));
    });
    if (anchorNode && anchorNode.parentNode) {
      const tail = anchorNode.splitText(Math.max(0, Math.min(anchorOffset, anchorNode.data.length)));
      tail.parentNode!.insertBefore(frag, tail);
    } else if (anchorBefore && anchorBefore.parentNode) {
      anchorBefore.parentNode.insertBefore(frag, anchorBefore);
    } else {
      el.appendChild(frag);
    }
  }
  brsToRemove.forEach((br) => br.parentNode?.removeChild(br));
  el.normalize();
  return true;
}

/**
 * Applies a visible-text edit to a raw HTML fragment by DOM, preserving all markup outside the edited span.
 * Returns `replaced: false` (and the untouched html) when the DOM is unavailable or the text cannot be located.
 */
export function applyTextEditToHtml(
  rawHtml: string,
  originalText: string,
  nextText: string,
  occurrenceIndex = 0
): { html: string; replaced: boolean } {
  if (!rawHtml || typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return { html: rawHtml, replaced: false };
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = rawHtml;
  const root = tpl.content;
  const holder = document.createElement('div');
  holder.appendChild(root);

  const matches = findTextMatches(holder, originalText);
  const el = matches[occurrenceIndex] || (matches.length === 1 ? matches[0] : null);
  if (!el) return { html: rawHtml, replaced: false };
  const changed = patchElementText(el, nextText);
  if (!changed) return { html: rawHtml, replaced: true };
  return { html: holder.innerHTML, replaced: true };
}

/**
 * Geometric hit-test: the smallest element inside `scope` that directly owns visible text and whose box
 * contains (or is within `slack` px of) the pointer. Works even when decorative overlays, gradients or
 * `pointer-events:none` rules sit on top of the text, which defeats `event.target`.
 */
export function pickTextElementAtPoint(
  scope: Element,
  point: { clientX: number; clientY: number },
  slack = 6
): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  scope.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const tag = el.tagName.toUpperCase();
    if (SKIP_TAGS.has(tag) || tag === 'BR') return;
    const ownsText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && collapse(n.textContent || ''));
    if (!ownsText) return;
    const r = el.getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) return;
    const dx = point.clientX < r.left ? r.left - point.clientX : point.clientX > r.right ? point.clientX - r.right : 0;
    const dy = point.clientY < r.top ? r.top - point.clientY : point.clientY > r.bottom ? point.clientY - r.bottom : 0;
    const dist = Math.hypot(dx, dy);
    if (dist > slack) return;
    const score = dist * 1e6 + r.width * r.height;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  });
  if (!best) return null;
  // Prefer the block-level sentence container over an inline fragment (<strong> inside <p>)
  let curr: HTMLElement = best;
  while (
    curr.parentElement &&
    curr.parentElement !== scope &&
    /^(SPAN|STRONG|B|EM|I|SMALL|MARK|U|SUB|SUP|A|CODE)$/.test(curr.tagName.toUpperCase()) &&
    !curr.parentElement.querySelector(BLOCK_SELECTOR)
  ) {
    curr = curr.parentElement;
  }
  return curr;
}
