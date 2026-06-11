// renderer-grid.js

export class GridRenderer {
    constructor(container, gridGraph) {
        this.container = container;
        this.graph = gridGraph;
        this.cells = new Map();
        this.interactionMode = 'wall';
        this.isDrawing = false;
        this._frameCount = 0;
        this._visitedOrder = new Map(); // nodeId → order visited
        this._maxVisited = 0;
        this._buildDOM();
        this._bindEvents();
    }

    _buildDOM() {
        this.container.innerHTML = '';
        this.cells.clear();
        this._visitedOrder.clear();
        this._maxVisited = 0;
        this._frameCount = 0;
        this.container.style.display = 'grid';
        this.container.style.gridTemplateColumns = `repeat(${this.graph.cols}, 1fr)`;
        this.container.style.gridTemplateRows = `repeat(${this.graph.rows}, 1fr)`;
        this.container.style.gap = '1px';
        this.container.style.width = '100%';
        this.container.style.height = '100%';
        this.container.style.aspectRatio = `${this.graph.cols} / ${this.graph.rows}`;

        for (let r = 0; r < this.graph.rows; r++) {
            for (let c = 0; c < this.graph.cols; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                this.container.appendChild(cell);
                this.cells.set(`${r},${c}`, cell);
            }
        }

        this._updateAllCells();
    }

    _updateAllCells() {
        for (const [id, cell] of this.cells) {
            const node = this.graph.getNodeData(id);
            if (!node) continue;
            cell.className = this._cellClass(node);
        }
    }

    _cellClass(node) {
        switch (node.type) {
            case 'wall':   return 'cell cell--wall';
            case 'start':  return 'cell cell--start';
            case 'end':    return 'cell cell--end';
            case 'weighted': return `cell cell--weight-${node.weight}`;
            default:       return 'cell';
        }
    }

    renderFrame(frame) {
        this._frameCount++;

        // Track visit order for heat-map coloring
        for (const id of frame.visited) {
            if (!this._visitedOrder.has(id)) {
                this._visitedOrder.set(id, this._visitedOrder.size + 1);
            }
        }
        this._maxVisited = this._visitedOrder.size;

        // Update frontier nodes
        for (const id of frame.frontier) {
            const cell = this.cells.get(id);
            if (cell && !cell.classList.contains('cell--start') && !cell.classList.contains('cell--end')) {
                if (!cell.classList.contains('cell--frontier')) {
                    cell.className = 'cell cell--frontier';
                }
            }
        }

        // Update visited nodes with heat-map coloring
        for (const id of frame.visited) {
            const cell = this.cells.get(id);
            if (cell && !cell.classList.contains('cell--start') && !cell.classList.contains('cell--end')) {
                if (!cell.classList.contains('cell--visited')) {
                    const order = this._visitedOrder.get(id) || 0;
                    const heat = this._maxVisited > 0 ? order / this._maxVisited : 0;
                    cell.className = `cell cell--visited`;
                    cell.style.setProperty('--visit-heat', heat.toFixed(3));
                }
            }
        }

        // Highlight current node with ripple
        if (frame.current) {
            const cell = this.cells.get(frame.current);
            if (cell && !cell.classList.contains('cell--start') && !cell.classList.contains('cell--end')) {
                cell.classList.add('cell--current');
            }
        }

        // Draw path with staggered animation
        if (frame.path.length > 0) {
            for (let i = 0; i < frame.path.length; i++) {
                const id = frame.path[i];
                const cell = this.cells.get(id);
                if (cell && !cell.classList.contains('cell--start') && !cell.classList.contains('cell--end')) {
                    cell.className = `cell cell--path`;
                    cell.style.setProperty('--path-index', i);
                }
            }
        }

        // Emit particles from current node (just set a data attr, CSS handles animation)
        if (frame.current && frame.type === 'step') {
            const cell = this.cells.get(frame.current);
            if (cell) {
                cell.dataset.pulse = this._frameCount;
            }
        }
    }

    resetVisualization() {
        this._visitedOrder.clear();
        this._maxVisited = 0;
        this._frameCount = 0;
        for (const [id, cell] of this.cells) {
            const node = this.graph.getNodeData(id);
            if (!node) continue;
            if (node.type === 'start' || node.type === 'end') continue;
            cell.className = this._cellClass(node);
            cell.style.removeProperty('--visit-heat');
            cell.style.removeProperty('--path-index');
            cell.dataset.pulse = '';
        }
    }

    setInteractionMode(mode) {
        this.interactionMode = mode;
    }

    _bindEvents() {
        this.container.addEventListener('mousedown', (e) => {
            const cell = e.target.closest('.cell');
            if (!cell) return;
            const row = parseInt(cell.dataset.row);
            const col = parseInt(cell.dataset.col);
            this.isDrawing = true;
            this._handleCellAction(row, col);
            e.preventDefault();
        });

        this.container.addEventListener('mousemove', (e) => {
            if (!this.isDrawing) return;
            const cell = e.target.closest('.cell');
            if (!cell) return;
            const row = parseInt(cell.dataset.row);
            const col = parseInt(cell.dataset.col);
            this._handleCellAction(row, col);
        });

        this.container.addEventListener('mouseup', () => {
            this.isDrawing = false;
        });

        this.container.addEventListener('mouseleave', () => {
            this.isDrawing = false;
        });

        this.container.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const cell = e.target.closest('.cell');
            if (!cell) return;
            const row = parseInt(cell.dataset.row);
            const col = parseInt(cell.dataset.col);
            const node = this.graph.getNodeAt(row, col);
            if (!node || node.type === 'start' || node.type === 'end') return;
            const newWeight = node.weight >= 5 ? 1 : node.weight + 1;
            this.graph.setWeight(row, col, newWeight);
            this._updateCell(row, col);
        });
    }

    _handleCellAction(row, col) {
        const node = this.graph.getNodeAt(row, col);
        if (!node) return;

        switch (this.interactionMode) {
            case 'wall':
                if (node.type !== 'start' && node.type !== 'end') {
                    this.graph.setWall(row, col);
                    this._updateCell(row, col);
                }
                break;
            case 'eraser':
                if (node.type === 'wall' || node.type === 'weighted') {
                    this.graph.removeWall(row, col);
                    this._updateCell(row, col);
                }
                break;
            case 'drag-start':
                if (node.type !== 'end' && node.type !== 'wall') {
                    this.graph.setStart(row, col);
                    this._updateAllCells();
                }
                break;
            case 'drag-end':
                if (node.type !== 'start' && node.type !== 'wall') {
                    this.graph.setEnd(row, col);
                    this._updateAllCells();
                }
                break;
        }
    }

    _updateCell(row, col) {
        const id = `${row},${col}`;
        const cell = this.cells.get(id);
        const node = this.graph.getNodeAt(row, col);
        if (cell && node) {
            cell.className = this._cellClass(node);
        }
    }

    rebuild(gridGraph) {
        this.graph = gridGraph;
        this._buildDOM();
    }

    destroy() {
        this.container.innerHTML = '';
        this.cells.clear();
    }
}
