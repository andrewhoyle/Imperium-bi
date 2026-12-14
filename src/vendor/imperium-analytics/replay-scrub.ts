/**
 * Session replay snapshot scrubbing.
 *
 * The recorder masks every text node and input and blocks media, but it keeps
 * element attributes as they are: `aria-label`, `title`, `alt`, `data-*` and
 * link targets can hold names, email addresses or link tokens. Recording runs
 * with `compress_events: false`, so `$snapshot_data` reaches before_send as
 * plain rrweb events, and this keeps only attributes that describe layout and
 * styling, blanks every other value, and passes link targets and the page
 * address through the caller's URL redaction.
 */

/** What the recorder always replaces with a blank box of the same size. */
export const DEFAULT_REPLAY_BLOCK_SELECTOR = 'img, video, canvas, iframe, [data-ph-block]';

/**
 * A replay text mask (for `replayMaskText`). Letters go one for one, which keeps
 * the layout; a word holding a digit becomes a fixed '***', so a figure's length
 * does not show its size.
 */
export const maskReplayText = (text: string): string =>
  text.replace(/\S+/g, (word) => (/\d/.test(word) ? '***' : '*'.repeat(word.length)));

/** Attributes kept as they are: layout, styling, state and SVG geometry, never content. */
const KEPT_ATTRIBUTES = new Set([
  'class',
  'id',
  'style',
  'type',
  'role',
  'rel',
  'media',
  'width',
  'height',
  'dir',
  'lang',
  'tabindex',
  'colspan',
  'rowspan',
  'disabled',
  'checked',
  'selected',
  'hidden',
  'open',
  'charset',
  'crossorigin',
  'xmlns',
  'viewBox',
  'viewbox',
  'd',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'points',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'transform',
  '_cssText',
]);

const CONTACT_LINK = /^\s*(?:mailto|tel|sms):/i;

/** Attributes holding an address, kept only after URL redaction. */
const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'xlink:href', 'poster']);

function scrubAttributes(
  attributes: Record<string, unknown>,
  redactUrl: (value: string) => string,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(attributes)) {
    // Non-strings are rrweb's own markers (null for a removed attribute, true for a boolean one).
    if (typeof value !== 'string' || KEPT_ATTRIBUTES.has(name) || name.startsWith('rr_')) {
      out[name] = value;
    } else if (URL_ATTRIBUTES.has(name.toLowerCase())) {
      out[name] = redactUrl(value);
    } else {
      out[name] = '';
    }
  }
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Marks an inline SVG as an icon: drawn in a recording when charts are blocked and figures scrubbed. */
export const REPLAY_ICON_ATTRIBUTE = 'data-ph-icon';

/**
 * The block selector recommended for apps showing figures (`replayBlockSelector`):
 * every inline SVG not marked as an icon replays as a blank box, so a new chart
 * is left out without anyone remembering to mark it.
 */
export const REPLAY_BLOCK_CHARTS = `svg:not([${REPLAY_ICON_ATTRIBUTE}])`;

/** The largest side, in pixels, of an SVG taken for an icon. */
const ICON_MAX_SIDE = 48;

/* ---- Figure scrubbing (`figures: true`), ported from BoardJudgement's replay-scrub. ---- */

/** Attributes kept as they are in figure mode: structure, styling and state, never content or size. */
const FIGURE_KEPT_ATTRIBUTES = new Set([
  'class',
  'id',
  'type',
  'role',
  'rel',
  'media',
  'dir',
  'lang',
  'tabindex',
  'colspan',
  'rowspan',
  'disabled',
  'checked',
  'selected',
  'hidden',
  'open',
  'charset',
  'crossorigin',
  'xmlns',
  'viewBox',
  'viewbox',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  '_cssText',
]);

/** The box an element is given. Kept on an ordinary element, blanked on a shape inside a chart. */
const SIZE_ATTRIBUTES = new Set(['width', 'height']);

/** What draws an SVG shape: kept only inside an icon. */
const GEOMETRY_ATTRIBUTES = new Set([
  'd',
  'points',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'transform',
]);

