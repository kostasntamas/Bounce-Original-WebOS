class Input {
  constructor() {
    this.down = {};
    this.up = {};
    this.pressed = {};
    this.keys = {};
    this.enabled = false; // only listens while a level is being played
    this.keymap = {
      32: 'space',
      13: 'ok',      // remote OK button = jump
      37: 'left',
      38: 'up',
      39: 'right',
      40: 'down'
    };

    for (let code in this.keymap) {
      const key = this.keymap[code];
      this.keys[key] = {
        hold: false,
        pulse: false
      };
    }

    window.addEventListener('keydown', this.handler.bind(this));
    window.addEventListener('keyup', this.handler.bind(this));
    window.addEventListener('blur', () => this.clear());
  }

  handler(e) {
    const key = this.keymap[e.keyCode || e.which];
    if (!key) {
      return true;
    }

    // stop the TV/browser from scrolling the page with the arrow keys
    if (e.preventDefault) e.preventDefault();

    if (!this.enabled) {
      return false;
    }

    if (e.type === 'keydown') {
      if (!this.pressed[key]) {
        this.pressed[key] = true;
        this.down[key] = true;
      }
    }

    if (e.type === 'keyup') {
      this.pressed[key] = false;
      this.up[key] = true;
    }

    return false;
  }

  update() {
    for (let code in this.keymap) {
      let key = this.keymap[code];
      let up = this.up[key];
      let down = this.down[key];

      this.keys[key].pulse = down;

      if (down && up) {
        this.keys[key].hold = true;
        this.down[key] = false;
      }

      if (down && !up) {
        this.keys[key].hold = true;
        this.down[key] = false;
      }

      if (!down && up) {
        this.keys[key].hold = false;
        this.up[key] = false;
      }
    }
  }

  clear() {
    this.down = {};
    this.up = {};
    this.pressed = {};
    for (let code in this.keymap) {
      let key = this.keymap[code];
      this.keys[key] = {
        hold: false,
        pulse: false
      };
    }
  }
}
