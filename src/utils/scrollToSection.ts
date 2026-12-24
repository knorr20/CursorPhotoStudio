export const FORCE_SECTION_MOUNT_EVENT = 'studio:force-section-mount';

const HEADER_OFFSET_PX = 72;
let lastScroll = 0;

/** Ask lazy/deferred sections (e.g. calendar) to mount before scrolling. */
export function requestSectionMount(sectionId: string): void {
  window.dispatchEvent(
    new CustomEvent(FORCE_SECTION_MOUNT_EVENT, { detail: { sectionId } }),
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Safari iOS often ignores smooth scrollIntoView; use instant scroll there. */
function shouldScrollInstantly(): boolean {
  if (prefersReducedMotion()) return true;
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function scrollElementIntoView(element: HTMLElement): void {
  const top = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET_PX;

  if (shouldScrollInstantly()) {
    window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    return;
  }

  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Scroll to a page section, waiting for lazy-mounted targets (calendar on iPad). */
export async function scrollToSection(sectionId: string): Promise<void> {
  const sequence = ++lastScroll;
  // The deferred calendar changes the height above Contact by several hundred pixels.
  const afterCalendar = sectionId === 'contact' || sectionId === 'booking-review';
  if (afterCalendar || sectionId === 'booking') requestSectionMount('booking');
  else requestSectionMount(sectionId);

  for (let attempt = 0; attempt < 240; attempt += 1) {
    if (sequence !== lastScroll) return;
    if (attempt % 12 === 1 && (afterCalendar || sectionId === 'booking')) requestSectionMount('booking');
    const element = document.getElementById(sectionId);
    const ready = document.getElementById('equipment') && (!(afterCalendar || sectionId === 'booking') || document.querySelector('#booking > section'));
    if (element && (sectionId === 'home' || ready || attempt === 239)) {
      await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 600))]);
      if (sequence === lastScroll && element.isConnected) scrollElementIntoView(element);
      return;
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  }
}
