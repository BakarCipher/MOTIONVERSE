import { useEffect, useRef } from 'react';
import gsap from 'gsap';
export default function Pointer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!media.matches || !ref.current) return;
    const element = ref.current;
    document.body.classList.add('custom-pointer');
    const x = gsap.quickTo(element, 'x', { duration: 0.2, ease: 'power3.out' }),
      y = gsap.quickTo(element, 'y', { duration: 0.2, ease: 'power3.out' });
    let magnetic: HTMLElement | null = null;
    const move = (event: PointerEvent) => {
      x(event.clientX);
      y(event.clientY);
      element.style.opacity = '1';
      const target = (event.target as HTMLElement).closest('a,button,input,select,textarea,canvas');
      element.classList.toggle('pointer-active', !!target);
      const button = (event.target as HTMLElement).closest<HTMLElement>('.button');
      if (magnetic && magnetic !== button) magnetic.style.translate = '';
      magnetic = button;
      if (button) {
        const bounds = button.getBoundingClientRect();
        button.style.translate = `${(event.clientX - bounds.left - bounds.width / 2) * 0.12}px ${(event.clientY - bounds.top - bounds.height / 2) * 0.18}px`;
      }
    };
    const leave = () => {
      element.style.opacity = '0';
      if (magnetic) magnetic.style.translate = '';
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);
    return () => {
      document.body.classList.remove('custom-pointer');
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      if (magnetic) magnetic.style.translate = '';
      gsap.killTweensOf(element);
    };
  }, []);
  return (
    <div ref={ref} className="custom-cursor" aria-hidden="true">
      <span />
    </div>
  );
}
