export const FORCE_SECTION_MOUNT_EVENT = 'studio:force-section-mount';

const HEADER_OFFSET_PX = 72;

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
function useInstantScroll(): boolean {
  if (prefersReducedMotion()) return true;
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function scrollElementIntoView(element: HTMLElement): void {
  const top = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET_PX;

  if (useInstantScroll()) {
    window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    return;
  }

  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Scroll to a page section, waiting for lazy-mounted targets (calendar on iPad). */
export async function scrollToSection(sectionId: string): Promise<void> {
  requestSectionMount(sectionId);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const element = document.getElementById(sectionId);
    if (element) {
      scrollElementIntoView(element);
      return;
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  }
}
