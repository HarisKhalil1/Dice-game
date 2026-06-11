/* ============================================
   FATE DICE — Game Engine
   ============================================ */

// ---- Audio Engine (Web Audio API) ----
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not available');
            this.enabled = false;
        }
    }

    play(type) {
        if (!this.enabled || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        switch (type) {
            case 'roll': this._playRoll(); break;
            case 'hold': this._playHold(); break;
            case 'bust': this._playBust(); break;
            case 'snakeEyes': this._playSnakeEyes(); break;
            case 'doubles': this._playDoubles(); break;
            case 'win': this._playWin(); break;
            case 'click': this._playClick(); break;
        }
    }

    _createOsc(freq, type, duration, gainVal = 0.15) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    _playNoise(duration, gainVal = 0.08) {
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(3000, this.ctx.currentTime);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();
    }

    _playRoll() {
        // Multiple short clicks to simulate dice hitting table
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                this._playNoise(0.05, 0.06);
                this._createOsc(200 + Math.random() * 400, 'triangle', 0.05, 0.04);
            }, i * 80 + Math.random() * 40);
        }
        // Final thud
        setTimeout(() => {
            this._createOsc(100, 'sine', 0.15, 0.12);
            this._playNoise(0.1, 0.08);
        }, 500);
    }

    _playHold() {
        this._createOsc(523, 'sine', 0.15, 0.1);
        setTimeout(() => this._createOsc(659, 'sine', 0.15, 0.1), 80);
        setTimeout(() => this._createOsc(784, 'sine', 0.2, 0.1), 160);
    }

    _playBust() {
        this._createOsc(350, 'sawtooth', 0.2, 0.1);
        setTimeout(() => this._createOsc(250, 'sawtooth', 0.3, 0.1), 120);
        setTimeout(() => this._createOsc(150, 'sawtooth', 0.4, 0.08), 240);
    }

    _playSnakeEyes() {
        for (let i = 0; i < 4; i++) {
            setTimeout(() => {
                this._createOsc(400 - i * 60, 'square', 0.15, 0.06);
            }, i * 100);
        }
        setTimeout(() => this._createOsc(80, 'sawtooth', 0.5, 0.1), 400);
    }

    _playDoubles() {
        const notes = [523, 659, 784, 1047];
        notes.forEach((n, i) => {
            setTimeout(() => this._createOsc(n, 'sine', 0.2, 0.08), i * 100);
        });
    }

    _playWin() {
        const melody = [523, 659, 784, 1047, 784, 1047, 1319];
        melody.forEach((freq, i) => {
            setTimeout(() => this._createOsc(freq, 'sine', 0.3, 0.1), i * 150);
        });
    }

    _playClick() {
        this._createOsc(800, 'sine', 0.05, 0.06);
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}

// ---- Particle System ----
class ParticleSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.particles = [];
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    createParticles(count = 60) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3,
                size: Math.random() * 2 + 0.5,
                alpha: Math.random() * 0.3 + 0.05,
                color: Math.random() > 0.5 ? '0, 240, 255' : '255, 0, 170',
            });
        }
    }

    update() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < 0) p.x = this.canvas.width;
            if (p.x > this.canvas.width) p.x = 0;
            if (p.y < 0) p.y = this.canvas.height;
            if (p.y > this.canvas.height) p.y = 0;

            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
            this.ctx.fill();
        });

        // Draw connections
        for (let i = 0; i < this.particles.length; i++) {
            for (let j = i + 1; j < this.particles.length; j++) {
                const dx = this.particles[i].x - this.particles[j].x;
                const dy = this.particles[i].y - this.particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 120) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(this.particles[i].x, this.particles[i].y);
                    this.ctx.lineTo(this.particles[j].x, this.particles[j].y);
                    this.ctx.strokeStyle = `rgba(100, 100, 180, ${0.05 * (1 - dist / 120)})`;
                    this.ctx.lineWidth = 0.5;
                    this.ctx.stroke();
                }
            }
        }

        requestAnimationFrame(() => this.update());
    }

    start() {
        this.createParticles();
        this.update();
    }
}

