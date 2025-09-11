const canvas = document.getElementById('kochCanvas');
const ctx = canvas.getContext('2d');
const ratioASlider = document.getElementById('ratioA');
const ratioAValueSpan = document.getElementById('ratioAValue');
const ratioBSlider = document = document.getElementById('ratioB');
const ratioBValueSpan = document.getElementById('ratioBValue');
const increaseDepthBtn = document.getElementById('increaseDepth');
const decreaseDepthBtn = document.getElementById('decreaseDepth');
const depthDisplay = document.getElementById('depthDisplay');
const toggleModeBtn = document.getElementById('toggleMode');
const paletteContainer = document.getElementById('palette-container');
const generateRandomBtn = document.getElementById('generateRandomBtn');
const saveImageBtn = document.getElementById('saveImage');
const generateChaosFractalBtn = document.getElementById('generateChaosFractal');

ctx.lineWidth = 1.5;
ctx.lineCap = 'round';

let ratioHistory = [];
let currentDepth = 0;
const MAX_DEPTH = 8;
let persistentMode = true;

let scale = 1.0;
let initialDistance = null;
let lastTouchPos = null;
let offsetX = 0;
let offsetY = 0;

const NUM_CHAOS_PATTERNS = 8;
let chaosPatterns = [];
let isChaosMode = false;

let chaosSelectionMap = [];

function hsvToRgb(h, s, v) {
    let r, g, b;
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    switch (i % 6) {
        case 0: r = v, g = t, b = p; break;
        case 1: r = q, g = v, b = p; break;
        case 2: r = p, g = v, b = t; break;
        case 3: r = p, g = q, b = v; break;
        case 4: r = t, g = p, b = v; break;
        case 5: r = v, g = p, b = q; break;
    }
    return `rgb(${Math.floor(r * 255)}, ${Math.floor(g * 255)}, ${Math.floor(b * 255)})`;
}

const RAINBOW_HUES = [270, 240, 210, 190, 160, 110, 60, 30, 0];
const ORANGE_PALETTE = [
    hsvToRgb(30/360, 0.9, 0.4),
    hsvToRgb(30/360, 0.9, 0.5),
    hsvToRgb(30/360, 0.9, 0.6),
    hsvToRgb(30/360, 0.9, 0.7),
    hsvToRgb(30/360, 0.9, 0.8),
    hsvToRgb(30/360, 0.9, 0.9),
    hsvToRgb(30/360, 0.9, 0.95),
    hsvToRgb(30/360, 0.9, 0.98),
    hsvToRgb(30/360, 0.9, 1.0)
];

function generateRandomPalette(steps, saturation, value) {
    const palette = [];
    const randomHues = Array.from({length: steps}, () => Math.random());
    for (let i = randomHues.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [randomHues[i], randomHues[j]] = [randomHues[j], randomHues[i]];
    }
    randomHues.forEach(hue => {
        palette.push(hsvToRgb(hue, saturation, value));
    });
    return palette;
}

const PALETTES = {
    'rainbow-hue': {
        label: '虹色',
        colors: RAINBOW_HUES.map(h => hsvToRgb(h / 360, 0.9, 0.9))
    },
    'orange-gradient': {
        label: 'オレンジグラデーション',
        colors: ORANGE_PALETTE
    },
    'random-color': {
        label: 'ランダム（高彩度）',
        colors: generateRandomPalette(MAX_DEPTH + 1, 0.9, 0.9)
    }
};

let selectedPalette = 'rainbow-hue';

function getInitialLines() {
    const size = 400;
    const h = size * Math.sqrt(3) / 2;
    const startX = (canvas.width - size) / 2;
    const startY = (canvas.height * 2) / 3;
    return [
        { x1: startX, y1: startY, x2: startX + size, y2: startY },
        { x1: startX + size, y1: startY, x2: startX + size / 2, y2: startY - h },
        { x1: startX + size / 2, y1: startY - h, x2: startX, y2: startY }
    ];
}

function getColorByDepth(depth) {
    const colors = PALETTES[selectedPalette].colors;
    return colors[Math.min(depth, colors.length - 1)]; 
}

function toggleDrawingMode() {
    persistentMode = !persistentMode;
    toggleModeBtn.textContent = persistentMode ? '残像なしモード' : '残像ありモード';
    redraw();
}

function drawKochLine(p1, p2, depth, maxDepth, pattern) {
    if (depth >= maxDepth) {
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        return;
    }
    
    let ratio;
    if (depth < pattern.length) {
        ratio = pattern[depth];
    } else {
        ratio = { ratioA: 0.333, ratioB: 0.333 };
    }

    if (ratio.ratioA + ratio.ratioB >= 1.0) {
        ratio = { ratioA: 0.333, ratioB: 0.333 };
    }

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;

    const pA = { x: p1.x + dx * ratio.ratioA, y: p1.y + dy * ratio.ratioA };
    const pB = { x: p2.x - dx * ratio.ratioB, y: p2.y - dy * ratio.ratioB };

    const angle = Math.PI / 3;
    const pC = {
        x: pA.x + (pB.x - pA.x) * Math.cos(angle) - (pB.y - pA.y) * Math.sin(angle),
        y: pA.y + (pB.x - pA.x) * Math.sin(angle) + (pB.y - pA.y) * Math.cos(angle)
    };

    drawKochLine(p1, pA, depth + 1, maxDepth, pattern);
    drawKochLine(pA, pC, depth + 1, maxDepth, pattern);
    drawKochLine(pC, pB, depth + 1, maxDepth, pattern);
    drawKochLine(pB, p2, depth + 1, maxDepth, pattern);
}

