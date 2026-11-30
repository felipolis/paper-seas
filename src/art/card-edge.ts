/**
 * The side of a printed card (its stock's thickness), the same for the cards (popup/card.ts) and the Blender models
 * (tools/art/pack-atlas.mjs, which imports this module in Node: it imports nothing).
 */

/**
 * The card's shadowed side: the print's own tone (its mean colour) scaled to this brightness (sRGB luma, 0..1), and
 * never brighter than `most` of the print's own, so a dark print's side is still darker than its face.
 */
export const EDGE_SHADE = { luma: 0.39, most: 0.8 } as const;

/**
 * How a print's mean colour is measured: on a copy at most `size` px across, over its pixels of at least `opaque`
 * alpha.
 */
export const PRINT_MEAN = { size: 64, opaque: 200 } as const;

/**
 * The mean colour (sRGB 0..1, mixed in sRGB as hex colours are) of the RGBA bytes `d` over the pixels of at least
 * `opaque` alpha, or null if there are none. Self-contained: the atlas packer runs it in its page as it is.
 */
export function printMean(d: ArrayLike<number>, opaque: number): number[] | null {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < opaque) continue;
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  return n ? [r / n / 255, g / n / 255, b / n / 255] : null;
}

/**
 * The side colour (sRGB 0..1) of a print whose mean colour (sRGB 0..1, mixed in sRGB as hex colours are) is `mean`,
 * shaded as `shade` (EDGE_SHADE) says. Self-contained: the atlas packer runs it in its page as it is.
 */
export function edgeTone(mean: readonly number[], shade: { luma: number; most: number }): number[] {
  const luma = 0.2126 * mean[0] + 0.7152 * mean[1] + 0.0722 * mean[2];
  const k = Math.min(shade.most, shade.luma / luma);
  return mean.map((v) => v * k);
}
