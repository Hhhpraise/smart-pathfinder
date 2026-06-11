// script.js
import { GridGraph } from './grid.js';
import { dijkstra, aStar, greedyBFS, bfs } from './algorithms.js';
import { GridRenderer } from './renderer-grid.js';
import { Animator } from './animator.js';
import { UI } from './ui.js';

class Orchestrator {
    constructor() {
        this.ui = new UI(this);
        this.animator = new Animator();
        this.gridGraph = null;
        this.gridRenderer = null;
        this.organicRenderer = null;
        this.mapGraph = null;
        this.mapRenderer = null;

        this.currentMode = 'grid';
        this.currentAlgorithm = 'dijkstra';
        this.comparisonMode = false;
        this.isAnimating = false;
        this.startTime = 0;
        this.viewMode = 'organic'; // 'organic' | 'classic'

        this._comparisonRendererA = null;
        this._comparisonRendererB = null;
        this._comparisonResults = { a: null, b: null };

        this._initGridMode();
    }

    // === Mode Switching ===

    switchMode(mode) {
        if (mode === this.currentMode) return;
        this.stopAnimation();
        this.currentMode = mode;
        this.ui.setMode(mode);

        if (mode === 'grid') {
            if (!this.gridGraph) this._initGridMode();
            document.getElementById('grid-controls').classList.remove('hidden');
            document.getElementById('map-controls').classList.add('hidden');
        } else {
            document.getElementById('grid-controls').classList.add('hidden');
            document.getElementById('map-controls').classList.remove('hidden');
            this._initMapMode();
        }
    }

    // === Grid Mode ===

    _initGridMode() {
        const size = this.ui.getGridSize();
        this.gridGraph = new GridGraph(size, size);
        const container = document.getElementById('grid-container');
        const canvas = document.getElementById('organic-canvas');

        container.classList.add('hidden');
        document.getElementById('map-container').classList.add('hidden');

        if (this.gridRenderer) this.gridRenderer.destroy();
        this.gridRenderer = new GridRenderer(container, this.gridGraph);

        if (this.organicRenderer) this.organicRenderer.destroy();
        this.organicRenderer = null;

        this._initOrganicRenderer();

        if (this.viewMode === 'classic') {
            container.classList.remove('hidden');
            canvas.classList.add('hidden');
        } else {
            canvas.classList.remove('hidden');
            container.classList.add('hidden');
        }
    }

    setGridSize(size) {
        this.stopAnimation();
        this.gridGraph = new GridGraph(size, size);
        this.gridRenderer.rebuild(this.gridGraph);
        this._initOrganicRenderer();
        if (this.comparisonMode) this.ui.updateComparisonGrid();
    }

    _initOrganicRenderer() {
        import('./renderer-organic.js').then(({ OrganicRenderer }) => {
            const canvas = document.getElementById('organic-canvas');
            if (this.organicRenderer) this.organicRenderer.destroy();
            this.organicRenderer = new OrganicRenderer(canvas, this.gridGraph);
        });
    }

    _activeRenderer() {
        if (this.currentMode === 'map') return this.mapRenderer;
        if (this.viewMode === 'classic') return this.gridRenderer;
        return this.organicRenderer;
    }

    setViewMode(mode) {
        this.stopAnimation();
        this.viewMode = mode;
        const canvas = document.getElementById('organic-canvas');
        const container = document.getElementById('grid-container');

        if (mode === 'classic') {
            container.classList.remove('hidden');
            canvas.classList.add('hidden');
        } else {
            canvas.classList.remove('hidden');
            container.classList.add('hidden');
        }

        document.getElementById('btn-view-organic').classList.toggle('active', mode === 'organic');
        document.getElementById('btn-view-grid').classList.toggle('active', mode === 'classic');
    }

    generateMaze() {
        this.stopAnimation();
        this.gridGraph.generateMaze();
        this.gridRenderer.rebuild(this.gridGraph);
        if (this.organicRenderer) {
            this.organicRenderer._buildNodeCache();
        }
    }

    clearWalls() {
        this.stopAnimation();
        this.gridGraph.clearWalls();
        this.gridRenderer.rebuild(this.gridGraph);
        if (this.organicRenderer) {
            this.organicRenderer._buildNodeCache();
        }
    }

