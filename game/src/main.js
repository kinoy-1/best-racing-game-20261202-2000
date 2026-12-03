// Lagoon Rush — bootstrap: build the game, start the loop. Nothing else
// lives here; every system is a module this file wires together.

import { Game } from './game.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
game.start();

// Expose a tiny handle for play-testing from the console.
window.lagoonRush = game;
