/** Draws trees away from the page, so that nothing in the grove stutters meanwhile. */
import type { TreeKind } from "./groveState";
import type { LifeMoment } from "./groveGrowing";
import { SPRITE, drawMoment } from "./groveTrees";

export type TreeAsked = { key: string; kind: TreeKind; moment: LifeMoment; scale: number };
export type TreeDrawn = { key: string; image: ImageBitmap };

self.addEventListener("message", ({ data: { key, kind, moment, scale } }: MessageEvent<TreeAsked>) => {
	const canvas = new OffscreenCanvas(SPRITE.width, SPRITE.height);
	drawMoment(canvas, kind, moment, scale);
	const image = canvas.transferToImageBitmap();
	self.postMessage({ key, image } satisfies TreeDrawn, { transfer: [image] });
});
