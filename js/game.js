// game.js - game state + menus
//
// Every menu (title, level select, pause, level end, cheat keypad) is a
// "screen": a list of buttons drawn on one overlay canvas. Buttons can be
// reached with the remote's arrow keys + OK, or pointed at and clicked with
// the LG Magic Remote / a mouse. BACK always goes one step back.

class Game {
	constructor(containerId, options) {
		this.containerId = containerId;
		this.container = document.getElementById(containerId);
		this.options = options;

		this.frame = 1;
		this.lives = 3;
		this.score = 0;
		this.stars = 0;
		this.currentLevel = 0;
		this.lastLevel = 4;
		this.levelComplete = false;
		this.gameWon = false;
		this.checkpoint = {x: 0, y: 0, big: false};
		this.isBig = false;
		this.canBounce = false;
		this.floatUp = true;
		this.inWater = false;
		this.restart = false;
		this.gameData = this.readGameData();

		this.img = {};
		const images = {
			bg: 'assets/bg/level-select.png',
			play: 'assets/tile/menu_button_play.png',
			logo: 'assets/tile/menu_logo.png',
			ball: 'assets/tile/ball_small.png',
			levelUnlocked: 'assets/tile/lselect_level.png',
			levelLocked: 'assets/tile/lselect_level_locked.png',
			lock: 'assets/tile/lselect_keylock.png',
			starSmall: 'assets/tile/lselect_star.png',
			starSmallGrey: 'assets/tile/lselect_star_grey.png',
			crown: 'assets/tile/crown.png',
			failed: 'assets/tile/failed_title.png',
			star: 'assets/tile/star_yellow.png',
			starGrey: 'assets/tile/star_gray.png',
			next: 'assets/tile/button_next.png',
			retrySmall: 'assets/tile/small_button_retry.png',
			retryLarge: 'assets/tile/button_retry.png',
			menu: 'assets/tile/button_menu.png'
		};
		for (let name in images) {
			this.img[name] = new Image();
			this.img[name].src = images[name];
		}

		this.input = new Input();
		this.canvas = new Canvas(containerId, options);
		this.cheats = new CheatSystem(this);

		const overlay = Display.makeCanvas(VIEW_W, VIEW_H);
		this.overlay = overlay.canvas;
		this.octx = overlay.ctx;
		this.overlay.classList.add('overlay');
		this.container.appendChild(this.overlay);

		this.state = 'menu';   // 'menu' | 'playing'
		this.screen = null;
		this.focus = 0;
		this.toast = {text: '', t: 0};
		this.codeEntry = '';

		window.addEventListener('keydown', this.onKeyDown.bind(this));
		this.overlay.addEventListener('click', this.onPointer.bind(this, true));
		this.overlay.addEventListener('mousemove', this.onPointer.bind(this, false));

		this.showTitle();
		this.tick = this.tick.bind(this);
		window.requestAnimationFrame(this.tick);
	}

	// ---------------------------------------------------------------- loop

	tick() {
		if (this.state === 'playing' && !this.screen) {
			this.update();
			if (this.state === 'playing') {
				this.render();
			}
		}
		this.drawOverlay();
		this.frame++;
		window.requestAnimationFrame(this.tick);
	}

	update() {
		if (this.restart) {
			this.restart = false;
			this.loadLevel(this.currentLevel);
		}

		this.input.update();
		this.cheats.update();
		this.level.update();

		if (this.lives <= 0) {
			this.finishLevel(false);
		} else if (this.levelComplete) {
			this.finishLevel(true);
		}
	}

	render() {
		this.level.draw();
	}

	// --------------------------------------------------------------- levels

	loadLevel(n) {
		this.isBig = false;
		this.canBounce = false;
		this.floatUp = true;
		this.levelComplete = false;
		this.gameWon = false;
		this.cheats.resetLevelEffects();
		this.level = new Level(this, n); // sets currentLevel / checkpoint
		this.input.clear();
	}

	startLevel(n) {
		this.score = 0;
		this.lives = 3;
		this.loadLevel(n);
		this.closeScreen();
		this.state = 'playing';
		this.input.enabled = true;
	}

	// Called when the ball goes through the open gate (or cheat 5)
	completeLevel(stars) {
		this.stars = stars;
		const data = this.gameData[this.currentLevel];
		if (data.stars < stars) {
			data.stars = stars;
		}
		if (this.currentLevel < this.lastLevel - 1) {
			this.gameData[this.currentLevel + 1].locked = false;
		}
		this.saveGameData();
		this.levelComplete = true;
	}