    setInteractionMode(mode) {
        if (this.gridRenderer) this.gridRenderer.setInteractionMode(mode);
        document.getElementById('btn-wall').classList.toggle('active', mode === 'wall');
        document.getElementById('btn-eraser').classList.toggle('active', mode === 'eraser');
        document.getElementById('btn-drag-start').classList.toggle('active', mode === 'drag-start');
        document.getElementById('btn-drag-end').classList.toggle('active', mode === 'drag-end');
    }

    // === Algorithm ===

    setAlgorithm(algo) {
        this.currentAlgorithm = algo;
        // Trigger re-run if map mode and graph is ready
        if (this.currentMode === 'map' && this.mapGraph) {
            this._playMap();
        }
    }

    _getAlgorithmFn() {
        switch (this.currentAlgorithm) {
            case 'dijkstra': return dijkstra;
            case 'astar': return aStar;
            case 'greedy': return greedyBFS;
            case 'bfs': return bfs;
            default: return dijkstra;
        }
    }

    _getAlgorithmFnByName(name) {
        switch (name) {
            case 'dijkstra': return dijkstra;
            case 'astar': return aStar;
            case 'greedy': return greedyBFS;
            case 'bfs': return bfs;
            default: return dijkstra;
        }
    }

    // === Animation ===

    play() {
        if (this.currentMode === 'grid') {
            this.comparisonMode ? this._playGridComparison() : this._playGrid();
        } else {
            this._playMap();
        }
    }

    _playGrid() {
        const graph = this.gridGraph;
        const renderer = this._activeRenderer();
        if (!renderer) return;

        const generator = this._getAlgorithmFn()(graph, graph.startNode, graph.endNode);

        renderer.resetVisualization();
        this.isAnimating = true;
        this.startTime = performance.now();
        this.ui.setPlayState(true);

        this.animator.start(generator, renderer,
            (frame) => {
                this.ui.updateStats(frame);
                this.ui.updateProgress(Math.min(100, (frame.stats.nodesVisited / graph.nodeCount()) * 100));
            },
            (result) => {
                this.isAnimating = false;
                this.ui.setAnimationComplete(true);
                this.ui.updateStats(result);
                document.getElementById('stat-time').textContent =
                    `${((performance.now() - this.startTime) / 1000).toFixed(1)}s`;
            }
        );
    }

