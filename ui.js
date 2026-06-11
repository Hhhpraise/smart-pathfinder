// ui.js

export class UI {
    constructor(orchestrator) {
        this.orch = orchestrator;

        // Cache DOM refs
        this.modeTabs = {
            grid: document.getElementById('mode-grid'),
            map: document.getElementById('mode-map')
        };
        this.gridContainer = document.getElementById('grid-container');
        this.mapContainer = document.getElementById('map-container');
        this.algorithmRadios = document.querySelectorAll('input[name="algorithm"]');
        this.compareRadios = document.querySelectorAll('input[name="algorithm-compare"]');
        this.speedSlider = document.getElementById('speed-slider');
        this.speedValue = document.getElementById('speed-value');
        this.gridSizeSlider = document.getElementById('grid-size-slider');
        this.gridSizeValue = document.getElementById('grid-size-value');
        this.mazeBtn = document.getElementById('btn-maze');
        this.clearWallsBtn = document.getElementById('btn-clear-walls');
        this.resetBtn = document.getElementById('btn-reset');
        this.playBtn = document.getElementById('btn-play');
        this.pauseBtn = document.getElementById('btn-pause');
        this.stepBtn = document.getElementById('btn-step');
        this.finishBtn = document.getElementById('btn-finish');
        this.progressBar = document.getElementById('progress-bar');
        this.statsNodes = document.getElementById('stat-nodes');
        this.statsFrontier = document.getElementById('stat-frontier');
        this.statsPath = document.getElementById('stat-path');
        this.statsTime = document.getElementById('stat-time');
        this.toolBtn = document.getElementById('btn-wall');
        this.toolBtnEraser = document.getElementById('btn-eraser');
        this.toolBtnStart = document.getElementById('btn-drag-start');
        this.toolBtnEnd = document.getElementById('btn-drag-end');
        this.helpBtn = document.getElementById('btn-help');
        this.helpPanel = document.getElementById('help-panel');
        this.helpOverlay = document.getElementById('help-overlay');
        this.comparisonToggle = document.getElementById('comparison-toggle');
        this.comparisonOptions = document.getElementById('comparison-options');
        this.comparisonStats = document.getElementById('comparison-stats');
        this.gridControls = document.getElementById('grid-controls');
        this.mapControls = document.getElementById('map-controls');
        this.mapSearchInput = document.getElementById('map-search');
        this.mapSearchBtn = document.getElementById('map-search-btn');
        this.mapStatusEl = document.getElementById('map-status');

        this.mode = 'grid';
        this._bindEvents();
        this._updateSpeedLabel();
        this._updateGridSizeLabel();
    }

