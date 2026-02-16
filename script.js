// ========== WHACK-A-MOLE GAME (MEJORADO) ==========
// Juego con dificultad, complejidad, sonido y nombre de jugador

class SoundManager {
    constructor(enabled = true) {
        this.enabled = enabled;
        this.audioContext = null;
        this.initAudioContext();
    }

    initAudioContext() {
        if (!this.enabled) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioContext();
        } catch (e) {
            console.log('Web Audio API no disponible');
            this.enabled = false;
        }
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        if (enabled && !this.audioContext) {
            this.initAudioContext();
        }
    }

    // Reproducer un beep simple
    playBeep(frequency = 400, duration = 100) {
        if (!this.enabled || !this.audioContext) return;

        try {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.frequency.value = frequency;
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration / 1000);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + duration / 1000);
        } catch (e) {
            console.log('Error reproduciendo sonido:', e);
        }
    }

    // Sonido cuando aparece un topo
    playMoleSound() {
        this.playBeep(600, 80);
    }

    // Sonido cuando golpeas un topo
    playHitSound() {
        this.playBeep(800, 150);
    }

    // Sonido de game over
    playGameOverSound() {
        this.playBeep(300, 200);
        setTimeout(() => this.playBeep(250, 200), 250);
    }
}

class WhackAMoleGame {
    constructor() {
        // Configuración de dificultad (velocidad)
        this.DIFFICULTY_SETTINGS = {
            easy: { interval: 1000, name: 'Fácil' },
            medium: { interval: 700, name: 'Normal' },
            hard: { interval: 400, name: 'Difícil' }
        };

        // Configuración de complejidad (grid)
        this.COMPLEXITY_SETTINGS = {
            '3x3': { size: 9, cols: 3, name: '3x3' },
            '4x4': { size: 16, cols: 4, name: '4x4' },
            '5x5': { size: 25, cols: 5, name: '5x5' }
        };

        // Estado del juego
        this.score = 0;
        this.timeRemaining = 30;
        this.GAME_DURATION = 30;
        this.gameActive = false;
        this.currentMole = null;
        this.moleHit = false;

        // Configuración actual
        this.playerName = '';
        this.difficulty = 'medium';
        this.complexity = '4x4';
        this.moleInterval = 700;

        // Sound Manager
        this.soundManager = new SoundManager(true);

        // Referencias al DOM
        this.startScreen = document.getElementById('startScreen');
        this.gameScreen = document.getElementById('gameScreen');
        this.gameOverModal = document.getElementById('gameOverModal');

        // Pantalla de inicio
        this.playerNameInput = document.getElementById('playerName');
        this.difficultySelect = document.getElementById('difficulty');
        this.complexitySelect = document.getElementById('complexity');
        this.playBtn = document.getElementById('playBtn');
        this.soundToggle = document.getElementById('soundToggle');

        // Pantalla del juego
        this.gameBoard = document.getElementById('gameBoard');
        this.scoreScreen = document.getElementById('scoreScreen');
        this.timeScreen = document.getElementById('timeScreen');
        this.playerDisplay = document.getElementById('playerDisplay');
        this.difficultyDisplay = document.getElementById('difficultyDisplay');
        this.complexityDisplay = document.getElementById('complexityDisplay');
        this.restartBtn = document.getElementById('restartBtn');
        this.menuBtn = document.getElementById('menuBtn');
        this.gameStatus = document.getElementById('gameStatus');

        // Modal de Game Over
        this.finalPlayerDisplay = document.getElementById('finalPlayer');
        this.finalScoreDisplay = document.getElementById('finalScore');
        this.playAgainBtn = document.getElementById('playAgainBtn');
        this.menuBtn2 = document.getElementById('menuBtn2');

        // Timers
        this.gameTimerId = null;
        this.moleTimerId = null;
        this.cells = [];

        this.init();
    }

    // Inicialización
    init() {
        this.playBtn.addEventListener('click', () => this.handlePlayClick());
        this.restartBtn.addEventListener('click', () => this.resetGame());
        this.menuBtn.addEventListener('click', () => this.goToMenu());
        this.playAgainBtn.addEventListener('click', () => this.resetGame());
        this.menuBtn2.addEventListener('click', () => this.goToMenu());
        this.soundToggle.addEventListener('change', () => {
            this.soundManager.setEnabled(this.soundToggle.checked);
        });

        // Validar nombre en tiempo real
        this.playerNameInput.addEventListener('input', (e) => {
            this.playerNameInput.value = e.target.value.substring(0, 20);
        });
    }

    // Manejar click en "Vamos a Jugar"
    handlePlayClick() {
        const name = this.playerNameInput.value.trim() || 'Anónimo';
        const difficulty = this.difficultySelect.value;
        const complexity = this.complexitySelect.value;

        this.playerName = name;
        this.difficulty = difficulty;
        this.complexity = complexity;
        this.moleInterval = this.DIFFICULTY_SETTINGS[difficulty].interval;

        this.startGame();
    }

