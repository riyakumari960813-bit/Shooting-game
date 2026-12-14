
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const bestEl = document.getElementById('best');

let bestScore = 0;

try {
    bestScore = Number(localStorage.getItem('neon_starfighter_best')) || 0;
} catch { }

bestEl.textContent = bestScore;

const keys = {};

let state = 'MENU';
let score = 0;
let lives = 3;
let lastTime = 0;
let spawnTimer = 0;
let shootCooldown = 0;
let rapidFireTimer = 0;
let invulnTimer = 0;
let isTouching = false;

const player = {
    x: 240,
    y: 560,
    w: 32,
    h: 36,
    speed: 340
};

let bullets = [];
let enemies = [];
let particles = [];
let powerups = [];

const stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.8 + 0.5,
    s: Math.random() * 60 + 25
}));

function resetGame() {
    score = 0;
    lives = 3;
    spawnTimer = 0;
    shootCooldown = 0;
    rapidFireTimer = 0;
    invulnTimer = 0;

    player.x = canvas.width / 2;
    player.y = canvas.height - 70;

    bullets = [];
    enemies = [];
    particles = [];
    powerups = [];

    scoreEl.textContent = score;
    livesEl.textContent = lives;

    state = 'PLAYING';
}

function spawnExplosion(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 180 + 40;

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.5 + Math.random() * 0.3,
            maxLife: 0.8,
            r: Math.random() * 3 + 1.5,
            color
        });
    }
}

function spawnEnemy() {
    const difficulty = 1 + Math.min(score / 1500, 2.2);
    const isTank = Math.random() < 0.22;
    const radius = isTank ? 22 : 14;

    enemies.push({
        x: radius + Math.random() * (canvas.width - radius * 2),
        y: -radius,
        r: radius,
        hp: isTank ? 3 : 1,
        maxHp: isTank ? 3 : 1,
        speed: (isTank ? 85 : 135 + Math.random() * 80) * difficulty,
        color: isTank ? '#f43f5e' : '#a855f7',
        points: isTank ? 50 : 15
    });
}