function generateChaosPatterns() {
    chaosPatterns = [];
    for (let i = 0; i < NUM_CHAOS_PATTERNS; i++) {
        const pattern = [];
        for (let d = 0; d <= MAX_DEPTH; d++) {
            let ratioA = Math.random() * 0.45;
            let ratioB = Math.random() * (0.9 - ratioA);
            ratioB = Math.min(ratioB, 0.45);
            pattern.push({ ratioA: parseFloat(ratioA.toFixed(3)), ratioB: parseFloat(ratioB.toFixed(3)) });
        }
        chaosPatterns.push(pattern);
    }
}

function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(canvas.width / 2 + offsetX, canvas.height / 2 + offsetY);
    ctx.scale(scale, scale);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);

    const initialLines = getInitialLines();

    if (isChaosMode) {
        // バグ技モードでは、深度0からMAX_DEPTHまでをすべて重ねて描画する
        for (let d = 0; d <= MAX_DEPTH; d++) {
            const patternIndex = chaosSelectionMap[d];
            const selectedPattern = chaosPatterns[patternIndex];
            ctx.strokeStyle = getColorByDepth(d);
            initialLines.forEach(line => {
                drawKochLine(
                    { x: line.x1, y: line.y1 },
                    { x: line.x2, y: line.y2 },
                    0, d, selectedPattern
                );
            });
        }
    } else {
        // 通常モードの描画ロジック
        if (persistentMode) {
            for (let d = 0; d <= currentDepth; d++) {
                ctx.strokeStyle = getColorByDepth(d);
                initialLines.forEach(line => {
                    drawKochLine(
                        { x: line.x1, y: line.y1 },
                        { x: line.x2, y: line.y2 },
                        0, d, ratioHistory
                    );
                });
            }
        } else {
            ctx.strokeStyle = getColorByDepth(currentDepth);
            initialLines.forEach(line => {
            drawKochLine(
                    { x: line.x1, y: line.y1 },
                    { x: line.x2, y: line.y2 },
                    0, currentDepth, ratioHistory
                );
            });
        }
    }

    ctx.restore();

    ratioASlider.disabled = isChaosMode;
    ratioBSlider.disabled = isChaosMode;
    // バグ技モードでは深度ボタンを無効にする
    increaseDepthBtn.disabled = isChaosMode;
    decreaseDepthBtn.disabled = isChaosMode;
    depthDisplay.textContent = `現在の深さ: ${currentDepth} / ${MAX_DEPTH}`;
}

function recreatePaletteElements() {
    paletteContainer.innerHTML = '';
    for (const key in PALETTES) {
        const paletteData = PALETTES[key];
        const paletteDiv = document.createElement('div');
        paletteDiv.className = 'color-palette';
        paletteDiv.dataset.palette = key;
        paletteData.colors.forEach(color => {
            const block = document.createElement('div');
            block.className = 'color-block';
            block.style.backgroundColor = color;
            paletteDiv.appendChild(block);
        });
        const label = document.createElement('div');
        label.className = 'color-label';
        label.textContent = paletteData.label;
        paletteDiv.appendChild(label);
        paletteContainer.appendChild(paletteDiv);
    }
    updatePaletteSelection(selectedPalette);
}

function updatePaletteSelection(key) {
    document.querySelectorAll('.color-palette').forEach(el => {
        el.classList.remove('selected');
        if (el.dataset.palette === key) {
            el.classList.add('selected');
        }
    });
    generateRandomBtn.style.display = (key === 'random-color') ? 'inline-block' : 'none';
}

ratioASlider.addEventListener('input', () => {
    ratioAValueSpan.textContent = ratioASlider.value;
    if (!isChaosMode) {
        ratioHistory[currentDepth] = { ratioA: parseFloat(ratioASlider.value), ratioB: parseFloat(ratioBSlider.value) };
        redraw();
    }
});

ratioBSlider.addEventListener('input', () => {
    ratioBValueSpan.textContent = ratioBSlider.value;
    if (!isChaosMode) {
        ratioHistory[currentDepth] = { ratioA: parseFloat(ratioASlider.value), ratioB: parseFloat(ratioBSlider.value) };
        redraw();
    }
});

increaseDepthBtn.addEventListener('click', () => {
    if (!isChaosMode && currentDepth < MAX_DEPTH) {
        currentDepth++;
        ratioHistory[currentDepth] = { ratioA: parseFloat(ratioASlider.value), ratioB: parseFloat(ratioBSlider.value) };
        redraw();
    }
});

