import { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronUp } from 'lucide-react';

const THRESHOLD = 320;

export function useScrollContainer() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setShow(el.scrollTop > THRESHOLD);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = useCallback(() => {
    ref.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return { ref, show, scrollToTop };
}

export function ScrollToTopButton({
  show,
  onClick,
}: {
  show: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Scroll to top"
      className={`
        fixed bottom-6 right-6 z-50
        w-9 h-9 rounded-full
        flex items-center justify-center
        bg-card border border-foreground/20
        text-foreground/70 hover:text-foreground
        hover:border-foreground/40
        shadow-md hover:shadow-lg
        transition-all duration-200 ease-out
        ${show ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none'}
      `}
    >
      <ChevronUp size={15} strokeWidth={2.2} />
    </button>
  );
}
