// cheats.js - the original Nokia Bounce (2001) debug codes
//
//   787898  -> invincible ball (infinite health: spikes and enemies can't pop it)
//   787899  -> unlocks the advanced cheat keys, used while playing:
//                1  previous level
//                3  next level
//                5  finish the level with full score
//                #  fly: anti-gravity for a few seconds (timer bar at the bottom)
//
// Type the digits at any time (title screen, level select or in-game) with the
// remote's number keys or a keyboard. Remotes without number keys can use the
// "CODES" keypad on the title screen, and the colour buttons stand in for the
// advanced keys:  RED = 1   GREEN = 3   YELLOW = 5   BLUE (or 0) = #

const CHEAT_CODES = {
	GOD: '787898',
	ADVANCED: '787899'
};

const FLY_FRAMES = 600; // ~10 seconds at 60 fps

class CheatSystem {
	constructor(game) {
		this.game = game;
		this.buffer = '';
		this.invincible = false;
		this.advanced = false;
		this.flyTimer = 0;
	}

	// Rolling buffer of typed digits, exactly like the phone version
	feed(ch) {
		this.buffer = (this.buffer + ch).slice(-12);
		const matched = this.match(this.buffer);
		if (matched) {
			this.buffer = '';
			return true;
		}
		return false;
	}

	// Called by the on-screen keypad's ENTER button
	submit(code) {
		if (!this.match(code, true)) {
			this.game.showToast('UNKNOWN CODE');
			return false;
		}
		return true;
	}

	match(str, exact) {
		const test = (code) => exact ? str === code : str.slice(-code.length) === code;

		if (test(CHEAT_CODES.GOD)) {
			this.invincible = !this.invincible;
			this.game.showToast(this.invincible ? 'INVINCIBLE BALL ON' : 'INVINCIBLE BALL OFF');
			return true;
		}

		if (test(CHEAT_CODES.ADVANCED)) {
			this.advanced = !this.advanced;
			this.game.showToast(this.advanced
				? 'CHEATS ON: 1 PREV  3 NEXT  5 FINISH  # FLY'
				: 'ADVANCED CHEATS OFF');
			return true;
		}

		return false;
	}

	// Advanced keys while a level is running. Returns true if the key was used.
	handlePlayKey(e) {
		if (!this.advanced) return false;

		const code = e.keyCode;
		const k = e.key;

		if (k === '1' || code === KEY.RED) {
			this.game.cheatJumpLevel(-1);
			return true;
		}
		if (k === '3' || code === KEY.GREEN) {
			this.game.cheatJumpLevel(1);
			return true;
		}
		if (k === '5' || code === KEY.YELLOW) {
			this.game.cheatFinishLevel();
			return true;
		}
		if (k === '#' || k === '0' || code === KEY.BLUE) {
			this.flyTimer = FLY_FRAMES;
			this.game.showToast('FLY!');
			return true;
		}
		return false;
	}

	update() {
		if (this.flyTimer > 0) this.flyTimer--;
	}

	resetLevelEffects() {
		this.flyTimer = 0;
	}

	// HUD drawn on the overlay while playing
	drawHud(ctx) {
		ctx.save();
		ctx.font = '16px GameFont';
		ctx.textAlign = 'right';
		ctx.textBaseline = 'top';
		let y = 50;
		if (this.invincible) {
			this.badge(ctx, 'INVINCIBLE', y, '#ffd400');
			y += 24;
		}
		if (this.advanced) {
			this.badge(ctx, 'CHEATS', y, '#7CFC00');
		}

		if (this.flyTimer > 0) {
			const w = 300;
			const x = (VIEW_W - w) / 2;
			const yBar = VIEW_H - 22;
			ctx.fillStyle = 'rgba(0,0,0,0.55)';
			roundRectPath(ctx, x - 4, yBar - 4, w + 8, 18, 6);
			ctx.fill();
			ctx.fillStyle = '#b388ff';
			ctx.fillRect(x, yBar, w * (this.flyTimer / FLY_FRAMES), 10);
		}
		ctx.restore();
	}

	badge(ctx, text, y, color) {
		const w = ctx.measureText(text).width + 14;
		ctx.fillStyle = 'rgba(0,0,0,0.55)';
		roundRectPath(ctx, VIEW_W - 10 - w, y, w, 20, 5);
		ctx.fill();
		ctx.fillStyle = color;
		ctx.fillText(text, VIEW_W - 17, y + 2);
	}
}