    _bindEvents() {
        this.modeTabs.grid.addEventListener('click', () => this.orch.switchMode('grid'));
        this.modeTabs.map.addEventListener('click', () => this.orch.switchMode('map'));

        // View toggle
        document.getElementById('btn-view-organic').addEventListener('click', () => this.orch.setViewMode('organic'));
        document.getElementById('btn-view-grid').addEventListener('click', () => this.orch.setViewMode('classic'));

        for (const radio of this.algorithmRadios) {
            radio.addEventListener('change', () => this.orch.setAlgorithm(radio.value));
        }
        for (const radio of this.compareRadios) {
            radio.addEventListener('change', () => {
                // If comparing and both already have results, show stats update
            });
        }

        this.speedSlider.addEventListener('input', () => {
            this.orch.setSpeed(parseInt(this.speedSlider.value));
            this._updateSpeedLabel();
        });

        this.gridSizeSlider.addEventListener('input', () => this._updateGridSizeLabel());
        this.gridSizeSlider.addEventListener('change', () =>
            this.orch.setGridSize(parseInt(this.gridSizeSlider.value))
        );

        this.mazeBtn.addEventListener('click', () => this.orch.generateMaze());
        this.clearWallsBtn.addEventListener('click', () => this.orch.clearWalls());
        this.resetBtn.addEventListener('click', () => this.orch.reset());
        this.playBtn.addEventListener('click', () => this.orch.play());
        this.pauseBtn.addEventListener('click', () => this.orch.pause());
        this.stepBtn.addEventListener('click', () => this.orch.stepForward());
        this.finishBtn.addEventListener('click', () => this.orch.finish());

        this.toolBtn.addEventListener('click', () => this.orch.setInteractionMode('wall'));
        this.toolBtnEraser.addEventListener('click', () => this.orch.setInteractionMode('eraser'));
        this.toolBtnStart.addEventListener('click', () => this.orch.setInteractionMode('drag-start'));
        this.toolBtnEnd.addEventListener('click', () => this.orch.setInteractionMode('drag-end'));

        this.helpBtn.addEventListener('click', () => {
            this.helpPanel.classList.toggle('hidden');
            this.helpOverlay.classList.toggle('hidden');
        });
        this.helpOverlay.addEventListener('click', () => {
            this.helpPanel.classList.add('hidden');
            this.helpOverlay.classList.add('hidden');
        });

        this.comparisonToggle.addEventListener('change', () =>
            this.orch.toggleComparison(this.comparisonToggle.checked)
        );

        this.mapSearchBtn.addEventListener('click', () => {
            const q = this.mapSearchInput.value.trim();
            if (q) this.orch.searchLocation(q);
        });
        this.mapSearchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const q = this.mapSearchInput.value.trim();
                if (q) this.orch.searchLocation(q);
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
            switch (e.key) {
                case ' ': e.preventDefault(); this.orch.isAnimating ? this.orch.pause() : this.orch.play(); break;
                case 'r': this.orch.reset(); break;
                case '1': this.orch.setAlgorithm('dijkstra'); document.querySelector('input[name="algorithm"][value="dijkstra"]').checked = true; break;
                case '2': this.orch.setAlgorithm('astar'); document.querySelector('input[name="algorithm"][value="astar"]').checked = true; break;
                case '3': this.orch.setAlgorithm('greedy'); document.querySelector('input[name="algorithm"][value="greedy"]').checked = true; break;
                case '4': this.orch.setAlgorithm('bfs'); document.querySelector('input[name="algorithm"][value="bfs"]').checked = true; break;
                case 'c': this.comparisonToggle.checked = !this.comparisonToggle.checked; this.orch.toggleComparison(this.comparisonToggle.checked); break;
                case 'w': this.orch.setInteractionMode('wall'); break;
                case 'e': this.orch.setInteractionMode('eraser'); break;
                case 's': this.orch.setInteractionMode('drag-start'); break;
                case 'd': this.orch.setInteractionMode('drag-end'); break;
                case 'Escape': this.helpPanel.classList.add('hidden'); this.helpOverlay.classList.add('hidden'); break;
                case 'ArrowRight': e.preventDefault(); this.orch.stepForward(); break;
                case 'ArrowLeft': e.preventDefault(); this.orch.stepBack(); break;
            }
        });
    }

    _updateSpeedLabel() {
        const ms = parseInt(this.speedSlider.value);
        this.speedValue.textContent = ms <= 10 ? 'Instant' : ms <= 50 ? 'Fast' : ms <= 150 ? 'Medium' : 'Slow';
    }

    _updateGridSizeLabel() {
        this.gridSizeValue.textContent = `${this.gridSizeSlider.value}×${this.gridSizeSlider.value}`;
    }

    setMode(mode) {
        this.mode = mode;
        this.modeTabs.grid.classList.toggle('active', mode === 'grid');
        this.modeTabs.map.classList.toggle('active', mode === 'map');
        this.gridContainer.classList.toggle('hidden', mode !== 'grid');
        this.mapContainer.classList.toggle('hidden', mode !== 'map');
        this.gridControls.classList.toggle('hidden', mode !== 'grid');
        this.mapControls.classList.toggle('hidden', mode !== 'map');
    }

    updateStats(frame) {
        if (!frame) return;
        this.statsNodes.textContent = frame.stats.nodesVisited;
        this.statsFrontier.textContent = frame.stats.frontierSize;
        this.statsPath.textContent = frame.stats.pathLength;
    }

    updateComparisonStats(algoA, algoB, resultA, resultB) {
        if (!this.comparisonStats) return;
        const aVisited = resultA?.stats?.nodesVisited ?? '...';
        const bVisited = resultB?.stats?.nodesVisited ?? '...';
        const aPath = resultA?.stats?.pathLength ?? '...';
        const bPath = resultB?.stats?.pathLength ?? '...';
        this.comparisonStats.classList.remove('hidden');
        this.comparisonStats.innerHTML = `
            <div class="comp-stat-row"><span>A (${algoA.toUpperCase()})</span><span>${aVisited} visited / ${aPath} path</span></div>
            <div class="comp-stat-row"><span>B (${algoB.toUpperCase()})</span><span>${bVisited} visited / ${bPath} path</span></div>
        `;
    }

    updateProgress(percent) { this.progressBar.style.width = `${percent}%`; }

    setPlayState(isPlaying) {
        this.playBtn.disabled = isPlaying;
        this.pauseBtn.disabled = !isPlaying;
    }

    setAnimationComplete(isComplete) {
        // Always allow re-play in map/comparison modes
        if (this.mode === 'map' || this.comparisonToggle.checked) {
            this.playBtn.disabled = false;
        } else {
            this.playBtn.disabled = isComplete;
        }
        this.pauseBtn.disabled = true;
        this.stepBtn.disabled = isComplete;
    }

    showMapStatus(message, isError = false) {
        this.mapStatusEl.textContent = message;
        this.mapStatusEl.className = isError ? 'map-status error' : 'map-status';
    }

    getAlgorithm() {
        for (const r of this.algorithmRadios) if (r.checked) return r.value;
        return 'dijkstra';
    }

    getSpeed() { return parseInt(this.speedSlider.value); }
    getGridSize() { return parseInt(this.gridSizeSlider.value); }
    isComparisonMode() { return this.comparisonToggle.checked; }
}