decreaseDepthBtn.addEventListener('click', () => {
    if (!isChaosMode && currentDepth > 0) {
        currentDepth--;
        ratioHistory.splice(currentDepth + 1);
        const prevRatios = ratioHistory[currentDepth] || { ratioA: 0.333, ratioB: 0.333 };
        ratioASlider.value = prevRatios.ratioA;
        ratioBSlider.value = prevRatios.ratioB;
        ratioAValueSpan.textContent = prevRatios.ratioA;
        ratioBValueSpan.textContent = prevRatios.ratioB;
        redraw();
    }
});

toggleModeBtn.addEventListener('click', toggleDrawingMode);

paletteContainer.addEventListener('click', (event) => {
    let target = event.target;
    while (target && !target.classList.contains('color-palette')) {
        target = target.parentElement;
    }
    if (target) {
        selectedPalette = target.dataset.palette;
        updatePaletteSelection(selectedPalette);
        redraw();
    }
});

generateRandomBtn.addEventListener('click', () => {
    PALETTES['random-color'].colors = generateRandomPalette(MAX_DEPTH + 1, 0.9, 0.9);
    recreatePaletteElements();
    redraw();
});

generateChaosFractalBtn.addEventListener('click', () => {
    isChaosMode = !isChaosMode;
    generateChaosFractalBtn.textContent = isChaosMode ? '通常フラクタルに戻す' : 'バグ技コッホ曲線を生成';
    if (isChaosMode) {
        // バグ技モードに切り替える際、深度ごとに異なるランダムパターンを選択
        chaosSelectionMap = [];
        for (let i = 0; i <= MAX_DEPTH; i++) {
            const randomIndex = Math.floor(Math.random() * NUM_CHAOS_PATTERNS);
            chaosSelectionMap.push(randomIndex);
        }
        currentDepth = MAX_DEPTH; // 表示深度を8に固定
    } else {
        currentDepth = 0;
        ratioHistory = [];
        for(let i=0; i<=MAX_DEPTH; i++) {
            ratioHistory.push({ ratioA: 0.333, ratioB: 0.333 });
        }
        ratioASlider.value = 0.333;
        ratioBSlider.value = 0.333;
        ratioAValueSpan.textContent = 0.333;
        ratioBValueSpan.textContent = 0.333;
    }
    redraw();
});

canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
        lastTouchPos = { x: event.clientX, y: event.clientY };
    }
});

canvas.addEventListener('mousemove', (event) => {
    if (lastTouchPos) {
        const dx = event.clientX - lastTouchPos.x;
        const dy = event.clientY - lastTouchPos.y;
        offsetX += dx;
        offsetY += dy;
        lastTouchPos = { x: event.clientX, y: event.clientY };
        redraw();
    }
});

canvas.addEventListener('mouseup', () => {
    lastTouchPos = null;
});

canvas.addEventListener('mouseleave', () => {
    lastTouchPos = null;
});

canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const scaleFactor = 1.1;
    const delta = Math.sign(event.deltaY);
    if (delta > 0) {
        scale /= scaleFactor;
    } else {
        scale *= scaleFactor;
    }
    scale = Math.min(scale, 1.0);
    redraw();
});

canvas.addEventListener('touchstart', (event) => {
    if (event.touches.length === 2) {
        const touch1 = event.touches[0];
        const touch2 = event.touches[1];
        initialDistance = Math.sqrt(
            Math.pow(touch2.clientX - touch1.clientX, 2) +
            Math.pow(touch2.clientY - touch1.clientY, 2)
        );
    } else if (event.touches.length === 1) {
        lastTouchPos = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
});

canvas.addEventListener('touchmove', (event) => {
    if (event.touches.length === 2 && initialDistance) {
        const touch1 = event.touches[0];
        const touch2 = event.touches[1];
        const currentDistance = Math.sqrt(
            Math.pow(touch2.clientX - touch1.clientX, 2) +
            Math.pow(touch2.clientY - touch1.clientY, 2)
        );
        const scaleChange = currentDistance / initialDistance;
        scale = scale * scaleChange;
        scale = Math.min(scale, 1.0);
        initialDistance = currentDistance;
        redraw();
    } else if (event.touches.length === 1 && lastTouchPos) {
        const dx = event.touches[0].clientX - lastTouchPos.x;
        const dy = event.touches[0].clientY - lastTouchPos.y;
        offsetX += dx;
        offsetY += dy;
        lastTouchPos = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        redraw();
    }
});

canvas.addEventListener('touchend', () => {
    initialDistance = null;
    lastTouchPos = null;
});

saveImageBtn.addEventListener('click', () => {
    const dataURL = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = 'koch_fractal.png';
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

// 初期化
recreatePaletteElements();
// 8種類のパターンを事前に生成
generateChaosPatterns();
// 通常モードの初期状態を設定
for(let i=0; i<=MAX_DEPTH; i++) {
    ratioHistory.push({ ratioA: 0.333, ratioB: 0.333 });
}
redraw();