// ---- Confetti System ----
class ConfettiSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.confetti = [];
        this.running = false;
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    launch() {
        this.confetti = [];
        const colors = ['#00f0ff', '#ff00aa', '#ffd700', '#8b5cf6', '#00ff88', '#ff4444'];

        for (let i = 0; i < 150; i++) {
            this.confetti.push({
                x: Math.random() * this.canvas.width,
                y: -20 - Math.random() * 200,
                vx: (Math.random() - 0.5) * 4,
                vy: Math.random() * 3 + 2,
                size: Math.random() * 8 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                rotation: Math.random() * 360,
                rotSpeed: (Math.random() - 0.5) * 8,
                type: Math.random() > 0.3 ? 'rect' : 'circle',
                wobble: Math.random() * 10,
                wobbleSpeed: Math.random() * 0.1 + 0.03,
            });
        }

        this.running = true;
        this._animate();
    }

    _animate() {
        if (!this.running) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        let alive = 0;
        this.confetti.forEach(c => {
            if (c.y > this.canvas.height + 20) return;
            alive++;

            c.x += c.vx + Math.sin(c.wobble) * 0.5;
            c.y += c.vy;
            c.rotation += c.rotSpeed;
            c.wobble += c.wobbleSpeed;
            c.vy += 0.02; // gravity

            this.ctx.save();
            this.ctx.translate(c.x, c.y);
            this.ctx.rotate((c.rotation * Math.PI) / 180);
            this.ctx.fillStyle = c.color;
            this.ctx.globalAlpha = Math.max(0, 1 - c.y / this.canvas.height);

            if (c.type === 'rect') {
                this.ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(0, 0, c.size / 2, 0, Math.PI * 2);
                this.ctx.fill();
            }
            this.ctx.restore();
        });

        if (alive > 0) {
            requestAnimationFrame(() => this._animate());
        } else {
            this.running = false;
        }
    }

    stop() {
        this.running = false;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
}

// ---- Dice Rotation Mappings ----
const DICE_ROTATIONS = {
    1: { x: 0, y: 0 },
    2: { x: 0, y: 180 },
    3: { x: 0, y: -90 },
    4: { x: 0, y: 90 },
    5: { x: -90, y: 0 },
    6: { x: 90, y: 0 },
};

// ---- Game State ----
class FateDiceGame {
    constructor() {
        // Systems
        this.audio = new AudioEngine();
        this.particles = new ParticleSystem(document.getElementById('particle-canvas'));
        this.confetti = new ConfettiSystem(document.getElementById('confetti-canvas'));

        // Game state
        this.players = [
            { name: 'Player 1', totalScore: 0, turnScore: 0, rolls: 0, holds: 0, busts: 0, doublesCount: 0 },
            { name: 'Player 2', totalScore: 0, turnScore: 0, rolls: 0, holds: 0, busts: 0, doublesCount: 0 },
        ];
        this.currentPlayer = 0;
        this.isRolling = false;
        this.gameActive = false;
        this.targetScore = 100;

        // DOM
        this.screens = {
            intro: document.getElementById('intro-screen'),
            game: document.getElementById('game-screen'),
            victory: document.getElementById('victory-screen'),
        };

        this.els = {
            p1Name: document.getElementById('player1-name'),
            p2Name: document.getElementById('player2-name'),
            displayP1Name: document.getElementById('display-p1-name'),
            displayP2Name: document.getElementById('display-p2-name'),
            scoreP1: document.getElementById('score-p1'),
            scoreP2: document.getElementById('score-p2'),
            turnScoreP1: document.getElementById('turn-score-p1'),
            turnScoreP2: document.getElementById('turn-score-p2'),
            panelP1: document.getElementById('panel-p1'),
            panelP2: document.getElementById('panel-p2'),
            die1: document.getElementById('die-1'),
            die2: document.getElementById('die-2'),
            btnRoll: document.getElementById('btn-roll'),
            btnHold: document.getElementById('btn-hold'),
            rollResult: document.getElementById('roll-result'),
            turnMessage: document.getElementById('turn-message'),
            progressP1: document.getElementById('progress-p1'),
            progressP2: document.getElementById('progress-p2'),
            gameLog: document.getElementById('game-log'),
            winnerName: document.getElementById('winner-name'),
            winnerScore: document.getElementById('winner-score'),
            finalStats: document.getElementById('final-stats'),
        };

        this._bindEvents();
        this.particles.start();
    }