/**
 * Inline style properties that say how an element looks. Anything that sizes or
 * places it (width, height, flex, grid tracks, offsets, transforms, custom
 * properties, gradients) can be a figure drawn as a bar or a meter, so it is left
 * out. Layout that comes from a class is in the stylesheet and stays.
 */
const STYLE_KEPT = new Set([
  'align-content',
  'align-items',
  'align-self',
  'appearance',
  'background',
  'background-color',
  'border-collapse',
  'box-shadow',
  'box-sizing',
  'color',
  'column-gap',
  'cursor',
  'display',
  'flex-direction',
  'flex-wrap',
  'gap',
  'justify-content',
  'justify-items',
  'justify-self',
  'letter-spacing',
  'line-height',
  'place-content',
  'place-items',
  'place-self',
  'pointer-events',
  'position',
  'resize',
  'row-gap',
  'table-layout',
  'vertical-align',
  'visibility',
  'white-space',
  'word-break',
  'z-index',
  '-webkit-font-smoothing',
]);
const STYLE_KEPT_PREFIXES = [
  'border',
  'font',
  'list-style',
  'margin',
  'outline',
  'overflow',
  'padding',
  'text-',
];

/** A proportion, a computed value or an image: each can carry a figure, whatever the property. */
const STYLE_VALUE_REFUSED = /%|calc\(|gradient\(|url\(/i;

const styleKept = (property: string, value: string): boolean => {
  const name = property.trim().toLowerCase();
  if (name.startsWith('--')) return false;
  if (!STYLE_KEPT.has(name) && !STYLE_KEPT_PREFIXES.some((p) => name.startsWith(p))) return false;
  if (STYLE_VALUE_REFUSED.test(value)) return false;
  // A font is often named through a custom property. Anywhere else one stands in for a value.
  return name === 'font-family' || !/var\(/i.test(value);
};

/** Splits `a: b; c: d` into declarations, reading a semicolon inside brackets or quotes as text. */
const declarations = (style: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < style.length; i++) {
    const ch = style[i];
    if (quote) {
      if (ch === '\\') i += 1;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ';' && depth === 0) {
      out.push(style.slice(start, i));
      start = i + 1;
    }
  }
  out.push(style.slice(start));
  return out;
};

const scrubStyleText = (style: string): string =>
  declarations(style)
    .map((declaration) => {
      const colon = declaration.indexOf(':');
      if (colon === -1) return null;
      const property = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      return property && value && styleKept(property, value) ? `${property}: ${value}` : null;
    })
    .filter((d): d is string => d !== null)
    .join('; ');

/** A style change arrives as `{ property: value | [value, priority] | false }` (false: removed). */
const scrubStyleChange = (style: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [property, change] of Object.entries(style)) {
    const value: unknown = Array.isArray(change) ? change[0] : change;
    if (typeof value === 'string' && styleKept(property, value)) out[property] = change;
  }
  return out;
};

/** What is known about the element an attribute set belongs to. */
interface Place {
  /** Its drawing may be kept: an icon's root, or a shape inside one. */
  readonly icon: boolean;
  /** A shape inside an SVG, or one added with no SVG around it. */
  readonly shape: boolean;
  /** No element is named (an attribute change), so nothing is assumed about it. */
  readonly unknown: boolean;
}

const UNKNOWN: Place = { icon: false, shape: false, unknown: true };
const ORDINARY: Place = { icon: false, shape: false, unknown: false };

function scrubFigureAttributes(
  attributes: Record<string, unknown>,
  redactUrl: (value: string) => string,
  place: Place,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'style') {
      out[name] =
        typeof value === 'string'
          ? scrubStyleText(value)
          : isPlainObject(value)
            ? scrubStyleChange(value)
            : value;
    } else if (typeof value !== 'string' || FIGURE_KEPT_ATTRIBUTES.has(name) || name.startsWith('rr_')) {
      // Non-strings are rrweb's own markers (null for a removed attribute, true for a boolean one).
      out[name] = value;
    } else if (GEOMETRY_ATTRIBUTES.has(name)) {
      out[name] = place.icon ? value : '';
    } else if (SIZE_ATTRIBUTES.has(name)) {
      out[name] = place.icon || !(place.shape || place.unknown) ? value : '';
    } else if (URL_ATTRIBUTES.has(name.toLowerCase())) {
      out[name] = redactUrl(value);
    } else {
      out[name] = '';
    }
  }
  return out;
}

