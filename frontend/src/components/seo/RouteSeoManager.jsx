import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_ORIGIN = 'https://auction-arena-11.pages.dev';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/images/hero_stadium_night.jpg`;

const ROUTE_SEO = {
  '/': {
    title: 'Auction Arena XI (Auction Arena 11) — Free Multiplayer Cricket Auction Game',
    description:
      'Play Auction Arena XI (Auction Arena 11) — a free online multiplayer cricket auction game. Create private rooms with friends, build your custom franchise with a ₹120 Cr virtual purse, bid live in real time, and get AI-powered Playing XI rankings.',
    canonical: `${SITE_ORIGIN}/`,
    robots: 'index, follow',
  },
  '/login': {
    title: 'Login — Auction Arena XI (Auction Arena 11)',
    description:
      'Sign in to Auction Arena XI (Auction Arena 11) to create private cricket auction rooms, join friends, and manage your franchise.',
    canonical: `${SITE_ORIGIN}/login`,
    robots: 'index, follow',
  },
  '/signup': {
    title: 'Sign Up Free — Auction Arena XI (Auction Arena 11)',
    description:
      'Create a free Auction Arena XI (Auction Arena 11) account and host your own live multiplayer cricket auction room with a ₹120 Cr virtual purse.',
    canonical: `${SITE_ORIGIN}/signup`,
    robots: 'index, follow',
  },
  '/register': {
    title: 'Sign Up Free — Auction Arena XI (Auction Arena 11)',
    description:
      'Create a free Auction Arena XI (Auction Arena 11) account and host your own live multiplayer cricket auction room with a ₹120 Cr virtual purse.',
    canonical: `${SITE_ORIGIN}/signup`,
    robots: 'index, follow',
  },
  '/privacy-policy': {
    title: 'Privacy Policy — Auction Arena XI (Auction Arena 11)',
    description:
      'Read how Auction Arena XI (Auction Arena 11) collects, protects, and automatically deletes completed auction room data.',
    canonical: `${SITE_ORIGIN}/privacy-policy`,
    robots: 'index, follow',
  },
  '/privacy': {
    title: 'Privacy Policy — Auction Arena XI (Auction Arena 11)',
    description:
      'Read how Auction Arena XI (Auction Arena 11) collects, protects, and automatically deletes completed auction room data.',
    canonical: `${SITE_ORIGIN}/privacy-policy`,
    robots: 'index, follow',
  },
  '/terms-and-conditions': {
    title: 'Terms and Conditions — Auction Arena XI (Auction Arena 11)',
    description:
      'Review the fair-play rules, squad limits, bidding rules, and terms for playing Auction Arena XI (Auction Arena 11).',
    canonical: `${SITE_ORIGIN}/terms-and-conditions`,
    robots: 'index, follow',
  },
  '/terms': {
    title: 'Terms and Conditions — Auction Arena XI (Auction Arena 11)',
    description:
      'Review the fair-play rules, squad limits, bidding rules, and terms for playing Auction Arena XI (Auction Arena 11).',
    canonical: `${SITE_ORIGIN}/terms-and-conditions`,
    robots: 'index, follow',
  },
};

function upsertMeta(selector, attrs, content) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => tag.setAttribute(k, v));
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function resolveSeo(pathname) {
  if (ROUTE_SEO[pathname]) return ROUTE_SEO[pathname];

  const isPrivateAppRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/lobby') ||
    pathname.startsWith('/rooms');

  if (isPrivateAppRoute) {
    return {
      title: 'Auction Arena XI',
      description:
        'Private multiplayer cricket auction room and dashboard on Auction Arena XI (Auction Arena 11).',
      canonical: `${SITE_ORIGIN}/`,
      robots: 'noindex, nofollow',
    };
  }

  return {
    title: 'Page Not Found (404) — Auction Arena XI',
    description: 'The page you requested could not be found on Auction Arena XI.',
    canonical: `${SITE_ORIGIN}/`,
    robots: 'noindex, nofollow',
  };
}

export default function RouteSeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = resolveSeo(pathname);
    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: 'description' }, meta.description);
    upsertMeta('meta[name="robots"]', { name: 'robots' }, meta.robots);
    upsertCanonical(meta.canonical);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, meta.title);
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, meta.description);
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, meta.canonical);
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, DEFAULT_IMAGE);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, meta.title);
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, meta.description);
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, DEFAULT_IMAGE);
  }, [pathname]);

  return null;
}
