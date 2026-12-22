import { useEffect } from 'react';

export function useHomepageMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cleanups = [];

    if (!prefersReducedMotion) {
      // Magnetic cursor-follow on primary & secondary CTAs
      root.querySelectorAll('.magnetic-btn').forEach((btn) => {
        const handleMove = (e) => {
          if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') {
            btn.style.transform = '';
            return;
          }
          const rect = btn.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
          btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        };
        const handleLeave = () => {
          btn.style.transform = '';
        };
        btn.addEventListener('mousemove', handleMove);
        btn.addEventListener('mouseleave', handleLeave);
        cleanups.push(() => {
          btn.removeEventListener('mousemove', handleMove);
          btn.removeEventListener('mouseleave', handleLeave);
        });
      });

      // 3D perspective tilt + cursor-tracked spotlight sheen on cards
      root.querySelectorAll('.card-3d').forEach((card) => {
        const handleMove = (e) => {
          const rect = card.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const rx = (0.5 - py) * 7;
          const ry = (px - 0.5) * 7;
          card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
          card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
          card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        };
        const handleLeave = () => {
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        };
        card.addEventListener('mousemove', handleMove);
        card.addEventListener('mouseleave', handleLeave);
        cleanups.push(() => {
          card.removeEventListener('mousemove', handleMove);
          card.removeEventListener('mouseleave', handleLeave);
        });
      });

      // Cursor-tracked ambient spotlight on steady non-tilting auth cards
      root.querySelectorAll('.card-steady-spotlight').forEach((card) => {
        const handleMove = (e) => {
          const rect = card.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * 100;
          const py = ((e.clientY - rect.top) / rect.height) * 100;
          card.style.setProperty('--mx', `${px.toFixed(1)}%`);
          card.style.setProperty('--my', `${py.toFixed(1)}%`);
        };
        card.addEventListener('mousemove', handleMove);
        cleanups.push(() => {
          card.removeEventListener('mousemove', handleMove);
        });
      });
    }

    // Scroll-triggered staggered entrance animations
    const revealCards = root.querySelectorAll('.reveal-card');
    let cardObserver;
    if (!prefersReducedMotion && 'IntersectionObserver' in window && revealCards.length) {
      const vh = window.innerHeight || 900;
      revealCards.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top > vh * 0.98) {
          el.classList.add('reveal-pending');
        }
      });
      cardObserver = new IntersectionObserver(
        (entries) => {
          let batchIdx = 0;
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const delay = Math.min(batchIdx * 55, 220);
              batchIdx += 1;
              entry.target.style.transitionDelay = `${delay}ms`;
              entry.target.classList.remove('reveal-pending');
              cardObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      revealCards.forEach((el) => {
        if (el.classList.contains('reveal-pending')) {
          cardObserver.observe(el);
        }
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
      if (cardObserver) cardObserver.disconnect();
    };
  }, [rootRef]);
}
