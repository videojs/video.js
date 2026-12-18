import clsx from 'clsx';
import type { ComponentProps } from 'react';

export interface ButtonProps extends ComponentProps<'button'> {
  /** Disables the button while work it started is in progress, showing a progress cursor rather than a not-allowed one. */
  loading?: boolean;
}

/**
 * The site's primary button: dark, turning to the reader's accent colour on hover and focus. A plain `<button>`
 * otherwise, so it takes every button attribute, and `type` defaults to `button` rather than `submit`.
 */
export default function Button({ type = 'button', loading = false, disabled, className, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'bg-faded-black text-manila-light dark:bg-manila-light dark:text-faded-black text-p3 intent:bg-accent intent:text-faded-black corner-squircle inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-5 font-semibold shadow-sm transition select-none disabled:opacity-60',
        loading ? 'disabled:cursor-progress' : 'disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  );
}
