import { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';

interface MathTexProps {
  tex: string;
  display?: boolean;
  activeJ?: number | null;
  onHoverJ?: (j: number | null) => void;
  onClickJ?: (j: number, target?: EventTarget | null) => void;
  className?: string;
}

export function MathTex({
  tex,
  display = false,
  activeJ = null,
  onHoverJ,
  onClickJ,
  className = '',
}: MathTexProps) {
  const ref = useRef<HTMLSpanElement>(null);

  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: (code: string) => (code === 'htmlExtension' ? 'ignore' : 'warn'),
        trust: (ctx) => ctx.command === '\\htmlData',
      });
    } catch {
      return tex;
    }
  }, [tex, display]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nodes = el.querySelectorAll<HTMLElement>('[data-j]');
    nodes.forEach((node) => {
      const j = Number(node.getAttribute('data-j'));
      node.classList.toggle('is-hl', activeJ !== null && j === activeJ);
    });
  }, [activeJ, html]);

  const handleMouseOver = (e: React.MouseEvent) => {
    if (!onHoverJ) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-j]');
    if (target) {
      onHoverJ(Number(target.getAttribute('data-j')));
    }
  };

  const handleMouseOut = (e: React.MouseEvent) => {
    if (!onHoverJ) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-j]');
    if (target) {
      onHoverJ(null);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!onClickJ) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-j]');
    if (target) {
      onClickJ(Number(target.getAttribute('data-j')), target);
    }
  };

  return (
    <span
      ref={ref}
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      onMouseOver={handleMouseOver}
      onMouseOut={handleMouseOut}
      onClick={handleClick}
    />
  );
}

/**
 * Renders prose containing inline `$...$` LaTeX segments via KaTeX so no
 * Unicode/ASCII math mixes with rendered KaTeX equations.
 */
export function RichMath({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => text.split(/\$([^$]+)\$/g), [text]);
  return (
    <span className={className}>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? <MathTex key={idx} tex={part} /> : part
      )}
    </span>
  );
}