    _bindEvents() {
        // Intro
        document.getElementById('btn-start').addEventListener('click', () => this.startGame());
        document.getElementById('rules-toggle').addEventListener('click', () => {
            document.getElementById('rules-toggle').classList.toggle('open');
            document.getElementById('rules-panel').classList.toggle('open');
            this.audio.init();
            this.audio.play('click');
        });

        // Game
        this.els.btnRoll.addEventListener('click', () => this.roll());
        this.els.btnHold.addEventListener('click', () => this.hold());

        // Keyboard
        document.addEventListener('keydown', (e) => {
            if (!this.gameActive || this.isRolling) return;
            if (e.code === 'Space' || e.key === 'r' || e.key === 'R') {
                e.preventDefault();
                this.roll();
            }
            if (e.key === 'h' || e.key === 'H') {
                e.preventDefault();
                if (!this.els.btnHold.disabled) this.hold();
            }
        });

        // Header buttons
        document.getElementById('btn-new-game').addEventListener('click', () => this.showScreen('intro'));
        document.getElementById('btn-sound-toggle').addEventListener('click', () => {
            const on = this.audio.toggle();
            document.querySelector('.sound-on').classList.toggle('hidden', !on);
            document.querySelector('.sound-off').classList.toggle('hidden', on);
        });

        // Game log toggle
        document.getElementById('log-toggle').addEventListener('click', () => {
            document.getElementById('log-toggle').classList.toggle('open');
            this.els.gameLog.classList.toggle('open');
        });

        // Victory
        document.getElementById('btn-play-again').addEventListener('click', () => {
            this.confetti.stop();
            this.startGame();
        });
        document.getElementById('btn-main-menu').addEventListener('click', () => {
            this.confetti.stop();
            this.showScreen('intro');
        });

        // Init audio on first interaction
        document.body.addEventListener('click', () => this.audio.init(), { once: true });
    }

    showScreen(name) {
        Object.values(this.screens).forEach(s => s.classList.remove('active'));
        this.screens[name].classList.add('active');
    }

    startGame() {
        const p1Name = this.els.p1Name.value.trim() || 'Player 1';
        const p2Name = this.els.p2Name.value.trim() || 'Player 2';

        this.players = [
            { name: p1Name, totalScore: 0, turnScore: 0, rolls: 0, holds: 0, busts: 0, doublesCount: 0 },
            { name: p2Name, totalScore: 0, turnScore: 0, rolls: 0, holds: 0, busts: 0, doublesCount: 0 },
        ];

        this.currentPlayer = 0;
        this.isRolling = false;
        this.gameActive = true;

        this.els.displayP1Name.textContent = p1Name;
        this.els.displayP2Name.textContent = p2Name;
        this.els.scoreP1.textContent = '0';
        this.els.scoreP2.textContent = '0';
        this.els.turnScoreP1.textContent = '0';
        this.els.turnScoreP2.textContent = '0';
        this.els.progressP1.style.width = '0%';
        this.els.progressP2.style.width = '0%';
        this.els.rollResult.textContent = '';
        this.els.gameLog.innerHTML = '';
        this.els.btnHold.disabled = true;

        // Reset dice
        this.els.die1.style.transform = '';
        this.els.die2.style.transform = '';
        this.els.die1.className = 'die';
        this.els.die2.className = 'die';

        this._updateActivePlayer();
        this.showScreen('game');
        this.audio.play('click');

        this._addLog(`Game started! ${p1Name} vs ${p2Name}`, 'special');
        this.els.turnMessage.textContent = `${this.players[0].name}'s turn — Roll the dice!`;
    }

    _updateActivePlayer() {
        const p = this.currentPlayer;
        this.els.panelP1.classList.toggle('active', p === 0);
        this.els.panelP2.classList.toggle('active', p === 1);

        // Update dice glow
        const glowClass = p === 0 ? 'glow-cyan' : 'glow-magenta';
        this.els.die1.className = 'die ' + glowClass;
        this.els.die2.className = 'die ' + glowClass;
    }

    roll() {
        if (this.isRolling || !this.gameActive) return;
        this.isRolling = true;
        this.els.btnRoll.disabled = true;
        this.els.btnHold.disabled = true;

        this.audio.play('roll');

        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        const player = this.players[this.currentPlayer];
        player.rolls++;

        // Animate dice
        this._animateDice(d1, d2, () => {
            this._processRoll(d1, d2);
        });
    }