    _playGridComparison() {
        const gridA = this.gridGraph;
        const gridB = this.gridGraph.clone();
        const algoA = this.currentAlgorithm;
        const algoB = document.querySelector('input[name="algorithm-compare"]:checked')?.value || 'astar';

        // Build dual container
        const container = document.getElementById('grid-container');
        container.innerHTML = '';
        container.style.display = 'grid';
        container.style.gridTemplateColumns = '1fr 1fr';
        container.style.gap = '12px';
        container.style.aspectRatio = 'auto';

        const buildHalf = (side, graph, name) => {
            const wrap = document.createElement('div');
            wrap.className = 'comparison-pane';
            const lbl = document.createElement('div');
            lbl.className = 'comparison-label';
            lbl.innerHTML = `<span>${side}</span> <strong>${name.toUpperCase()}</strong>`;
            wrap.appendChild(lbl);
            const grid = document.createElement('div');
            grid.className = 'comparison-grid';
            wrap.appendChild(grid);

            const badge = document.createElement('div');
            badge.className = 'comparison-badge';
            badge.id = `comparison-badge-${side.toLowerCase()}`;
            wrap.appendChild(badge);

            container.appendChild(wrap);
            return { wrapper: wrap, gridEl: grid, graph, label: name, badge };
        };

        const halfA = buildHalf('A', gridA, this.currentAlgorithm);
        const halfB = buildHalf('B', gridB, algoB);

        const rendererA = new GridRenderer(halfA.gridEl, halfA.graph);
        const rendererB = new GridRenderer(halfB.gridEl, halfB.graph);

        const genA = this._getAlgorithmFnByName(algoA)(halfA.graph, halfA.graph.startNode, halfA.graph.endNode);
        const genB = this._getAlgorithmFnByName(algoB)(halfB.graph, halfB.graph.startNode, halfB.graph.endNode);

        let doneA = false, doneB = false, resultA = null, resultB = null;

        this.isAnimating = true;
        this.startTime = performance.now();
        this.ui.setPlayState(true);

        const tick = () => {
            if (!this.isAnimating) return;
            const speed = this.ui.getSpeed();

            if (!doneA) {
                const r = genA.next();
                if (r.done) { doneA = true; resultA = r.value; }
                else rendererA.renderFrame(r.value);
            }
            if (!doneB) {
                const r = genB.next();
                if (r.done) { doneB = true; resultB = r.value; }
                else rendererB.renderFrame(r.value);
            }

            // Update comparison stats
            this.ui.updateComparisonStats(algoA, algoB, doneA ? resultA : null, doneB ? resultB : null);

            if (doneA && doneB) {
                this.isAnimating = false;
                this.ui.setAnimationComplete(true);
                const elapsed = ((performance.now() - this.startTime) / 1000).toFixed(1);
                document.getElementById('stat-time').textContent = `${elapsed}s`;

                // Show winner badge
                const aOk = resultA?.type === 'complete';
                const bOk = resultB?.type === 'complete';
                if (aOk && bOk) {
                    const faster = resultA.stats.nodesVisited <= resultB.stats.nodesVisited ? 'A' : 'B';
                    const winner = faster === 'A' ? halfA : halfB;
                    const loser = faster === 'A' ? halfB : halfA;
                    winner.badge.textContent = 'Winner';
                    winner.badge.classList.add('winner');
                    loser.badge.textContent = `+${Math.abs(resultA.stats.nodesVisited - resultB.stats.nodesVisited)} nodes`;
                    loser.badge.classList.add('runner-up');
                } else if (aOk) {
                    halfA.badge.textContent = 'Only path found';
                    halfA.badge.classList.add('winner');
                } else if (bOk) {
                    halfB.badge.textContent = 'Only path found';
                    halfB.badge.classList.add('winner');
                } else {
                    halfA.badge.textContent = 'No path';
                    halfA.badge.classList.add('runner-up');
                    halfB.badge.textContent = 'No path';
                    halfB.badge.classList.add('runner-up');
                }
                return;
            }

            this._comparisonTimer = setTimeout(tick, speed);
        };

        tick();
    }

    _playMap() {
        if (!this.mapGraph || !this.mapGraph.startNode || !this.mapGraph.endNode) {
            this.ui.showMapStatus('Place both start and end points on the map first.', true);
            return;
        }

        this.stopAnimation();
        this.mapRenderer.resetVisualization();

        const generator = this._getAlgorithmFn()(this.mapGraph, this.mapGraph.startNode, this.mapGraph.endNode);

        this.isAnimating = true;
        this.startTime = performance.now();
        this.ui.setPlayState(true);

        this.animator.start(generator, this.mapRenderer,
            (frame) => { this.ui.updateStats(frame); },
            (result) => {
                this.isAnimating = false;
                this.ui.setAnimationComplete(false);
                this.ui.updateStats(result);
                document.getElementById('stat-time').textContent =
                    `${((performance.now() - this.startTime) / 1000).toFixed(1)}s`;
                if (result.type === 'nopath') {
                    this.ui.showMapStatus('No path found — start and end are disconnected', true);
                } else {
                    this.ui.showMapStatus(
                        `Path found! ${result.stats.pathLength} nodes, ${result.stats.nodesVisited} visited. Drag markers or change algorithm to re-run.`
                    );
                }
            }
        );
    }

    pause() {
        this.animator.pause();
        this.isAnimating = false;
        this.ui.setPlayState(false);
    }

    stepForward() {
        if (this.currentMode === 'grid') {
            const graph = this.gridGraph;
            const generator = this._getAlgorithmFn()(graph, graph.startNode, graph.endNode);
            if (!this.animator.generator) {
                this.animator.start(generator, this.gridRenderer, (f) => this.ui.updateStats(f), () => {});
                this.animator.pause();
            }
            this.animator.stepForward();
        }
    }

    stepBack() { this.animator.stepBack(); }

    finish() {
        this.animator.finish();
        this.isAnimating = false;
        this.ui.setAnimationComplete(true);
    }

