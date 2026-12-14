import clsx from 'clsx';
import type { ComponentProps } from 'react';

export type CalloutSide = 'top' | 'right' | 'bottom' | 'left';

export interface CalloutProps extends ComponentProps<'div'> {
  /** Which side of the point the bubble sits on. */
  side: CalloutSide;
}

/**
 * A dot on a point, a leader line, and a bubble of text, as in an annotated drawing. The callout's own position is the
 * point: place it with `top`/`left` or a `transform`, usually from {@link calloutPoint}.
 */
export function Callout({ side, className, children, ...props }: CalloutProps) {
  const vertical = side === 'top' || side === 'bottom';

  return (
    <div
      className={clsx(
        'absolute top-0 left-0',
        'before:absolute before:-top-0.75 before:-left-0.75 before:size-1.5 before:rounded-full before:bg-orange before:ring-2 before:ring-manila-light dark:before:ring-faded-black',
        className
      )}
      data-side={side}
      {...props}
    >
      {/*
       * The dot is 6px with a 2px ring, so the line starts 5px (1.25) from the point and runs to the bubble 1.5rem (6)
       * out. The 1px line is pulled back half its width so it centres on the dot.
       */}
      <span
        className={clsx(
          'absolute bg-faded-black dark:bg-manila-light',
          vertical ? 'left-0 h-4.75 w-px -translate-x-1/2' : 'top-0 h-px w-4.75 -translate-y-1/2',
          {
            'bottom-1.25': side === 'top',
            'left-1.25': side === 'right',
            'top-1.25': side === 'bottom',
            'right-1.25': side === 'left',
          }
        )}
      />
      <span
        className={clsx(
          'absolute grid gap-0.5 rounded-sm bg-faded-black px-2 py-1.25 whitespace-nowrap text-manila-light shadow-lg dark:bg-manila-light dark:text-faded-black',
          vertical ? 'left-0 -translate-x-1/2' : 'top-0 -translate-y-1/2',
          {
            'bottom-6': side === 'top',
            'left-6': side === 'right',
            'top-6': side === 'bottom',
            'right-6 justify-items-end': side === 'left',
          }
        )}
      >
        {children}
      </span>
    </div>
  );
}

/** A small uppercase heading for a callout's bubble. */
export function CalloutTitle({ className, ...props }: ComponentProps<'span'>) {
  return <span className={clsx('font-display text-p5 tracking-wide uppercase opacity-70', className)} {...props} />;
}

/**
 * Where a callout on `side` of `target` sits within `within`: the middle of that edge, snapped to device pixels so the
 * dot and the line through it stay crisp.
 */
export function calloutPoint(
  target: DOMRectReadOnly,
  side: CalloutSide,
  within: DOMRectReadOnly
): [x: number, y: number] {
  const snap = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio;
  const middleX = target.left + target.width / 2;
  const middleY = target.top + target.height / 2;
  const points = {
    top: [middleX, target.top],
    right: [target.right, middleY],
    bottom: [middleX, target.bottom],
    left: [target.left, middleY],
  } as const;
  const [x, y] = points[side];

  return [snap(x - within.left), snap(y - within.top)];
}
