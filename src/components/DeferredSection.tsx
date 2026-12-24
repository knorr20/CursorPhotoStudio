import React, { useEffect, useRef, useState } from 'react';
import { FORCE_SECTION_MOUNT_EVENT } from '../utils/scrollToSection';

type DeferredSectionProps = {
  children: React.ReactNode;
  /** Stable anchor id used by in-page navigation (always present in the DOM). */
  sectionId?: string;
  initiallyVisible?: boolean;
  /** Start loading before the section enters viewport. */
  rootMargin?: string;
  /** Placeholder min-height to reduce layout jumps before mount. */
  minHeightClassName?: string;
  /** Optional accessible helper text shown while section is deferred. */
  placeholderText?: string;
  /**
   * When true, mount children immediately on phones and touch tablets (incl. iPad Safari)
   * so booking UI exists before the user taps "Book studio time".
   */
  eagerOnNarrowViewport?: boolean;
};

function shouldEagerMountOnViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(max-width: 767px)').matches) return true;
  // iPad / touch tablets often report >=768px width but still need the calendar in DOM.
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

const DeferredSection: React.FC<DeferredSectionProps> = ({
  children,
  sectionId,
  initiallyVisible = false,
  rootMargin = '320px',
  minHeightClassName = 'min-h-[220px]',
  placeholderText = 'Loading section',
  eagerOnNarrowViewport = false,
}) => {
  const [isVisible, setIsVisible] = useState(initiallyVisible);
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sectionId) return;
    const onForceMount = (event: Event) => {
      const detail = (event as CustomEvent<{ sectionId?: string }>).detail;
      if (detail?.sectionId === sectionId) {
        setIsVisible(true);
      }
    };
    window.addEventListener(FORCE_SECTION_MOUNT_EVENT, onForceMount);
    return () => window.removeEventListener(FORCE_SECTION_MOUNT_EVENT, onForceMount);
  }, [sectionId]);

  useEffect(() => {
    if (isVisible) return;

    if (eagerOnNarrowViewport && shouldEagerMountOnViewport()) {
      setIsVisible(true);
      return;
    }

    const node = anchorRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible, rootMargin, eagerOnNarrowViewport]);

  return (
    <div ref={anchorRef} id={sectionId} tabIndex={sectionId ? -1 : undefined}>
      {isVisible ? (
        children
      ) : (
        <div
          className={`${minHeightClassName} rounded-md border border-gray-100 bg-gray-50`}
          role="status"
          aria-live="polite"
          aria-label={placeholderText}
        />
      )}
    </div>
  );
};

export default DeferredSection;
