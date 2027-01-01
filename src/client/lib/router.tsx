import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

const NAV_EVENT = 'tagana:navigate';

export function navigate(to: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (replace) {
    window.history.replaceState(null, '', to);
  } else {
    window.history.pushState(null, '', to);
  }
  window.dispatchEvent(new Event(NAV_EVENT));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function useLocation(): string {
  const [path, setPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener('popstate', sync);
    window.addEventListener(NAV_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(NAV_EVENT, sync);
    };
  }, []);

  return path;
}

export interface LinkProps {
  href: string;
  class?: string;
  className?: string;
  title?: string;
  onClick?: (e: MouseEvent) => void;
  children?: ComponentChildren;
}

export function Link({ href, class: cls, className, title, onClick, children }: LinkProps) {
  const handleClick = (e: MouseEvent) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0 ||
      href.startsWith('#') ||
      href.startsWith('http') ||
      href.startsWith('/api/')
    ) {
      return;
    }
    e.preventDefault();
    navigate(href);
  };

  return (
    <a href={href} class={cls ?? className} title={title} onClick={handleClick}>
      {children}
    </a>
  );
}