function update(dt) {

    // Moving stars
    for (const st of stars) {
        st.y += st.s * dt;

        if (st.y > canvas.height) {
            st.y = 0;
            st.x = Math.random() * canvas.width;
        }
    }

    if (state !== 'PLAYING') return;

    // Player movement
    let dx = 0;
    let dy = 0;

    if (keys['ArrowLeft'] || keys['KeyA']) dx--;
    if (keys['ArrowRight'] || keys['KeyD']) dx++;
    if (keys['ArrowUp'] || keys['KeyW']) dy--;
    if (keys['ArrowDown'] || keys['KeyS']) dy++;

    if (dx !== 0 && dy !== 0) {
        dx *= 0.7071;
        dy *= 0.7071;
    }

    player.x = Math.max(
        20,
        Math.min(canvas.width - 20, player.x + dx * player.speed * dt)
    );

    player.y = Math.max(
        30,
        Math.min(canvas.height - 25, player.y + dy * player.speed * dt)
    );

    // Timers
    if (shootCooldown > 0) shootCooldown -= dt;
    if (rapidFireTimer > 0) rapidFireTimer -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;

    // Shooting
    if ((keys['Space'] || isTouching) && shootCooldown <= 0) {
        const isRapid = rapidFireTimer > 0;

        shootCooldown = isRapid ? 0.09 : 0.19;

        bullets.push({
            x: player.x,
            y: player.y - 18,
            vy: -560,
            r: 4
        });

        if (isRapid) {
            bullets.push({
                x: player.x - 12,
                y: player.y - 10,
                vy: -540,
                r: 3
            });

            bullets.push({
                x: player.x + 12,
                y: player.y - 10,
                vy: -540,
                r: 3
            });
        }
    }

    // Spawn enemies
    spawnTimer -= dt;

    if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = Math.max(0.28, 0.95 - score / 2500);
    }

    // Bullets movement
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y += bullets[i].vy * dt;

        if (bullets[i].y < -10) {
            bullets.splice(i, 1);
        }
    }

    // Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];

        p.y += 110 * dt;

        const dist = Math.hypot(
            p.x - player.x,
            p.y - player.y
        );

        if (dist < p.r + 18) {
            rapidFireTimer = 6;
            spawnExplosion(p.x, p.y, '#22d3ee', 10);
            powerups.splice(i, 1);
        } else if (p.y > canvas.height + 20) {
            powerups.splice(i, 1);
        }
    }

    // Enemies and collisions
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];

        e.y += e.speed * dt;

        let destroyed = false;

        // Bullet collision
        for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];

            if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
                bullets.splice(j, 1);
                e.hp--;

                spawnExplosion(b.x, b.y, '#38bdf8', 4);

                if (e.hp <= 0) {
                    score += e.points;
                    scoreEl.textContent = score;

                    spawnExplosion(e.x, e.y, e.color, 16);

                    if (Math.random() < 0.08) {
                        powerups.push({
                            x: e.x,
                            y: e.y,
                            r: 10
                        });
                    }

                    enemies.splice(i, 1);
                    destroyed = true;
                    break;
                }
            }
        }

        if (destroyed) continue;

        // Player collision
        if (
            invulnTimer <= 0 &&
            Math.hypot(e.x - player.x, e.y - player.y) < e.r + 15
        ) {
            spawnExplosion(player.x, player.y, '#fbbf24', 22);

            enemies.splice(i, 1);

            lives--;
            livesEl.textContent = lives;

            invulnTimer = 1.6;

            if (lives <= 0) {
                state = 'GAMEOVER';

                if (score > bestScore) {
                    bestScore = score;
                    bestEl.textContent = bestScore;

                    try {
                        localStorage.setItem(
                            'neon_starfighter_best',
                            String(bestScore)
                        );
                    } catch { }
                }
            }

            continue;
        }

        if (e.y > canvas.height + e.r) {
            enemies.splice(i, 1);
        }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];

        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;

        if (pt.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

function drawShip(x, y) {
    ctx.save();
    ctx.translate(x, y);

    if (invulnTimer > 0 && Math.floor(invulnTimer * 12) % 2 === 0) {
        ctx.globalAlpha = 0.35;
    }

    // Thruster
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 22 + Math.random() * 8);
    ctx.lineTo(6, 14);
    ctx.fill();

    // Ship body
    ctx.fillStyle = rapidFireTimer > 0 ? '#22d3ee' : '#38bdf8';

    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(15, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Stars
    ctx.fillStyle = 'rgba(255,255,255,0.7)';

    for (const st of stars) {
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
    }

    if (state === 'PLAYING' || state === 'GAMEOVER') {

        // Powerups
        for (const p of powerups) {
            ctx.fillStyle = '#22d3ee';

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#070913';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', p.x, p.y + 1);
        }

        // Bullets
        ctx.fillStyle = '#7dd3fc';

        for (const b of bullets) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Enemies
        for (const e of enemies) {
            ctx.fillStyle = e.color;

            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#ffffff44';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        if (lives > 0) {
            drawShip(player.x, player.y);
        }

        // Particles
        for (const pt of particles) {
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;

            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalAlpha = 1;
    }

    // Menu and Game Over
    if (state === 'MENU' || state === 'GAMEOVER') {
        ctx.fillStyle = 'rgba(7, 9, 19, 0.72)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 36px system-ui, sans-serif';

        ctx.fillText(
            state === 'MENU' ? 'NEON STARFIGHTER' : 'GAME OVER',
            canvas.width / 2,
            260
        );

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '18px system-ui, sans-serif';

        if (state === 'GAMEOVER') {
            ctx.fillText(
                `Final Score: ${score}`,
                canvas.width / 2,
                305
            );
        }

        ctx.fillStyle = '#94a3b8';

        ctx.fillText(
            'Press SPACE or Click/Tap to Start',
            canvas.width / 2,
            355
        );
    }
}

function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);

    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'Space' && state !== 'PLAYING') {
        e.preventDefault();
        resetGame();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Touch and mouse controls
canvas.addEventListener('pointerdown', (e) => {
    isTouching = true;

    if (state !== 'PLAYING') {
        resetGame();
    }

    moveToPointer(e);
});

canvas.addEventListener('pointermove', (e) => {
    if (isTouching && state === 'PLAYING') {
        moveToPointer(e);
    }
});

window.addEventListener('pointerup', () => {
    isTouching = false;
});

window.addEventListener('pointercancel', () => {
    isTouching = false;
});

function moveToPointer(e) {
    const rect = canvas.getBoundingClientRect();

    player.x = Math.max(
        20,
        Math.min(
            canvas.width - 20,
            ((e.clientX - rect.left) / rect.width) * canvas.width
        )
    );

    player.y = Math.max(
        30,
        Math.min(
            canvas.height - 25,
            ((e.clientY - rect.top) / rect.height) * canvas.height
        )
    );
}

// Start game loop
requestAnimationFrame((t) => {
    lastTime = t;
    loop(t);
});
