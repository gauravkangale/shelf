import { useEffect, useRef } from 'react';
import './ShelfCursor.css';

export default function ShelfCursor() {
  const cursorRef = useRef(null);
  useEffect(() => {
    const cursor = cursorRef.current;
    const root = document.documentElement;
    const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const quill = cursor.querySelector('svg');
    let lastX = null, lastY = null, settle = 0, tap;
    const hide = () => {
      root.classList.remove('shelf-custom-cursor');
      cursor.dataset.visible = 'false';
      cursor.dataset.pressed = 'false';
      lastX = lastY = null;
      clearTimeout(settle);
      tap?.cancel();
    };
    const onMove = event => {
      if (!motion.matches || event.pointerType !== 'mouse') { hide(); return; }
      const target = event.target instanceof Element ? event.target : null;
      const action = !!target?.closest('button, a[href], [role="button"], [role="switch"], [role="checkbox"], summary, label, [tabindex="0"], select, input');
      cursor.dataset.action = String(action);
      const dx = lastX === null ? 0 : event.clientX - lastX;
      const dy = lastY === null ? 0 : event.clientY - lastY;
      lastX = event.clientX; lastY = event.clientY;
      // The nib remains anchored to the actual click point. Only its feather sways.
      cursor.style.transform = 'translate3d(' + (event.clientX - 4) + 'px,' + (event.clientY - 28) + 'px,0)';
      cursor.style.setProperty('--quill-lean', Math.max(-19,Math.min(19,dx*.57-dy*.28))+'deg');
      cursor.style.setProperty('--quill-bend', Math.max(-2,Math.min(2,dy*.08))+'px');
      clearTimeout(settle);
      settle = window.setTimeout(()=>{
        cursor.style.setProperty('--quill-lean','0deg');
        cursor.style.setProperty('--quill-bend','0px');
      },70);
      cursor.dataset.visible = 'true';
      root.classList.add('shelf-custom-cursor');
    };
    const press = event => {
      if (event.pointerType !== 'mouse') return;
      onMove(event);
      if (cursor.dataset.visible === 'true') {
        cursor.dataset.pressed = 'true';
        tap?.cancel();
        tap = quill.animate([
          { transform:'rotate(0deg) scale(1)' },
          { transform:'rotate(15deg) scale(.82)', offset:.28 },
          { transform:'rotate(-10deg) scale(1.08)', offset:.61 },
          { transform:'rotate(4deg) scale(.98)', offset:.83 },
          { transform:'rotate(0deg) scale(1)' }
        ],{duration:440,easing:'cubic-bezier(.2,.75,.25,1)'});
      }
    };
    const release = () => { cursor.dataset.pressed = 'false'; };
    const onVisibility = () => { if (document.hidden) hide(); };
    window.addEventListener('pointermove',onMove,{passive:true,capture:true});
    window.addEventListener('pointerover',onMove,{passive:true,capture:true});
    window.addEventListener('pointerdown',press,{passive:true,capture:true});
    window.addEventListener('pointerup',release,{passive:true,capture:true});
    window.addEventListener('pointercancel',hide);
    window.addEventListener('blur',hide);
    document.documentElement.addEventListener('pointerleave',hide);
    document.addEventListener('visibilitychange',onVisibility);
    motion.addEventListener('change',hide);
    return () => {
      hide();
      window.removeEventListener('pointermove',onMove,true);
      window.removeEventListener('pointerover',onMove,true);
      window.removeEventListener('pointerdown',press,true);
      window.removeEventListener('pointerup',release,true);
      window.removeEventListener('pointercancel',hide);
      window.removeEventListener('blur',hide);
      document.documentElement.removeEventListener('pointerleave',hide);
      document.removeEventListener('visibilitychange',onVisibility);
      motion.removeEventListener('change',hide);
    };
  }, []);
  return <span ref={cursorRef} className="shelf-ink-cursor" aria-hidden="true" data-visible="false" data-action="false" data-pressed="false">
    <span className="shelf-ink-ripple"/>
    <span className="shelf-quill-sway">
      <svg className="shelf-ink-quill" width="32" height="32" viewBox="0 0 32 32" fill="none">
        <path className="shelf-quill-body" d="M9 22.4C7.8 19.2 8.2 16.1 10.2 12.9L10.8 15.9C11.1 11.2 13.7 8.1 17.2 5.8L16.6 9.1C19.3 4.9 23.2 2.4 29.4 1.8C28.9 5.4 27.7 8.5 25.8 11.3L22.9 11.9L24.7 13.2C22.7 16.1 20.1 18.3 17.4 19.9L14.5 18.7L16 21C13.6 22.6 11.2 23.1 9 22.4Z" stroke="currentColor" strokeWidth="1.05" strokeLinejoin="round"/>
        <path d="M4 28C8.7 21.8 17.6 12.4 28.1 3.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M10.3 20.3Q10.9 17.1 10.2 14.6M12.4 18.1Q13.5 14.2 13.1 10.4M14.7 15.5Q16.3 11.8 16.2 7.8M17.1 13.2Q19 9.6 19.9 5.4M19.7 10.7Q22.4 6.7 24 3.9M11.4 20.9Q13.1 20.8 14.9 21.3M13.8 18.4Q16.3 17.7 18.8 18.4M16.2 15.8Q19.2 15 22.3 15.1M18.8 13.2Q22 12.5 24.8 10.8M21.5 10.5Q25 8.8 27.2 6.3" stroke="currentColor" strokeWidth=".64" strokeLinecap="round" opacity=".8"/>
      </svg>
    </span>
  </span>;
}