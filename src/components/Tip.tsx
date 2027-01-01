import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Lang } from '../types';
import { getTipText, type TipKey } from '../tips';
import { RichMath } from './MathTex';

interface TipsCtxValue {
  enabled: boolean;
  lang: Lang;
}

const TipsContext = createContext<TipsCtxValue>({ enabled: false, lang: 'en' });

export function TipsProvider({
  enabled,
  lang,
  children,
}: {
  enabled: boolean;
  lang: Lang;
  children: ReactNode;
}) {
  return <TipsContext.Provider value={{ enabled, lang }}>{children}</TipsContext.Provider>;
}

interface PopPos {
  left: number;
  top: number;
  placement: 'above' | 'below';
}

export function Tip({
  id,
  unstyled = false,
  children,
}: {
  id: TipKey;
  unstyled?: boolean;
  children: ReactNode;
}) {
  const { enabled, lang } = useContext(TipsContext);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const [pos, setPos] = useState<PopPos | null>(null);

  useEffect(() => {
    if (!enabled) setPos(null);
  }, [enabled]);

  if (!enabled) return <>{children}</>;

  const show = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const halfMaxW = 160;
    const clampedX = Math.max(halfMaxW + 12, Math.min(window.innerWidth - halfMaxW - 12, centerX));
    const placement: 'above' | 'below' = rect.top < 110 ? 'below' : 'above';
    setPos({
      left: clampedX,
      top: placement === 'above' ? rect.top - 8 : rect.bottom + 8,
      placement,
    });
  };

  const hide = () => setPos(null);

  return (
    <>
      <span
        ref={triggerRef}
        className={unstyled ? undefined : 'tip-term'}
        tabIndex={unstyled ? undefined : 0}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {pos &&
        createPortal(
          <div
            className={`tip-popover is-${pos.placement}`}
            role="tooltip"
            style={{ left: pos.left, top: pos.top }}
          >
            <RichMath text={getTipText(id, lang)} />
          </div>,
          document.body
        )}
    </>
  );
}