    stopAnimation() {
        this.animator.stop();
        clearTimeout(this._comparisonTimer);
        this.isAnimating = false;
        this.ui.setPlayState(false);
        if (this.gridRenderer) this.gridRenderer.resetVisualization();
        if (this.organicRenderer) this.organicRenderer.resetVisualization();
    }

    reset() {
        this.stopAnimation();
        this.ui.setAnimationComplete(false);
        if (this.gridRenderer && !this.comparisonMode) this.gridRenderer.resetVisualization();
        if (this.organicRenderer && !this.comparisonMode) this.organicRenderer.resetVisualization();
        document.getElementById('progress-bar').style.width = '0%';
        document.getElementById('stat-nodes').textContent = '0';
        document.getElementById('stat-frontier').textContent = '0';
        document.getElementById('stat-path').textContent = '0';
        document.getElementById('stat-time').textContent = '—';

        if (this.comparisonMode) {
            this._comparisonRendererA = null;
            this._comparisonRendererB = null;
            this._comparisonResults = { a: null, b: null };
            this.gridRenderer.rebuild(this.gridGraph);
        }

        if (this.currentMode === 'map' && this.mapRenderer) {
            this.mapRenderer.clearMarkers();
            this.mapRenderer.resetVisualization();
            this.mapGraph = null;
            this.ui.showMapStatus('Click two points on the map to set start and end.');
        }
    }

    toggleComparison(enabled) {
        this.stopAnimation();
        this.comparisonMode = enabled;
        document.getElementById('comparison-options').classList.toggle('hidden', !enabled);
        if (!enabled) {
            this.gridRenderer.rebuild(this.gridGraph);
            document.getElementById('organic-canvas').classList.remove('hidden');
            document.getElementById('grid-container').classList.add('hidden');
        } else {
            // Force classic view for comparison
            this.setViewMode('classic');
        }
    }

    setSpeed(ms) { this.animator.setSpeed(ms); }

    // === Map Mode ===

    _initMapMode() {
        const mapContainer = document.getElementById('map-container');
        mapContainer.classList.remove('hidden');
        document.getElementById('grid-container').classList.add('hidden');
        document.getElementById('organic-canvas').classList.add('hidden');

        Promise.all([
            import('./renderer-map.js'),
            import('./roadgraph.js')
        ]).then(([{ MapRenderer }]) => {
            this.mapRenderer = new MapRenderer(mapContainer, (startCoords, endCoords) => {
                this._loadRoadGraph(startCoords, endCoords);
            });
        });
    }

    async _loadRoadGraph(startCoords, endCoords) {
        this.ui.showMapStatus('Loading road data...');
        this.stopAnimation();
        this.mapRenderer.resetVisualization();

        try {
            const { RoadGraph } = await import('./roadgraph.js');
            const bounds = this.mapRenderer.getBounds();
            this.mapGraph = await RoadGraph.fromBounds(
                bounds.getSouth(), bounds.getWest(),
                bounds.getNorth(), bounds.getEast(),
                startCoords, endCoords
            );
            this.mapRenderer.setGraph(this.mapGraph);
            this.mapRenderer.resetVisualization();
            this.mapRenderer.drawRoadNetwork(this.mapGraph);
            this.ui.showMapStatus(
                `Road graph ready: ${this.mapGraph.nodeCount()} intersections. Press Play or change algorithm.`
            );
            // Auto-play when graph is loaded
            this._playMap();
        } catch (err) {
            console.error('Road graph error:', err);
            this.ui.showMapStatus(`Error: ${err.message}. Try a smaller area or switch to Grid mode.`, true);
        }
    }

    async searchLocation(query) {
        this.ui.showMapStatus(`Searching for "${query}"...`);
        try {
            const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
            const resp = await fetch(url);
            const data = await resp.json();
            if (!data.length) {
                this.ui.showMapStatus('Location not found.', true);
                return;
            }
            const [lat, lng] = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
            if (this.mapRenderer) this.mapRenderer.centerOn(lat, lng, 13);
            this.ui.showMapStatus(`Found: ${data[0].display_name}. Click two points to set start and end.`);
        } catch {
            this.ui.showMapStatus('Search failed. Check your connection.', true);
        }
    }
}

window.addEventListener('DOMContentLoaded', () => { window._o = new Orchestrator(); });