	finishLevel(won) {
		this.gameWon = won;
		this.endScore = this.score;
		this.input.enabled = false;
		this.input.clear();
		this.cheats.resetLevelEffects();
		this.state = 'menu';
		this.showEnd();
	}

	// cheat 1 / 3
	cheatJumpLevel(dir) {
		const n = this.currentLevel + dir;
		if (n < 0 || n >= this.lastLevel) {
			this.showToast(dir < 0 ? 'ALREADY ON THE FIRST LEVEL' : 'ALREADY ON THE LAST LEVEL');
			return;
		}
		if (this.gameData[n].locked) {
			this.gameData[n].locked = false;
			this.saveGameData();
		}
		this.loadLevel(n);
		this.showToast('LEVEL ' + (n + 1));
	}

	// cheat 5: level done with full score (every remaining ring + bonus, 3 stars)
	cheatFinishLevel() {
		const lvl = this.level;
		const ringsLeft = Math.max(0, lvl.map.rings - Math.ceil(lvl.ringsCollected / 2));
		this.score += ringsLeft * 500 + 1000 + this.lives * 500;
		this.completeLevel(3);
	}

	// ---------------------------------------------------------------- input

	onKeyDown(e) {
		const code = e.keyCode;

		// cheat digits are accepted everywhere except inside the keypad screen
		const isDigit = e.key && e.key.length === 1 && e.key >= '0' && e.key <= '9';
		const inKeypad = this.screen && this.screen.name === 'codes';

		if (inKeypad && (isDigit || e.key === '#')) {
			this.keypadPress(e.key);
			e.preventDefault();
			return;
		}

		if (this.screen) {
			if (isDigit || e.key === '#') {
				this.cheats.feed(e.key);
			}
			this.handleMenuKey(e);
			return;
		}

		if (this.state === 'playing') {
			// advanced cheat keys first, so "3" jumps a level instead of being
			// swallowed by the code buffer
			if (this.cheats.handlePlayKey(e)) {
				e.preventDefault();
				return;
			}
			if (isDigit || e.key === '#') {
				this.cheats.feed(e.key);
				return;
			}
			if (code === KEY.BACK || code === KEY.ESC || code === KEY.BACKSPACE ||
				code === KEY.PAUSE || e.key === 'p' || e.key === 'P') {
				e.preventDefault();
				this.showPause();
			}
		}
	}

	handleMenuKey(e) {
		const code = e.keyCode;
		let dir = null;
		if (code === KEY.LEFT) dir = 'left';
		if (code === KEY.RIGHT) dir = 'right';
		if (code === KEY.UP) dir = 'up';
		if (code === KEY.DOWN) dir = 'down';

		if (dir) {
			e.preventDefault();
			this.moveFocus(dir);
			return;
		}

		if (code === KEY.ENTER || code === KEY.SPACE || code === KEY.PLAY) {
			e.preventDefault();
			const btn = this.screen.buttons[this.focus];
			if (btn && !btn.disabled) btn.action();
			return;
		}

		if (code === KEY.BACK || code === KEY.ESC || code === KEY.BACKSPACE) {
			e.preventDefault();
			if (this.screen.name === 'codes' && code === KEY.BACKSPACE) {
				this.keypadPress('DEL');
				return;
			}
			if (this.screen.back) this.screen.back();
		}
	}

	// spatial navigation: pick the closest enabled button in that direction
	moveFocus(dir) {
		const buttons = this.screen.buttons;
		const cur = buttons[this.focus];
		if (!cur) return;
		const cx = cur.x + cur.w / 2;
		const cy = cur.y + cur.h / 2;
		let best = -1;
		let bestScore = Infinity;

		for (let i = 0; i < buttons.length; i++) {
			const b = buttons[i];
			if (i === this.focus || b.disabled) continue;
			const dx = (b.x + b.w / 2) - cx;
			const dy = (b.y + b.h / 2) - cy;
			let main, cross;
			if (dir === 'left') { main = -dx; cross = dy; }
			if (dir === 'right') { main = dx; cross = dy; }
			if (dir === 'up') { main = -dy; cross = dx; }
			if (dir === 'down') { main = dy; cross = dx; }
			if (main <= 1) continue;
			const score = main + Math.abs(cross) * 2;
			if (score < bestScore) {
				bestScore = score;
				best = i;
			}
		}

		if (best >= 0) this.focus = best;
	}