    _animateDice(d1, d2, callback) {
        const die1 = this.els.die1;
        const die2 = this.els.die2;

        // Get final rotations
        const rot1 = DICE_ROTATIONS[d1];
        const rot2 = DICE_ROTATIONS[d2];

        // Add extra full rotations for drama
        const extraX1 = 360 * (Math.floor(Math.random() * 2) + 2);
        const extraY1 = 360 * (Math.floor(Math.random() * 2) + 2);
        const extraX2 = 360 * (Math.floor(Math.random() * 2) + 2);
        const extraY2 = 360 * (Math.floor(Math.random() * 2) + 2);

        die1.style.setProperty('--final-x', `${rot1.x + extraX1}deg`);
        die1.style.setProperty('--final-y', `${rot1.y + extraY1}deg`);
        die2.style.setProperty('--final-x', `${rot2.x + extraX2}deg`);
        die2.style.setProperty('--final-y', `${rot2.y + extraY2}deg`);

        // Remove old animation class, trigger reflow, add new
        die1.classList.remove('rolling');
        die2.classList.remove('rolling');
        void die1.offsetWidth;  // reflow
        die1.classList.add('rolling');
        die2.classList.add('rolling');

        // After animation
        setTimeout(() => {
            die1.classList.remove('rolling');
            die2.classList.remove('rolling');
            die1.style.transform = `rotateX(${rot1.x}deg) rotateY(${rot1.y}deg)`;
            die2.style.transform = `rotateX(${rot2.x}deg) rotateY(${rot2.y}deg)`;
            callback();
        }, 850);
    }

    _processRoll(d1, d2) {
        const player = this.players[this.currentPlayer];
        const sum = d1 + d2;
        const isDoubles = d1 === d2;
        const isSnakeEyes = d1 === 1 && d2 === 1;
        const hasOne = d1 === 1 || d2 === 1;

        const glowClass = this.currentPlayer === 0 ? 'glow-cyan' : 'glow-magenta';

        if (isSnakeEyes) {
            // Snake eyes — lose ALL score
            this.audio.play('snakeEyes');
            this.els.die1.className = 'die glow-red';
            this.els.die2.className = 'die glow-red';

            const lost = player.totalScore + player.turnScore;
            this.els.rollResult.textContent = `🐍 SNAKE EYES! Lost ALL ${lost} points!`;
            this.els.rollResult.className = 'roll-result penalty';
            this.els.turnMessage.textContent = 'Total score wiped out!';
            this._addLog(`${player.name} rolled Snake Eyes! Lost all ${lost} points!`, 'danger');

            this._showFloatScore(this.els.die1, `-${lost}`, 'negative');
            player.totalScore = 0;
            player.turnScore = 0;
            player.busts++;
            this._updateScores();

            setTimeout(() => this._switchPlayer(), 1800);

        } else if (hasOne) {
            // Single 1 — lose turn score
            this.audio.play('bust');
            this.els.die1.className = 'die glow-red';
            this.els.die2.className = 'die glow-red';

            const lost = player.turnScore;
            this.els.rollResult.textContent = `💀 Busted! Lost ${lost} turn points!`;
            this.els.rollResult.className = 'roll-result penalty';
            this.els.turnMessage.textContent = 'Turn score lost!';
            this._addLog(`${player.name} rolled a 1! Lost ${lost} turn points.`, 'danger');

            if (lost > 0) this._showFloatScore(this.els.die1, `-${lost}`, 'negative');
            player.turnScore = 0;
            player.busts++;
            this._updateScores();

            setTimeout(() => this._switchPlayer(), 1500);

        } else if (isDoubles) {
            // Doubles — double points!
            this.audio.play('doubles');
            this.els.die1.className = 'die glow-gold';
            this.els.die2.className = 'die glow-gold';

            const doublePoints = sum * 2;
            player.turnScore += doublePoints;
            player.doublesCount++;
            this.els.rollResult.textContent = `✨ DOUBLES! +${doublePoints} points!`;
            this.els.rollResult.className = 'roll-result bonus';
            this.els.turnMessage.textContent = `${sum} × 2 = ${doublePoints} bonus points!`;
            this._addLog(`${player.name} rolled doubles (${d1}+${d2})! +${doublePoints} points!`, 'special');

            this._showFloatScore(this.els.die1, `+${doublePoints}`, 'bonus');
            this._updateScores();
            this._enableButtons();

        } else {
            // Normal roll
            player.turnScore += sum;
            this.els.die1.className = 'die ' + glowClass;
            this.els.die2.className = 'die ' + glowClass;

            this.els.rollResult.textContent = `+${sum}`;
            this.els.rollResult.className = 'roll-result normal';
            this.els.turnMessage.textContent = `Rolled ${d1} + ${d2} = ${sum}`;
            this._addLog(`${player.name} rolled ${d1}+${d2} = ${sum}`, this.currentPlayer === 0 ? 'p1' : 'p2');

            this._showFloatScore(this.els.die1, `+${sum}`, 'positive');
            this._updateScores();
            this._enableButtons();
        }
    }

