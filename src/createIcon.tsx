import { forwardRef } from 'react';
import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';

export type Fill = 'outline' | 'solid' | 'tonal';

export interface Layer {
  d: string;
  evenOdd?: boolean;
  /** Set on the lighter layers of tonal icons. */
  opacity?: number;
}

export interface IconProps<F extends Fill = Fill>
  extends Omit<SVGProps<SVGSVGElement>, 'fill' | 'ref' | 'children'> {
  /** Fill style. Only the fills this icon was drawn in are accepted. Default: `outline`. */
  fill?: F;
  /** Height of the icon. Wide icons keep their proportions. Default: `24`. */
  size?: number | string;
  /** Color of the lighter layers in tonal icons. Default: the icon color at reduced opacity. */
  secondaryColor?: string;
  /** Opacity of the lighter layers in tonal icons. Defaults to `1` when `secondaryColor` is set. */
  secondaryOpacity?: number;
  /** Accessible name. Without one the icon is hidden from screen readers. */
  title?: string;
}

export type Icon<F extends Fill = Fill> = ForwardRefExoticComponent<IconProps<F> & RefAttributes<SVGSVGElement>>;

export function createIcon<F extends Fill>(
  displayName: string,
  viewWidth: number,
  fills: Record<F, Layer[]>,
): Icon<F> {
  const variants = fills as Partial<Record<Fill, Layer[]>>;

  const Component = forwardRef<SVGSVGElement, IconProps<F>>(function Icon(
    { fill, size = 24, secondaryColor, secondaryOpacity, title, ...rest },
    ref,
  ) {
    const layers = variants[fill ?? 'outline'] ?? variants.outline ?? [];
    const labelled = Boolean(title || rest['aria-label'] || rest['aria-labelledby']);
    // For sizes like "1em" the browser works out a wide icon's width from the viewBox.
    const width = viewWidth === 24 ? size : typeof size === 'number' ? (size * viewWidth) / 24 : undefined;

    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${viewWidth} 24`}
        width={width}
        height={size}
        fill="currentColor"
        role={labelled ? 'img' : undefined}
        aria-hidden={labelled ? undefined : true}
        {...rest}
      >
        {title ? <title>{title}</title> : null}
        {layers.map(({ d, evenOdd, opacity }, i) => (
          <path
            key={i}
            d={d}
            fillRule={evenOdd ? 'evenodd' : undefined}
            fill={opacity === undefined ? undefined : secondaryColor}
            opacity={opacity === undefined ? undefined : (secondaryOpacity ?? (secondaryColor ? 1 : opacity))}
          />
        ))}
      </svg>
    );
  });
  Component.displayName = displayName;
  return Component as unknown as Icon<F>;
}
