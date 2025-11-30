import './style.css'

const canvas = document.getElementById('bubbleCanvas');
const scoreElement = document.getElementById('score');
const ctx = canvas.getContext('2d');

let width, height;
let bubbles = [];
let particles = [];
let score = 0;

// Sound context
let audioCtx;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playPopSound() {
  if (!audioCtx) initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const t = audioCtx.currentTime;
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = 'sine';
  
  // More realistic pop: fast pitch drop
  oscillator.frequency.setValueAtTime(800, t);
  oscillator.frequency.exponentialRampToValueAtTime(100, t + 0.08);

  // Envelope: fast attack, fast decay
  gainNode.gain.setValueAtTime(0, t);
  gainNode.gain.linearRampToValueAtTime(0.5, t + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.08);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start(t);
  oscillator.stop(t + 0.1);
}

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 8;
    this.vy = (Math.random() - 0.5) * 8;
    this.life = 1.0;
    this.color = color;
  }
  
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.05;
  }
  
  draw() {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }
}

class Bubble {
  constructor(x, y, r) {
    this.x = x;
    this.y = y;
    this.r = r || Math.random() * 30 + 30; // Radius between 30 and 60
    this.vx = (Math.random() - 0.5) * 2;
    this.vy = (Math.random() - 0.5) * 2;
    this.hue = Math.random() * 360;
    this.color = `hsla(${this.hue}, 80%, 60%, 0.4)`;
    this.strokeColor = `hsla(${this.hue}, 80%, 80%, 0.8)`;
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    
    // Gradient for glossy look
    const gradient = ctx.createRadialGradient(
      this.x - this.r * 0.3, 
      this.y - this.r * 0.3, 
      this.r * 0.1, 
      this.x, 
      this.y, 
      this.r
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.2, this.color);
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.1)');
    
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // Improved Reflection (Soft highlight instead of hard ellipse)
    ctx.save();
    ctx.beginPath();
    // A soft crescent on the top left
    ctx.arc(this.x, this.y, this.r * 0.8, Math.PI, 1.5 * Math.PI, false);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    
    // Smaller secondary highlight
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r * 0.8, 0.2 * Math.PI, 0.4 * Math.PI, false);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  update() {
    // Move
    this.x += this.vx;
    this.y += this.vy;

    // Wall collision (bounce)
    if (this.x - this.r < 0) { this.x = this.r; this.vx *= -1; }
    if (this.x + this.r > width) { this.x = width - this.r; this.vx *= -1; }
    if (this.y - this.r < 0) { this.y = this.r; this.vy *= -1; }
    if (this.y + this.r > height) { this.y = height - this.r; this.vy *= -1; }

    // Friction
    this.vx *= 0.98;
    this.vy *= 0.98;
    
    // Center attraction (keep them somewhat together)
    const dx = width / 2 - this.x;
    const dy = height / 2 - this.y;
    this.vx += dx * 0.0002;
    this.vy += dy * 0.0002;
  }
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}

function init() {
  resize();
  window.addEventListener('resize', resize);
  
  // Create initial bubbles
  for (let i = 0; i < 40; i++) {
    bubbles.push(new Bubble(
      Math.random() * width,
      Math.random() * height
    ));
  }

  loop();
}

function resolveCollisions() {
  for (let i = 0; i < bubbles.length; i++) {
    for (let j = i + 1; j < bubbles.length; j++) {
      const b1 = bubbles[i];
      const b2 = bubbles[j];
      
      const dx = b2.x - b1.x;
      const dy = b2.y - b1.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = b1.r + b2.r;

      if (dist < minDist) {
        // Overlap detected
        const angle = Math.atan2(dy, dx);
        const overlap = minDist - dist;
        
        // Push apart
        const force = overlap * 0.05; // Spring constant
        const fx = Math.cos(angle) * force;
        const fy = Math.sin(angle) * force;
        
        b1.vx -= fx;
        b1.vy -= fy;
        b2.vx += fx;
        b2.vy += fy;
      }
    }
  }
}

function loop() {
  ctx.clearRect(0, 0, width, height);
  
  resolveCollisions();
  
  bubbles.forEach(b => {
    b.update();
    b.draw();
  });
  
  // Update and draw particles
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw();
    if (particles[i].life <= 0) {
      particles.splice(i, 1);
    }
  }
  
  requestAnimationFrame(loop);
}

canvas.addEventListener('mousedown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  
  // Find clicked bubble (iterate backwards to find top-most)
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    const dx = mouseX - b.x;
    const dy = mouseY - b.y;
    if (dx * dx + dy * dy < b.r * b.r) {
      // Pop!
      playPopSound();
      
      // Update Score
      score++;
      scoreElement.innerText = `Score: ${score}`;
      
      // Spawn particles
      for (let k = 0; k < 10; k++) {
        particles.push(new Particle(b.x, b.y, b.strokeColor));
      }

      // Remove bubble
      bubbles.splice(i, 1);
      
      // Spawn new bubbles
      const spawnCount = Math.floor(Math.random() * 4); // 0 to 3
      for (let j = 0; j < spawnCount; j++) {
        const newR = b.r * (0.6 + Math.random() * 0.4); 
        if (newR > 15) { 
             bubbles.push(new Bubble(
                b.x + (Math.random() - 0.5) * 50,
                b.y + (Math.random() - 0.5) * 50,
                newR
             ));
        }
      }
      
      break; 
    }
  }
});

init();
