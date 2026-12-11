import type { MarkdownHeading } from 'astro';
import clsx from 'clsx';
import { useId, useRef } from 'react';

import { useAutoScroll } from './utils';

interface TableOfContentsDesktopProps {
  headings: MarkdownHeading[];
  activeId: string;
  onNavigate: (slug: string) => void;
  className?: string;
}

export function TableOfContentsDesktop({ headings, activeId, onNavigate, className }: TableOfContentsDesktopProps) {
  const navRef = useRef<HTMLElement>(null);
  // Popover and column TOCs can coexist, so each instance needs its own anchor name.
  const activeAnchor = `--toc-active-${useId().replaceAll(/[^\w-]/g, '')}`;

  useAutoScroll({ activeId, containerRef: navRef });

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    e.preventDefault();
    onNavigate(slug);
  };

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      className={clsx('', className)}
      data-ph-capture-attribute-location="docs-toc"
    >
      <div className="py-8 pr-6">
        <h2 className="text-p3 mb-3 font-semibold select-none">On this page</h2>
        <ul className="border-line relative border-l">
          {/* One bar slides between links by following the active link's anchor. */}
          {activeId && (
            <span
              aria-hidden="true"
              className="bg-accent absolute -left-px w-px transition-[top,height] duration-300 ease-out motion-reduce:transition-none"
              style={{ positionAnchor: activeAnchor, top: 'anchor(top)', height: 'anchor-size(height)' }}
            />
          )}
          {headings.map((heading) => (
            <li key={heading.slug}>
              <a
                href={`#${heading.slug}`}
                onClick={(e) => handleClick(e, heading.slug)}
                className={clsx(
                  'text-p3 block py-1.5 leading-5 transition-colors',
                  activeId === heading.slug
                    ? 'text-accent font-semibold not-supports-[anchor-name:--a]:-ml-px not-supports-[anchor-name:--a]:border-l not-supports-[anchor-name:--a]:border-accent'
                    : 'text-muted intent:text-faded-black dark:intent:text-manila-light'
                )}
                style={{
                  paddingLeft: `calc(var(--spacing) * 4 + ${heading.depth - 2} * var(--spacing) * 4)`,
                  anchorName: activeId === heading.slug ? activeAnchor : undefined,
                }}
                aria-current={activeId === heading.slug ? 'location' : undefined}
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