    hold() {
        if (this.isRolling || !this.gameActive) return;

        const player = this.players[this.currentPlayer];
        const banked = player.turnScore;
        player.totalScore += banked;
        player.holds++;

        this.audio.play('hold');
        this._addLog(`${player.name} held and banked ${banked} points! Total: ${player.totalScore}`, this.currentPlayer === 0 ? 'p1' : 'p2');

        this.els.rollResult.textContent = `🏦 Banked ${banked} points!`;
        this.els.rollResult.className = 'roll-result bonus';
        this._showFloatScore(
            this.currentPlayer === 0 ? this.els.scoreP1 : this.els.scoreP2,
            `+${banked}`,
            'positive'
        );

        player.turnScore = 0;
        this._updateScores();

        // Check win
        if (player.totalScore >= this.targetScore) {
            this.gameActive = false;
            setTimeout(() => this._handleVictory(), 800);
            return;
        }

        setTimeout(() => this._switchPlayer(), 1000);
    }

    _switchPlayer() {
        this.currentPlayer = this.currentPlayer === 0 ? 1 : 0;
        const player = this.players[this.currentPlayer];
        player.turnScore = 0;

        this._updateActivePlayer();
        this._updateScores();

        this.els.rollResult.textContent = '';
        this.els.turnMessage.textContent = `${player.name}'s turn — Roll the dice!`;
        this._enableButtons();
        this.els.btnHold.disabled = true; // Can't hold without rolling first
    }

    _enableButtons() {
        this.isRolling = false;
        this.els.btnRoll.disabled = false;
        this.els.btnHold.disabled = false;
    }

    _updateScores() {
        const p1 = this.players[0];
        const p2 = this.players[1];

        // Animate score changes
        this._animateValue(this.els.scoreP1, p1.totalScore);
        this._animateValue(this.els.scoreP2, p2.totalScore);
        this.els.turnScoreP1.textContent = p1.turnScore;
        this.els.turnScoreP2.textContent = p2.turnScore;

        // Update progress bars
        this.els.progressP1.style.width = `${Math.min(100, (p1.totalScore / this.targetScore) * 100)}%`;
        this.els.progressP2.style.width = `${Math.min(100, (p2.totalScore / this.targetScore) * 100)}%`;

        // Score pop animation
        if (this.currentPlayer === 0) {
            this.els.turnScoreP1.classList.remove('score-pop');
            void this.els.turnScoreP1.offsetWidth;
            this.els.turnScoreP1.classList.add('score-pop');
        } else {
            this.els.turnScoreP2.classList.remove('score-pop');
            void this.els.turnScoreP2.offsetWidth;
            this.els.turnScoreP2.classList.add('score-pop');
        }
    }

    _animateValue(el, target) {
        const current = parseInt(el.textContent) || 0;
        if (current === target) return;

        const diff = target - current;
        const steps = Math.min(Math.abs(diff), 20);
        const increment = diff / steps;
        let step = 0;

        const anim = () => {
            step++;
            const val = step === steps ? target : Math.round(current + increment * step);
            el.textContent = val;
            if (step < steps) requestAnimationFrame(anim);
        };
        requestAnimationFrame(anim);

        // Pop animation
        el.classList.remove('score-pop');
        void el.offsetWidth;
        el.classList.add('score-pop');
    }

