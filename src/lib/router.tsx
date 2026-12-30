import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type MouseEvent, type AnchorHTMLAttributes } from 'react';

export interface RouterValue {
  base: string;
  path: string;
  href: (to: string) => string;
  go: (to: string) => void;
}

const RouterCtx = createContext<RouterValue>({
  base: '/',
  path: '/',
  href: (to) => to,
  go: () => {},
});

export function normalizePath(p: string): string {
  if (!p) return '/';
  let q = p.replace(/\/index\.html?$/i, '/');
  if (!q.startsWith('/')) q = '/' + q;
  q = q.replace(/\/+$/, '');
  return q === '' ? '/' : q;
}

export function stripBase(pathname: string, base: string): string {
  let p = pathname;
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  if (b && b !== '/' && (p === b || p.startsWith(b + '/'))) {
    p = p.slice(b.length);
  }
  if (!p) p = '/';
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep raw */
  }
  return normalizePath(p);
}

export function RouterProvider({ base, initialPath, children }: { base: string; initialPath: string; children: ReactNode }) {
  const [path, setPath] = useState<string>(() => normalizePath(initialPath));

  useEffect(() => {
    const onPop = () => setPath(stripBase(window.location.pathname, base));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base]);

  // Deep links with a hash (e.g. /evidence/#control) scroll after hydration.
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    if (!h) return;
    const t = window.setTimeout(() => {
      document.getElementById(h)?.scrollIntoView();
    }, 80);
    return () => window.clearTimeout(t);
  }, []);

  const href = useCallback(
    (to: string) => {
      if (!to.startsWith('/')) return to;
      const prefix = base.endsWith('/') ? base : base + '/';
      return prefix + to.replace(/^\//, '');
    },
    [base],
  );

  const go = useCallback(
    (to: string) => {
      if (!to.startsWith('/')) {
        window.location.href = to;
        return;
      }
      const [rawPath, hash] = to.split('#');
      const qi = rawPath.indexOf('?');
      const pathOnly = qi >= 0 ? rawPath.slice(0, qi) : rawPath;
      const query = qi >= 0 ? rawPath.slice(qi) : '';
      const target = normalizePath(pathOnly);
      if (target === path) {
        if (query) {
          try {
            window.history.pushState({}, '', href(rawPath));
            window.dispatchEvent(new PopStateEvent('popstate'));
          } catch {
            window.location.href = href(to);
          }
        }
        if (hash) document.getElementById(hash)?.scrollIntoView();
        return;
      }
      try {
        window.history.pushState({}, '', href(to));
      } catch {
        window.location.href = href(target);
        return;
      }
      setPath(target);
      if (hash) {
        window.setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 0);
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    [href, path],
  );

  return <RouterCtx.Provider value={{ base, path, href, go }}>{children}</RouterCtx.Provider>;
}

export function useRouter(): RouterValue {
  return useContext(RouterCtx);
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };

export function Link({ to, children, onClick, ...rest }: LinkProps) {
  const { href, go } = useRouter();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (rest.target === '_blank') return;
    e.preventDefault();
    go(to);
  };
  return (
    <a href={href(to)} onClick={handle} {...rest}>
      {children}
    </a>
  );
}
