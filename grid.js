// grid.js
import { Graph } from './graph.js';

export class GridGraph extends Graph {
    constructor(rows, cols) {
        super();
        this.rows = rows;
        this.cols = cols;
        this.startNode = null;
        this.endNode = null;
        this._buildGrid();
    }

    _buildGrid() {
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const id = `${r},${c}`;
                this.addNode(id, {
                    row: r,
                    col: c,
                    type: 'empty',
                    weight: 1
                });
            }
        }

        // Add orthogonal edges
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const id = `${r},${c}`;
                const neighbors = this._getNeighborCoords(r, c);
                for (const [nr, nc] of neighbors) {
                    const nid = `${nr},${nc}`;
                    if (!this.edges.get(id).has(nid)) {
                        this.addEdge(id, nid, 1);
                    }
                }
            }
        }

        // Default start/end
        const midR = Math.floor(this.rows / 2);
        this.setStart(Math.floor(midR / 2), Math.floor(this.cols / 2));
        this.setEnd(Math.floor(midR * 1.5), Math.floor(this.cols / 2));
    }

    _getNeighborCoords(r, c) {
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        return dirs
            .map(([dr, dc]) => [r + dr, c + dc])
            .filter(([nr, nc]) =>
                nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols
            );
    }

    setStart(row, col) {
        if (this.startNode) {
            this.nodes.get(this.startNode).type = 'empty';
        }
        const id = `${row},${col}`;
        this.startNode = id;
        this.nodes.get(id).type = 'start';
    }

    setEnd(row, col) {
        if (this.endNode) {
            this.nodes.get(this.endNode).type = 'end';
        }
        const id = `${row},${col}`;
        this.endNode = id;
        this.nodes.get(id).type = 'end';
    }

    setWall(row, col) {
        const id = `${row},${col}`;
        if (id === this.startNode || id === this.endNode) return;
        this.nodes.get(id).type = 'wall';
        this.nodes.get(id).weight = Infinity;
        // Remove edges to/from walled node
        for (const [neighbor] of this.edges.get(id)) {
            this.edges.get(neighbor).delete(id);
        }
        this.edges.get(id).clear();
    }

    removeWall(row, col) {
        const id = `${row},${col}`;
        if (this.nodes.get(id).type !== 'wall') return;
        this.nodes.get(id).type = 'empty';
        this.nodes.get(id).weight = 1;
        // Restore edges
        for (const [nr, nc] of this._getNeighborCoords(row, col)) {
            const nid = `${nr},${nc}`;
            if (this.nodes.get(nid).type !== 'wall') {
                this.edges.get(id).set(nid, 1);
                this.edges.get(nid).set(id, 1);
            }
        }
    }

    setWeight(row, col, weight) {
        const id = `${row},${col}`;
        if (id === this.startNode || id === this.endNode) return;
        if (this.nodes.get(id).type === 'wall') return;
        this.nodes.get(id).type = 'weighted';
        this.nodes.get(id).weight = weight;
        // Update edge weights
        for (const [nid] of this.edges.get(id)) {
            this.edges.get(id).set(nid, weight);
            this.edges.get(nid).set(id, weight);
        }
    }

    clearWalls() {
        for (const [id, data] of this.nodes) {
            if (data.type === 'wall') {
                this.removeWall(data.row, data.col);
            }
        }
    }

    heuristic(a, b) {
        const nodeA = this.nodes.get(a);
        const nodeB = this.nodes.get(b);
        if (!nodeA || !nodeB) return 0;
        return Math.abs(nodeA.row - nodeB.row) + Math.abs(nodeA.col - nodeB.col);
    }

    getNodeAt(row, col) {
        return this.nodes.get(`${row},${col}`) || null;
    }

    // Recursive Division maze generator
    generateMaze() {
        this.clearWalls();

        // Build border walls
        for (let r = 0; r < this.rows; r++) {
            this.setWall(r, 0);
            this.setWall(r, this.cols - 1);
        }
        for (let c = 0; c < this.cols; c++) {
            this.setWall(0, c);
            this.setWall(this.rows - 1, c);
        }

        this._divide(1, 1, this.rows - 2, this.cols - 2);

        // Ensure start and end are clear
        if (this.startNode) {
            const [sr, sc] = this.startNode.split(',').map(Number);
            this.removeWall(sr, sc);
        }
        if (this.endNode) {
            const [er, ec] = this.endNode.split(',').map(Number);
            this.removeWall(er, ec);
        }
    }

    _divide(minR, minC, maxR, maxC) {
        const height = maxR - minR + 1;
        const width = maxC - minC + 1;

        if (height < 3 || width < 3) return;

        // Choose orientation: horizontal if height > width, vertical if width > height, random if equal
        const horizontal = height > width ? true : width > height ? false : Math.random() < 0.5;

        if (horizontal) {
            const wallRow = minR + 2 * Math.floor((Math.random() * (height - 2)) / 2) + 1;
            const gapCol = minC + 2 * Math.floor((Math.random() * width) / 2);

            for (let c = minC; c <= maxC; c++) {
                if (c !== gapCol) {
                    this.setWall(wallRow, c);
                }
            }

            this._divide(minR, minC, wallRow - 1, maxC);
            this._divide(wallRow + 1, minC, maxR, maxC);
        } else {
            const wallCol = minC + 2 * Math.floor((Math.random() * (width - 2)) / 2) + 1;
            const gapRow = minR + 2 * Math.floor((Math.random() * height) / 2);

            for (let r = minR; r <= maxR; r++) {
                if (r !== gapRow) {
                    this.setWall(r, wallCol);
                }
            }

            this._divide(minR, minC, maxR, wallCol - 1);
            this._divide(minR, wallCol + 1, maxR, maxC);
        }
    }

    // Clone for comparison mode — deep copies walls and weights, same dimensions
    clone() {
        const copy = new GridGraph(this.rows, this.cols);
        copy.startNode = this.startNode;
        copy.endNode = this.endNode;
        for (const [id, data] of this.nodes) {
            const node = copy.nodes.get(id);
            node.type = data.type;
            node.weight = data.weight;
        }
        // Rebuild edges based on wall state
        for (const [id, data] of this.nodes) {
            if (data.type === 'wall') {
                copy.edges.get(id).clear();
            }
        }
        for (const [id, neighbors] of this.edges) {
            if (copy.nodes.get(id).type === 'wall') continue;
            for (const [nid, weight] of neighbors) {
                if (copy.nodes.get(nid).type === 'wall') continue;
                copy.edges.get(id).set(nid, weight);
            }
        }
        return copy;
    }
}
