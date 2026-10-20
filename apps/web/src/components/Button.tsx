import type { ButtonHTMLAttributes } from 'react';

/** DESIGN.md §3·§5: 높이 52px, 모서리 4px, 1px --ink 테두리. 누르면 1px 아래로 */
export const buttonClass = (variant: 'primary' | 'secondary') =>
  `flex h-13 w-full items-center justify-center rounded-control border border-ink px-3 text-center text-base font-bold break-keep active:translate-y-px ${
    variant === 'primary' ? 'bg-ink text-paper' : 'bg-paper text-ink'
  }`;

export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...rest} />;
}
