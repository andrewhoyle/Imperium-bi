/**
 * Autocaptured elements reduced to their tag and position among their siblings
 * (`elementDetail: 'tag-and-position'`). An app that shows a client's own records
 * carries them in attributes too: a link's query, a slider's `aria-valuetext`, a
 * select named after an account code, a bar's inline width. PostHog is told to
 * send no attribute (`mask_all_element_attributes`); this holds the same line in
 * before_send if it ever does.
 */

const TAG_NAME = /^[a-z][a-z0-9-]*$/i;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** `$elements` rebuilt as `{ tag_name, nth_child, nth_of_type }` items, nothing else. */
export function elementsTagAndPosition(elements: unknown): Record<string, unknown>[] {
  return (Array.isArray(elements) ? elements : []).map((el) => {
    const out: Record<string, unknown> = {};
    if (!isRecord(el)) return out;
    if (typeof el['tag_name'] === 'string' && TAG_NAME.test(el['tag_name'])) {
      out['tag_name'] = el['tag_name'];
    }
    for (const key of ['nth_child', 'nth_of_type'] as const) {
      if (typeof el[key] === 'number') out[key] = el[key];
    }
    return out;
  });
}

/** One element of `$elements_chain`: `tag.class.class:key="value"key="value"`, quotes escaped as \". */
const CHAIN_ELEMENT = /([a-z][a-z0-9-]*)((?:\.[^.:;"]*)*):((?:[^"=;]+="(?:[^"\\]|\\.)*")*)(?:;|$)/iy;
const CHAIN_PAIR = /([^"=;]+)="((?:[^"\\]|\\.)*)"/y;
const CHAIN_POSITIONS = ['nth-child', 'nth-of-type'] as const;

/**
 * `$elements_chain` rebuilt from each element's tag and positions alone. A string
 * that does not read as a chain is dropped whole (returns '').
 */
export function elementsChainTagAndPosition(chain: unknown): string {
  if (typeof chain !== 'string') return '';
  const out: string[] = [];
  let at = 0;
  while (at < chain.length) {
    CHAIN_ELEMENT.lastIndex = at;
    const element = CHAIN_ELEMENT.exec(chain);
    if (!element) return '';
    // Each value is consumed whole, so a position is only ever read from the element's own keys.
    const pairs = element[3] ?? '';
    const positions = new Map<string, string>();
    let p = 0;
    while (p < pairs.length) {
      CHAIN_PAIR.lastIndex = p;
      const pair = CHAIN_PAIR.exec(pairs);
      if (!pair) return '';
      const [, key = '', value = ''] = pair;
      if (CHAIN_POSITIONS.some((k) => k === key) && /^\d+$/.test(value)) positions.set(key, value);
      p = CHAIN_PAIR.lastIndex;
    }
    out.push(`${element[1]}:${CHAIN_POSITIONS.map((k) => `${k}="${positions.get(k) ?? '0'}"`).join('')}`);
    at = CHAIN_ELEMENT.lastIndex;
  }
  return out.join(';');
}