    // Crear el grid dinámicamente
    createGrid() {
        this.gameBoard.innerHTML = '';
        this.cells = [];

        const complexityConfig = this.COMPLEXITY_SETTINGS[this.complexity];
        const gridClass = `grid-${this.complexity}`;

        this.gameBoard.className = `game-board ${gridClass}`;

        for (let i = 0; i < complexityConfig.size; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.setAttribute('data-id', i);
            cell.addEventListener('click', (e) => this.cellClicked(e));

            this.gameBoard.appendChild(cell);
            this.cells.push(cell);
        }
    }

    // Iniciar el juego
    startGame() {
        this.cleanup();

        // Crear grid
        this.createGrid();

        // Reset estado
        this.score = 0;
        this.timeRemaining = this.GAME_DURATION;
        this.gameActive = true;
        this.currentMole = null;
        this.moleHit = false;

        // Actualizar UI
        this.updateScoreDisplay();
        this.updateTimerDisplay();
        this.playerDisplay.textContent = this.playerName;
        this.difficultyDisplay.textContent = this.DIFFICULTY_SETTINGS[this.difficulty].name;
        this.complexityDisplay.textContent = this.COMPLEXITY_SETTINGS[this.complexity].name;

        this.restartBtn.disabled = false;
        this.menuBtn.disabled = false;
        this.gameStatus.textContent = '';
        this.gameStatus.classList.remove('game-over');

        // Mostrar pantalla de juego
        this.startScreen.classList.add('hidden');
        this.gameScreen.classList.remove('hidden');
        this.gameOverModal.classList.add('hidden');

        // Iniciar lógica del juego
        this.spawnMole();
        this.moleTimerId = setInterval(() => this.spawnMole(), this.moleInterval);

        // Timer
        this.gameTimerId = setInterval(() => {
            this.timeRemaining--;
            this.updateTimerDisplay();

            if (this.timeRemaining <= 0) {
                this.endGame();
            }
        }, 1000);
    }

    // Aparecer topo
    spawnMole() {
        if (!this.gameActive) return;

        // Ocultar topo anterior
        if (this.currentMole !== null) {
            this.cells[this.currentMole].classList.remove('active');
        }

        // Elegir nuevo topo aleatorio
        const complexityConfig = this.COMPLEXITY_SETTINGS[this.complexity];
        let newMoleId = Math.floor(Math.random() * complexityConfig.size);

        this.currentMole = newMoleId;
        this.moleHit = false; // Reset el flag de hit
        this.cells[newMoleId].classList.add('active');

        // Sonido
        this.soundManager.playMoleSound();
    }

    // Click en celda
    cellClicked(e) {
        if (!this.gameActive) return;

        const cellId = parseInt(e.target.getAttribute('data-id'));

        // Verificar si es el topo actual y no fue golpeado ya
        if (cellId === this.currentMole && !this.moleHit) {
            this.score++;
            this.moleHit = true; // Marcar como golpeado

            // Animación
            e.target.classList.add('hit');
            setTimeout(() => {
                e.target.classList.remove('hit');
            }, 300);

            this.updateScoreDisplay();
            this.soundManager.playHitSound();

            // Ocultar topo
            e.target.classList.remove('active');
            this.currentMole = null;
        }
    }

    // Actualizar display de score
    updateScoreDisplay() {
        // Formato de 3 dígitos: 000, 001, 010, etc.
        this.scoreScreen.textContent = String(this.score).padStart(3, '0');
    }

    // Actualizar display de timer
    updateTimerDisplay() {
        // Formato: 30, 29, 28... hasta 00
        this.timeScreen.textContent = String(this.timeRemaining).padStart(2, '0');
    }

    // Finalizar juego
    endGame() {
        this.gameActive = false;
        this.cleanup();

        // Sonido de game over
        this.soundManager.playGameOverSound();

        // Mostrar modal
        this.finalPlayerDisplay.textContent = this.playerName;
        this.finalScoreDisplay.textContent = this.score;

        this.gameOverModal.classList.remove('hidden');

        // Limpiar topos
        this.cells.forEach(cell => {
            cell.classList.remove('active', 'hit');
        });
    }

    // Reiniciar sin ir al menú
    resetGame() {
        this.startGame();
    }

    // Volver al menú
    goToMenu() {
        this.cleanup();
        this.gameActive = false;

        // Mostrar pantalla de inicio
        this.startScreen.classList.remove('hidden');
        this.gameScreen.classList.add('hidden');
        this.gameOverModal.classList.add('hidden');

        // Limpiar inputs
        this.playerNameInput.value = '';
        this.difficultySelect.value = 'medium';
        this.complexitySelect.value = '4x4';
    }

    // Limpiar timers
    cleanup() {
        if (this.gameTimerId !== null) {
            clearInterval(this.gameTimerId);
            this.gameTimerId = null;
        }

        if (this.moleTimerId !== null) {
            clearInterval(this.moleTimerId);
            this.moleTimerId = null;
        }

        this.gameActive = false;
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new WhackAMoleGame();
});