	// Magic Remote pointer / mouse
	onPointer(isClick, e) {
		if (!this.screen) return;
		const rect = this.overlay.getBoundingClientRect();
		const x = (e.clientX - rect.left) * VIEW_W / rect.width;
		const y = (e.clientY - rect.top) * VIEW_H / rect.height;
		const buttons = this.screen.buttons;

		for (let i = 0; i < buttons.length; i++) {
			const b = buttons[i];
			if (b.disabled) continue;
			if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
				this.focus = i;
				if (isClick) b.action();
				return;
			}
		}
	}

	// -------------------------------------------------------------- screens

	openScreen(screen) {
		this.screen = screen;
		const first = screen.buttons.findIndex((b, i) =>
			!b.disabled && (screen.focus === undefined || i === screen.focus));
		this.focus = first >= 0 ? first : 0;
	}

	closeScreen() {
		this.screen = null;
	}

	showTitle() {
		this.state = 'menu';
		this.input.enabled = false;
		const self = this;
		this.openScreen({
			name: 'title',
			buttons: [
				{x: 380, y: 200, w: 178, h: 50, action: () => self.showLevels(),
					draw: (ctx, b) => ctx.drawImage(self.img.play, b.x, b.y, b.w, b.h)},
				{x: 400, y: 262, w: 138, h: 34, action: () => self.showCodes(),
					draw: (ctx, b) => self.drawTextButton(ctx, b, 'CODES')}
			],
			back: () => platformExit(),
			draw: (ctx) => {
				ctx.drawImage(self.img.bg, 0, 0, VIEW_W, VIEW_H);
				ctx.drawImage(self.img.logo, 40, 115, 250, 112);
				const bounce = Math.abs(Math.sin(self.frame / 18)) * 28;
				ctx.drawImage(self.img.ball, 132, 254 - bounce, 45, 45);
				self.drawHint(ctx, 'OK: SELECT     BACK: EXIT');
			}
		});
	}

	showLevels() {
		this.state = 'menu';
		this.input.enabled = false;
		const self = this;
		const buttons = [];
		let lastOpen = 0;

		for (let i = 0; i < this.lastLevel; i++) {
			const locked = this.gameData[i].locked;
			if (!locked) lastOpen = i;
			buttons.push({
				x: 120 + i * 100, y: 100, w: 100, h: 100,
				disabled: locked,
				action: () => self.startLevel(i),
				draw: (ctx, b) => self.drawLevelTile(ctx, b, i)
			});
		}

		this.openScreen({
			name: 'levels',
			buttons: buttons,
			focus: lastOpen,
			back: () => self.showTitle(),
			draw: (ctx) => {
				ctx.drawImage(self.img.bg, 0, 0, VIEW_W, VIEW_H);
				ctx.fillStyle = '#fff';
				ctx.font = '40px GameFont';
				ctx.textAlign = 'center';
				ctx.fillText('SELECT LEVEL', 320, 290);
				self.drawHint(ctx, 'OK: PLAY     BACK: TITLE');
			}
		});
	}

	drawLevelTile(ctx, b, i) {
		const data = this.gameData[i];
		if (data.locked) {
			ctx.drawImage(this.img.levelLocked, b.x, b.y, 100, 100);
			ctx.drawImage(this.img.lock, b.x + 30, b.y + 25, 40, 50);
			return;
		}
		ctx.drawImage(this.img.levelUnlocked, b.x, b.y, 100, 100);
		ctx.fillStyle = '#fff';
		ctx.font = '70px GameFont';
		ctx.textAlign = 'center';
		ctx.fillText(i + 1, b.x + 50, b.y + 55);
		for (let j = 0; j < 3; j++) {
			const icon = j < data.stars ? this.img.starSmall : this.img.starSmallGrey;
			ctx.drawImage(icon, b.x + 10 + j * 30, b.y + 70, 20, 20);
		}
	}

	showPause() {
		const self = this;
		this.input.enabled = false;
		this.input.clear();
		this.openScreen({
			name: 'pause',
			buttons: [
				{x: 230, y: 150, w: 180, h: 40, action: () => self.resume(),
					draw: (ctx, b) => self.drawTextButton(ctx, b, 'RESUME')},
				{x: 230, y: 200, w: 180, h: 40, action: () => self.startLevel(self.currentLevel),
					draw: (ctx, b) => self.drawTextButton(ctx, b, 'RESTART')},
				{x: 230, y: 250, w: 180, h: 40, action: () => self.showLevels(),
					draw: (ctx, b) => self.drawTextButton(ctx, b, 'LEVELS')}
			],
			back: () => self.resume(),
			draw: (ctx) => {
				ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
				ctx.fillRect(0, 0, VIEW_W, VIEW_H);
				ctx.fillStyle = '#fff';
				ctx.font = '54px GameFont';
				ctx.textAlign = 'center';
				ctx.fillText('PAUSED', 320, 120);
			}
		});
	}

	resume() {
		this.closeScreen();
		this.state = 'playing';
		this.input.enabled = true;
	}

	showEnd() {
		const self = this;
		const won = this.gameWon;
		const px = 80;  // panel position (480x270, centred)
		const py = 45;
		const buttons = [];

		if (won) {
			buttons.push(
				{x: px + 157, y: py + 185, w: 50, h: 50, action: () => self.showLevels(),
					draw: (ctx, b) => ctx.drawImage(self.img.menu, b.x, b.y, b.w, b.h)},
				{x: px + 217, y: py + 185, w: 50, h: 50, action: () => self.startLevel(self.currentLevel),
					draw: (ctx, b) => ctx.drawImage(self.img.retrySmall, b.x, b.y, b.w, b.h)},
				{x: px + 277, y: py + 185, w: 148, h: 50, action: () => {
					if (self.currentLevel >= self.lastLevel - 1) {
						self.showLevels();
					} else {
						self.startLevel(self.currentLevel + 1);
					}
				}, draw: (ctx, b) => ctx.drawImage(self.img.next, b.x, b.y, b.w, b.h)}
			);
		} else {
			buttons.push(
				{x: px + 217, y: py + 185, w: 50, h: 50, action: () => self.showLevels(),
					draw: (ctx, b) => ctx.drawImage(self.img.menu, b.x, b.y, b.w, b.h)},
				{x: px + 277, y: py + 185, w: 148, h: 50, action: () => self.startLevel(self.currentLevel),
					draw: (ctx, b) => ctx.drawImage(self.img.retryLarge, b.x, b.y, b.w, b.h)}
			);
		}

		this.openScreen({
			name: 'end',
			buttons: buttons,
			focus: buttons.length - 1,
			back: () => self.showLevels(),
			draw: (ctx) => {
				ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
				ctx.fillRect(0, 0, VIEW_W, VIEW_H);
				ctx.fillStyle = '#fff';
				ctx.fillRect(px, py, 480, 270);
				ctx.strokeStyle = '#000';
				ctx.lineWidth = 10;
				ctx.strokeRect(px, py, 480, 270);

				ctx.font = '25px GameFont';
				ctx.textAlign = 'center';
				ctx.fillStyle = '#000';

				const stars = won ? self.stars : 0;
				if (won) {
					ctx.drawImage(self.img.crown, px + 40, py + 60, 120, 60);
					ctx.fillText('LEVEL ' + (self.currentLevel + 1), px + 100, py + 150);
					ctx.fillText('COMPLETE', px + 100, py + 175);
				} else {
					ctx.drawImage(self.img.failed, px + 40, py + 30, 120, 100);
					ctx.fillText('NICE TRY!', px + 100, py + 150);
					ctx.fillText('LEVEL FAILED', px + 100, py + 175);
				}
				for (let i = 0; i < 3; i++) {
					ctx.drawImage(i < stars ? self.img.star : self.img.starGrey, px + 295 + i * 40, py + 130);
				}

				ctx.fillStyle = 'red';
				ctx.textAlign = 'right';
				ctx.font = '50px GameFont';
				ctx.fillText(self.endScore, px + 390, py + 110);
			}
		});
	}

	// On-screen keypad for remotes without number keys
	showCodes() {
		const self = this;
		this.codeEntry = '';
		const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '#', '0', 'DEL'];
		const buttons = keys.map((k, i) => ({
			x: 215 + (i % 3) * 72, y: 92 + Math.floor(i / 3) * 46, w: 64, h: 38,
			action: () => self.keypadPress(k),
			draw: (ctx, b) => self.drawTextButton(ctx, b, k)
		}));
		buttons.push(
			{x: 215, y: 280, w: 100, h: 38, action: () => self.keypadPress('ENTER'),
				draw: (ctx, b) => self.drawTextButton(ctx, b, 'ENTER')},
			{x: 323, y: 280, w: 100, h: 38, action: () => self.showTitle(),
				draw: (ctx, b) => self.drawTextButton(ctx, b, 'CLOSE')}
		);

		this.openScreen({
			name: 'codes',
			buttons: buttons,
			back: () => self.showTitle(),
			draw: (ctx) => {
				ctx.drawImage(self.img.bg, 0, 0, VIEW_W, VIEW_H);
				ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
				ctx.fillRect(0, 0, VIEW_W, VIEW_H);

				ctx.fillStyle = '#fff';
				roundRectPath(ctx, 215, 30, 208, 50, 8);
				ctx.fill();
				ctx.fillStyle = '#c00';
				ctx.font = '40px GameFont';
				ctx.textAlign = 'center';
				const shown = self.codeEntry || (Math.floor(self.frame / 30) % 2 ? '_' : '');
				ctx.fillText(shown, 319, 70);

				ctx.textAlign = 'left';
				ctx.fillStyle = '#fff';
				ctx.font = '18px GameFont';
				const status = [
					'ENTER A CHEAT CODE',
					'',
					'INVINCIBLE: ' + (self.cheats.invincible ? 'ON' : 'OFF'),
					'CHEAT KEYS: ' + (self.cheats.advanced ? 'ON' : 'OFF'),
					'',
					'IN GAME:',
					'RED / 1  PREV LEVEL',
					'GREEN / 3  NEXT LEVEL',
					'YELLOW / 5  FINISH',
					'BLUE / 0 / #  FLY'
				];
				for (let i = 0; i < status.length; i++) {
					ctx.fillText(status[i], 445, 100 + i * 21);
				}
			}
		});
	}

	keypadPress(k) {
		if (k === 'DEL') {
			this.codeEntry = this.codeEntry.slice(0, -1);
		} else if (k === 'ENTER') {
			if (this.codeEntry) this.cheats.submit(this.codeEntry);
			this.codeEntry = '';
		} else if (this.codeEntry.length < 8) {
			this.codeEntry += k;
			// accept the code as soon as it is complete, like on the phone
			if (this.cheats.match(this.codeEntry, true)) {
				this.codeEntry = '';
			}
		}
	}

	// -------------------------------------------------------------- drawing

	drawOverlay() {
		const ctx = this.octx;
		ctx.clearRect(0, 0, VIEW_W, VIEW_H);

		if (this.state === 'playing') {
			this.cheats.drawHud(ctx);
		}

		if (this.screen) {
			this.screen.draw(ctx);
			const buttons = this.screen.buttons;
			for (let i = 0; i < buttons.length; i++) {
				buttons[i].draw(ctx, buttons[i]);
			}
			const f = buttons[this.focus];
			if (f && !f.disabled) {
				const pulse = 2 + Math.abs(Math.sin(this.frame / 12)) * 3;
				ctx.save();
				ctx.strokeStyle = '#ffd400';
				ctx.lineWidth = 4;
				ctx.shadowColor = 'rgba(255, 212, 0, 0.9)';
				ctx.shadowBlur = 10;
				roundRectPath(ctx, f.x - pulse, f.y - pulse, f.w + pulse * 2, f.h + pulse * 2, 10);
				ctx.stroke();
				ctx.restore();
			}
		}

		if (this.toast.t > 0) {
			this.toast.t--;
			ctx.save();
			ctx.globalAlpha = Math.min(1, this.toast.t / 20);
			ctx.font = '20px GameFont';
			ctx.textAlign = 'center';
			const w = ctx.measureText(this.toast.text).width + 30;
			ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
			roundRectPath(ctx, (VIEW_W - w) / 2, 300, w, 32, 8);
			ctx.fill();
			ctx.fillStyle = '#ffd400';
			ctx.fillText(this.toast.text, VIEW_W / 2, 323);
			ctx.restore();
		}
	}

	drawTextButton(ctx, b, label) {
		ctx.fillStyle = '#e8262a';
		roundRectPath(ctx, b.x, b.y, b.w, b.h, 8);
		ctx.fill();
		ctx.strokeStyle = '#7a0000';
		ctx.lineWidth = 2;
		ctx.stroke();
		ctx.fillStyle = '#fff';
		ctx.font = Math.round(b.h * 0.7) + 'px GameFont';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
		ctx.textBaseline = 'alphabetic';
	}

	drawHint(ctx, text) {
		ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
		ctx.font = '16px GameFont';
		ctx.textAlign = 'center';
		ctx.fillText(text, VIEW_W / 2, VIEW_H - 12);
	}

	showToast(text) {
		this.toast = {text: text, t: 150};
	}

	// ------------------------------------------------------------- savegame

	readGameData() {
		const fresh = [
			{locked: false, stars: 0},
			{locked: true, stars: 0},
			{locked: true, stars: 0},
			{locked: true, stars: 0}
		];
		try {
			const saved = JSON.parse(localStorage.getItem('gameData'));
			if (saved && saved.length === fresh.length) return saved;
		} catch (e) { /* corrupted or unavailable */ }
		return fresh;
	}

	saveGameData() {
		try {
			localStorage.setItem('gameData', JSON.stringify(this.gameData));
		} catch (e) { /* storage full / disabled */ }
	}
}