const pixels = (value: unknown): number =>
  typeof value === 'string' && /^\d+(?:\.\d+)?(?:px)?$/.test(value.trim())
    ? Number.parseFloat(value)
    : Number.NaN;

/** An SVG marked as an icon and small enough to be one. A chart carrying the mark is still a chart. */
const isIcon = (attributes: unknown): boolean =>
  isPlainObject(attributes) &&
  REPLAY_ICON_ATTRIBUTE in attributes &&
  pixels(attributes['width']) <= ICON_MAX_SIDE &&
  pixels(attributes['height']) <= ICON_MAX_SIDE;

export interface SnapshotScrubOptions {
  /**
   * Also strips what can carry a figure: SVG drawing data (kept only under a small
   * icon root marked data-ph-icon), the size of shapes inside an SVG (and in
   * attribute changes, which name no element), and every inline style declaration
   * that sizes or places an element (widths, offsets, transforms, custom
   * properties, percentages, calc(), gradients, url()). Full snapshots, added
   * nodes and attribute changes alike.
   */
  figures?: boolean | undefined;
}

/**
 * Scrubs replay snapshot data: element attributes (in full snapshots, added
 * nodes and attribute changes) and every `href` (the page address in meta and
 * URL-change events). Text was masked by the recorder before it got here.
 */
export function scrubSnapshotData(
  data: unknown,
  redactUrl: (value: string) => string,
  options: SnapshotScrubOptions = {},
): unknown {
  // A contact link's address is the personal part, whatever the caller's redaction does.
  const redact = (value: string) =>
    CONTACT_LINK.test(value) ? value.replace(/:[\s\S]*$/, ':') : redactUrl(value);
  return options.figures ? walkFigures(data, redact, null) : walk(data, redact);
}

function walk(data: unknown, redactUrl: (value: string) => string): unknown {
  if (Array.isArray(data)) return data.map((item) => walk(item, redactUrl));
  if (!isPlainObject(data)) return data;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'attributes' && isPlainObject(value)) out[key] = scrubAttributes(value, redactUrl);
    else if (key === 'href' && typeof value === 'string') out[key] = redactUrl(value);
    else out[key] = walk(value, redactUrl);
  }
  return out;
}

/** `inside` is the nearest SVG this node sits in, within the same snapshot: null outside any. */
function walkFigures(
  data: unknown,
  redactUrl: (value: string) => string,
  inside: { readonly icon: boolean } | null,
): unknown {
  if (Array.isArray(data)) return data.map((item) => walkFigures(item, redactUrl, inside));
  if (!isPlainObject(data)) return data;

  const tag = typeof data['tagName'] === 'string' ? data['tagName'].toLowerCase() : null;
  const root = tag === 'svg';
  const icon = root ? isIcon(data['attributes']) : (inside?.icon ?? false);
  const place: Place =
    tag === null
      ? UNKNOWN
      : root
        ? // The root keeps its own box, which is where the chart sits on the page.
          { icon, shape: false, unknown: false }
        : inside !== null || data['isSVG'] === true
          ? { icon, shape: true, unknown: false }
          : ORDINARY;
  const within = root ? { icon } : tag === null ? inside : place.shape ? { icon } : null;

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'attributes' && isPlainObject(value)) {
      out[key] = scrubFigureAttributes(value, redactUrl, place);
    } else if (key === 'href' && typeof value === 'string') out[key] = redactUrl(value);
    else out[key] = walkFigures(value, redactUrl, within);
  }
  return out;
}
