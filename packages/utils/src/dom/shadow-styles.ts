import { isDocument } from './predicates';
import { supportsConstructableStyleSheets } from './supports';

/** @internal */
export type ShadowStyle = CSSStyleSheet | string;

/** @internal */
export interface EnsureGlobalStyleOptions {
  /** The tree whose styles apply to the element. Defaults to the current document. */
  root?: Document | ShadowRoot;
  /** Insert first so later cascade layers take precedence. */
  prepend?: boolean;
}

/**
 * Inject a `<style>` tag once per document or shadow root, keyed by `id`.
 *
 * @internal
 */
export function ensureGlobalStyle(id: string, css: string, options?: EnsureGlobalStyleOptions): void {
  const root = options?.root ?? globalThis.document;
  if (!root || root.getElementById(id)) return;

  const target = isDocument(root) ? root.head : root;
  const style = target.ownerDocument.createElement('style');

  style.id = id;
  style.textContent = css;

  if (options?.prepend) target.prepend(style);
  else target.append(style);
}

function isConstructableStyleSheet(value: ShadowStyle): value is CSSStyleSheet {
  return typeof globalThis.CSSStyleSheet !== 'undefined' && value instanceof globalThis.CSSStyleSheet;
}

function getStyleText(style: ShadowStyle): string {
  if (typeof style === 'string') return style;

  return Array.from(style.cssRules)
    .map((rule) => rule.cssText)
    .join('\n');
}

/**
 * Create a constructable stylesheet when available, otherwise return raw CSS.
 *
 * @internal
 */
export function createShadowStyle(css: string): ShadowStyle {
  // Skins call this while their modules evaluate, so a throw here would break every page that imports them.
  if (!supportsConstructableStyleSheets()) return css;

  const sheet = new globalThis.CSSStyleSheet();

  sheet.replaceSync(css);
  return sheet;
}

/**
 * Apply styles to a shadow root using `adoptedStyleSheets` when available, falling back to `<style>` injection.
 *
 * @internal
 */
export function applyShadowStyles(shadowRoot: ShadowRoot, styles: ShadowStyle[]): void {
  if (styles.every(isConstructableStyleSheet) && 'adoptedStyleSheets' in shadowRoot) {
    shadowRoot.adoptedStyleSheets = styles;
    return;
  }

  const doc = shadowRoot.ownerDocument;

  for (const styleText of styles.map(getStyleText)) {
    const style = doc.createElement('style');

    style.textContent = styleText;
    shadowRoot.appendChild(style);
  }
}