    _showFloatScore(anchor, text, type) {
        const float = document.createElement('div');
        float.className = `float-score ${type}`;
        float.textContent = text;

        const rect = anchor.getBoundingClientRect();
        float.style.left = `${rect.left + rect.width / 2}px`;
        float.style.top = `${rect.top}px`;

        document.body.appendChild(float);
        setTimeout(() => float.remove(), 1200);
    }

    _addLog(text, type = '') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = text;
        this.els.gameLog.prepend(entry);

        // Keep log manageable
        while (this.els.gameLog.children.length > 50) {
            this.els.gameLog.lastChild.remove();
        }
    }

    _handleVictory() {
        const winner = this.players[this.currentPlayer];
        const loser = this.players[this.currentPlayer === 0 ? 1 : 0];

        this.els.winnerName.textContent = winner.name;
        this.els.winnerName.style.color = this.currentPlayer === 0 ? 'var(--p1-primary)' : 'var(--p2-primary)';
        this.els.winnerScore.textContent = `Final Score: ${winner.totalScore}`;

        this.els.finalStats.innerHTML = `
            <div class="stat">
                <div class="stat-value">${winner.rolls}</div>
                <div class="stat-label">Rolls</div>
            </div>
            <div class="stat">
                <div class="stat-value">${winner.holds}</div>
                <div class="stat-label">Holds</div>
            </div>
            <div class="stat">
                <div class="stat-value">${winner.doublesCount}</div>
                <div class="stat-label">Doubles</div>
            </div>
            <div class="stat">
                <div class="stat-value">${winner.busts}</div>
                <div class="stat-label">Busts</div>
            </div>
            <div class="stat">
                <div class="stat-value">${loser.totalScore}</div>
                <div class="stat-label">${loser.name}</div>
            </div>
        `;

        this.showScreen('victory');
        this.audio.play('win');

        setTimeout(() => this.confetti.launch(), 300);
        setTimeout(() => this.confetti.launch(), 1500);
    }
}

// ---- Loader System ----
class LoaderSystem {
    constructor() {
        this.bar = document.getElementById('loader-bar-fill');
        this.barGlow = document.querySelector('.loader-bar-glow');
        this.status = document.getElementById('loader-status');
        this.loaderScreen = document.getElementById('loader-screen');
        this.introScreen = document.getElementById('intro-screen');
        this.progress = 0;
    }

    async run() {
        const phases = [
            { target: 20, text: 'Initializing...', duration: 500 },
            { target: 45, text: 'Loading assets...', duration: 600 },
            { target: 65, text: 'Building 3D engine...', duration: 700 },
            { target: 80, text: 'Preparing dice physics...', duration: 500 },
            { target: 92, text: 'Setting up arena...', duration: 400 },
            { target: 100, text: 'Ready!', duration: 300 },
        ];

        for (const phase of phases) {
            this.status.textContent = phase.text;
            await this._animateTo(phase.target, phase.duration);
            await this._wait(150);
        }

        // Final flash effect
        this.bar.style.boxShadow = '0 0 20px rgba(0, 240, 255, 0.6)';
        await this._wait(400);

        // Transition to intro
        this.loaderScreen.classList.add('fade-out');
        await this._wait(300);
        this.introScreen.classList.add('active');
        await this._wait(600);
        this.loaderScreen.style.display = 'none';

        // Start the game engine
        new FateDiceGame();
    }

    _animateTo(target, duration) {
        return new Promise(resolve => {
            const start = this.progress;
            const diff = target - start;
            const startTime = performance.now();

            const step = (now) => {
                const elapsed = now - startTime;
                const t = Math.min(elapsed / duration, 1);
                // Ease out cubic
                const ease = 1 - Math.pow(1 - t, 3);
                this.progress = start + diff * ease;
                this.bar.style.width = `${this.progress}%`;
                this.barGlow.style.width = `${this.progress}%`;

                if (t < 1) {
                    requestAnimationFrame(step);
                } else {
                    this.progress = target;
                    resolve();
                }
            };
            requestAnimationFrame(step);
        });
    }

    _wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
    // Wait for fonts to load, then run loader
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            new LoaderSystem().run();
        });
    } else {
        new LoaderSystem().run();
    }
});
