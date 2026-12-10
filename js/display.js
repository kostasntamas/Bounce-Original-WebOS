// display.js - screen scaling + LG webOS remote key codes
// The game is authored at a fixed logical size of 640x360. On a TV we scale
// the whole stage to fill the screen and give every canvas a high-resolution
// backing store so the sprites stay sharp at 1080p / 4K.

const VIEW_W = 640;
const VIEW_H = 360;

const KEY = {
	ENTER: 13,
	BACK: 461,      // LG remote "Back"
	ESC: 27,
	BACKSPACE: 8,
	SPACE: 32,
	LEFT: 37,
	UP: 38,
	RIGHT: 39,
	DOWN: 40,
	RED: 403,
	GREEN: 404,
	YELLOW: 405,
	BLUE: 406,
	PLAY: 415,
	PAUSE: 19
};

const Display = {
	ratio: 1,
	scale: 1,
	stage: null,

	init(stage) {
		this.stage = stage;
		const dpr = window.devicePixelRatio || 1;
		this.scale = this.fitScale();
		// backing-store resolution, capped so 4K panels don't explode memory
		this.ratio = Math.min(4, Math.max(1, Math.ceil(this.scale * dpr)));
		this.applyTransform();
		window.addEventListener('resize', () => {
			this.scale = this.fitScale();
			this.applyTransform();
		});
	},

	fitScale() {
		const w = window.innerWidth || VIEW_W;
		const h = window.innerHeight || VIEW_H;
		return Math.min(w / VIEW_W, h / VIEW_H);
	},

	applyTransform() {
		if (!this.stage) return;
		const t = 'translate(-50%, -50%) scale(' + this.scale + ')';
		this.stage.style.webkitTransform = t;
		this.stage.style.transform = t;
	},

	// Creates a canvas whose drawing coordinates are in logical pixels (w x h)
	// but whose pixel buffer is `ratio` times larger.
	makeCanvas(w, h) {
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(w * this.ratio);
		canvas.height = Math.round(h * this.ratio);
		canvas.style.width = w + 'px';
		canvas.style.height = h + 'px';
		const ctx = canvas.getContext('2d');
		ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
		return { canvas: canvas, ctx: ctx };
	},

	// Snap a logical coordinate to the device pixel grid (avoids tile seams)
	snap(v) {
		return Math.round(v * this.ratio) / this.ratio;
	}
};

// Leave the app (Back on the title screen)
function platformExit() {
	try {
		if (window.webOS && typeof window.webOS.platformBack === 'function') {
			window.webOS.platformBack();
			return;
		}
		if (window.PalmSystem && typeof window.PalmSystem.platformBack === 'function') {
			window.PalmSystem.platformBack();
			return;
		}
	} catch (e) { /* fall through */ }
	window.close();
}

// Rounded rectangle path (ctx.roundRect is too new for older webOS browsers)
function roundRectPath(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}
