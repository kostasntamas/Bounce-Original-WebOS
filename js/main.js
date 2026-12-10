// main.js - boot: scale the stage, wait for the font, start the game
(function () {
	const stage = document.getElementById('gameArea');
	Display.init(stage);

	let started = false;
	function boot() {
		if (started) return;
		started = true;
		window.game = new Game('gameArea', {width: VIEW_W, height: VIEW_H});
	}

	// canvas text needs the web font loaded first, but never wait forever
	if (document.fonts && document.fonts.load) {
		Promise.all([
			document.fonts.load('40px GameFont'),
			document.fonts.load('bold 40px GameFont')
		]).then(boot, boot);
		setTimeout(boot, 2500);
	} else {
		setTimeout(boot, 300);
	}
})();
