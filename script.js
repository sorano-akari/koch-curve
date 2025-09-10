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

ctx.lineWidth = 1.5;
ctx.lineCap = 'round';

let ratioHistory = [];
let currentDepth = 0;
const MAX_DEPTH = 8;
let persistentMode = true;

// 拡大縮小のための変数
let scale = 1.0;

// ピンチイン/アウトのための変数
let initialDistance = null;

// HSVをRGBに変換するヘルパー関数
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

// 虹色パレットのHue値を定義
const RAINBOW_HUES = [270, 240, 210, 190, 160, 110, 60, 30, 0];

// オレンジグラデーションをより暗めからより明るめに調整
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

// ランダムカラーパレットを生成する関数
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
    return colors[depth];
}

function toggleDrawingMode() {
    persistentMode = !persistentMode;
    toggleModeBtn.textContent = persistentMode ? '残像なしモード' : '残像ありモード';
    redraw();
}

// 修正: ratios配列を引数として受け取る
function drawKochLine(p1, p2, depth, maxDepth, ratios) {
    if (depth === maxDepth) {
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        return;
    }

    // 修正: 引数から正しい比率を取得
    const ratio = ratios[depth];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;

    const pA = { x: p1.x + dx * ratio.ratioA, y: p1.y + dy * ratio.ratioA };
    const pB = { x: p2.x - dx * ratio.ratioB, y: p2.y - dy * ratio.ratioB };

    const angle = Math.PI / 3;
    const pC = {
        x: pA.x + (pB.x - pA.x) * Math.cos(angle) - (pB.y - pA.y) * Math.sin(angle),
        y: pA.y + (pB.x - pA.x) * Math.sin(angle) + (pB.y - pA.y) * Math.cos(angle)
    };

    // 修正: 次の再帰呼び出しにratiosを渡す
    drawKochLine(p1, pA, depth + 1, maxDepth, ratios);
    drawKochLine(pA, pC, depth + 1, maxDepth, ratios);
    drawKochLine(pC, pB, depth + 1, maxDepth, ratios);
    drawKochLine(pB, p2, depth + 1, maxDepth, ratios);
}

function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 拡大縮小の変換を適用（中央を維持）
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);

    const initialLines = getInitialLines();

    if (persistentMode) {
        for (let d = 0; d <= currentDepth; d++) {
            ctx.strokeStyle = getColorByDepth(d);
            initialLines.forEach(line => {
                // 修正: drawKochLineにratioHistoryを渡す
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
            // 修正: drawKochLineにratioHistoryを渡す
            drawKochLine(
                { x: line.x1, y: line.y1 },
                { x: line.x2, y: line.y2 },
                0, currentDepth, ratioHistory
            );
        });
    }

    ctx.restore(); // 変換をリセット

    increaseDepthBtn.disabled = (currentDepth >= MAX_DEPTH);
    decreaseDepthBtn.disabled = (currentDepth <= 0);
    depthDisplay.textContent = `現在の深さ: ${currentDepth} / ${MAX_DEPTH}`;
}

// パレットのDOM要素を再生成するヘルパー関数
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

// --- イベントリスナー ---

// 描画コントロール
ratioASlider.addEventListener('input', () => {
    ratioAValueSpan.textContent = ratioASlider.value;
});

ratioBSlider.addEventListener('input', () => {
    ratioBValueSpan.textContent = ratioBSlider.value;
});

increaseDepthBtn.addEventListener('click', () => {
    const ratioA = parseFloat(ratioASlider.value);
    const ratioB = parseFloat(ratioBSlider.value);

    if (currentDepth < MAX_DEPTH && ratioA + ratioB < 1.0) {
        ratioHistory.push({ ratioA, ratioB });
        currentDepth++;
        redraw();
    }
});

decreaseDepthBtn.addEventListener('click', () => {
    if (currentDepth > 0) {
        ratioHistory.pop();
        currentDepth--;
        redraw();
    }
});

toggleModeBtn.addEventListener('click', toggleDrawingMode);

// パレット選択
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

// マウスホイールでの拡大縮小機能
canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const scaleFactor = 1.1;
    const delta = Math.sign(event.deltaY);

    if (delta > 0) { // 縮小
        scale /= scaleFactor;
    } else { // 拡大
        scale *= scaleFactor;
    }

    scale = Math.min(scale, 1.0);
    redraw();
});

// タッチイベントでの拡大縮小機能 (ピンチイン/アウト)
canvas.addEventListener('touchstart', (event) => {
    if (event.touches.length === 2) {
        const touch1 = event.touches[0];
        const touch2 = event.touches[1];
        initialDistance = Math.sqrt(
            Math.pow(touch2.clientX - touch1.clientX, 2) +
            Math.pow(touch2.clientY - touch1.clientY, 2)
        );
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
    }
});

canvas.addEventListener('touchend', () => {
    initialDistance = null;
});

// 画像保存機能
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
redraw();