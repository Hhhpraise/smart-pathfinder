// renderer-organic.js
// Canvas-based slime-mold-inspired pathfinding visualization

export class OrganicRenderer {
    constructor(canvas, gridGraph) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.graph = gridGraph;
        this.rows = gridGraph.rows;
        this.cols = gridGraph.cols;

        this._cellSize = 0;
        this._offsetX = 0;
        this._offsetY = 0;

        // Pre-computed per-node wobble offsets for organic bezier curves
        this._wobble = new Map();
        this._nodePositions = new Map();

        // Particle system for frontier tendrils
        this._particles = [];

        this._buildNodeCache();
        this._resize();
    }

    // === Public API (matches GridRenderer interface) ===

    renderFrame(frame) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Clear with subtle gradient background
        const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
        grad.addColorStop(0, '#131320');
        grad.addColorStop(1, '#09090b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Layer 1: Walls
        this._drawWalls(ctx);

        // Layer 2: Vein network (visited nodes)
        this._drawVeins(ctx, frame);

        // Layer 3: Frontier tendrils + particles
        this._updateParticles(frame);
        this._drawFrontier(ctx, frame);

        // Layer 4: Current node pulse
        this._drawCurrent(ctx, frame);

        // Layer 5: Path artery
        this._drawPath(ctx, frame);

        // Layer 6: Start/End nodes
        this._drawEndpoints(ctx);
    }

    resetVisualization() {
        this._particles = [];
    }

    destroy() {
        this._particles = [];
        this._wobble.clear();
        this._nodePositions.clear();
    }

    resize() {
        this._resize();
    }

    // === Internal ===

    _resize() {
        const parent = this.canvas.parentElement;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        const dpr = window.devicePixelRatio || 1;

        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this._cellSize = Math.min(w, h) / Math.max(this.rows, this.cols);
        this._offsetX = (w - this._cellSize * this.cols) / 2;
        this._offsetY = (h - this._cellSize * this.rows) / 2;

        this._buildNodeCache();
    }

    _buildNodeCache() {
        this._nodePositions.clear();
        this._wobble.clear();

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const id = `${r},${c}`;
                const cx = this._offsetX + c * this._cellSize + this._cellSize / 2;
                const cy = this._offsetY + r * this._cellSize + this._cellSize / 2;
                this._nodePositions.set(id, { x: cx, y: cy });

                // Pre-compute random wobble offsets for bezier control points
                // Each node gets 4 random offsets (for 4 possible parent directions)
                this._wobble.set(id, [
                    (Math.random() - 0.5) * this._cellSize * 0.4,
                    (Math.random() - 0.5) * this._cellSize * 0.4,
                    (Math.random() - 0.5) * this._cellSize * 0.4,
                    (Math.random() - 0.5) * this._cellSize * 0.4,
                ]);
            }
        }
    }

    _pos(id) {
        return this._nodePositions.get(id) || { x: 0, y: 0 };
    }

    // === Layer 1: Walls ===

    _drawWalls(ctx) {
        const cs = this._cellSize;
        if (cs < 2) return;

        for (const [id, node] of this.graph.nodes) {
            if (node.type !== 'wall') continue;
            const p = this._pos(id);
            ctx.fillStyle = '#151528';
            ctx.fillRect(p.x - cs / 2 + 1, p.y - cs / 2 + 1, cs - 2, cs - 2);

            // Subtle texture on walls
            ctx.fillStyle = 'rgba(20, 20, 40, 0.3)';
            ctx.fillRect(p.x - cs / 4, p.y - cs / 4, cs / 4, cs / 4);
        }
    }

    // === Layer 2: Vein network ===

    _drawVeins(ctx, frame) {
        const cs = this._cellSize;
        ctx.lineCap = 'round';

        for (const id of frame.visited) {
            const parentId = frame.cameFrom?.get(id);
            if (!parentId || !frame.visited.has(parentId)) continue;

            const from = this._pos(parentId);
            const to = this._pos(id);
            const wob = this._wobble.get(id) || [0, 0, 0, 0];
            const midX = (from.x + to.x) / 2 + wob[0];
            const midY = (from.y + to.y) / 2 + wob[1];

            // Earlier-visited nodes: thinner, more transparent
            const age = 0.15 + Math.random() * 0.15;

            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.quadraticCurveTo(midX, midY, to.x, to.y);
            ctx.strokeStyle = `rgba(108, 92, 231, ${age})`;
            ctx.lineWidth = Math.max(0.5, cs * 0.12);
            ctx.stroke();
        }
    }

    // === Layer 3: Frontier ===

    _updateParticles(frame) {
        // Remove dead particles
        this._particles = this._particles.filter(p => p.life > 0);

        // Spawn new particles at frontier nodes
        for (const id of frame.frontier) {
            const node = this.graph.getNodeData(id);
            if (!node || node.type === 'start' || node.type === 'end') continue;

            const p = this._pos(id);

            // Find unvisited neighbors to drift toward
            const neighbors = this.graph._getNeighborCoords(node.row, node.col);
            const unvisited = neighbors.filter(([nr, nc]) => {
                const nid = `${nr},${nc}`;
                const n = this.graph.getNodeData(nid);
                return n && n.type !== 'wall' && !frame.visited.has(nid);
            });

            // 30% chance to spawn a particle each frame per frontier node
            if (Math.random() < 0.3 && this._particles.length < 800) {
                const target = unvisited.length > 0
                    ? unvisited[Math.floor(Math.random() * unvisited.length)]
                    : null;
                const angle = target
                    ? Math.atan2(
                        (target[0] - node.row) * this._cellSize,
                        (target[1] - node.col) * this._cellSize
                    )
                    : Math.random() * Math.PI * 2;

                this._particles.push({
                    x: p.x,
                    y: p.y,
                    vx: Math.cos(angle) * (0.3 + Math.random() * 0.8),
                    vy: Math.sin(angle) * (0.3 + Math.random() * 0.8),
                    life: 20 + Math.random() * 30,
                    maxLife: 50,
                });
            }
        }

        // Update particle positions
        for (const pt of this._particles) {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life--;
        }
    }

    _drawFrontier(ctx, frame) {
        const cs = this._cellSize;

        // Draw frontier nodes as glowing dots with subtle pulse
        const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 400);

        for (const id of frame.frontier) {
            const node = this.graph.getNodeData(id);
            if (!node || node.type === 'start' || node.type === 'end') continue;
            const p = this._pos(id);

            // Outer glow
            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cs * 0.9);
            glow.addColorStop(0, 'rgba(0, 206, 201, 0.6)');
            glow.addColorStop(0.5, 'rgba(0, 206, 201, 0.15)');
            glow.addColorStop(1, 'rgba(0, 206, 201, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, cs * 0.9, 0, Math.PI * 2);
            ctx.fill();

            // Core dot
            ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1.5, cs * 0.22), 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw tendril lines from frontier toward unvisited
        ctx.strokeStyle = 'rgba(0, 206, 201, 0.35)';
        ctx.lineWidth = Math.max(0.5, cs * 0.06);

        for (const id of frame.frontier) {
            const node = this.graph.getNodeData(id);
            if (!node || node.type === 'start' || node.type === 'end') continue;
            const from = this._pos(id);

            const neighbors = this.graph._getNeighborCoords(node.row, node.col);
            for (const [nr, nc] of neighbors) {
                const nid = `${nr},${nc}`;
                const nn = this.graph.getNodeData(nid);
                if (!nn || nn.type === 'wall' || frame.visited.has(nid) || frame.frontier.has(nid)) continue;

                const to = this._pos(nid);
                const wob = (this._wobble.get(nid) || [0, 0])[2] || 0;

                ctx.beginPath();
                ctx.moveTo(from.x, from.y);
                ctx.lineTo(
                    from.x + (to.x - from.x) * 0.4 + wob,
                    from.y + (to.y - from.y) * 0.4 + wob
                );
                ctx.stroke();
            }
        }

        // Draw particles
        for (const pt of this._particles) {
            const alpha = 0.3 + 0.5 * (pt.life / pt.maxLife);
            const size = 1 + 2 * (pt.life / pt.maxLife);
            ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // === Layer 4: Current node ===

    _drawCurrent(ctx, frame) {
        if (!frame.current) return;
        const p = this._pos(frame.current);
        const cs = this._cellSize;

        const time = performance.now() / 1000;
        const ringRadius = cs * (0.5 + 0.3 * Math.sin(time * 4));
        const ringAlpha = 0.5 + 0.3 * Math.sin(time * 3);

        // Expanding ring
        ctx.strokeStyle = `rgba(253, 203, 110, ${ringAlpha})`;
        ctx.lineWidth = Math.max(1, cs * 0.12);
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Bright center
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cs * 0.5);
        glow.addColorStop(0, 'rgba(255, 240, 180, 0.9)');
        glow.addColorStop(0.3, 'rgba(253, 203, 110, 0.5)');
        glow.addColorStop(1, 'rgba(253, 203, 110, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, cs * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // === Layer 5: Path ===

    _drawPath(ctx, frame) {
        if (frame.path.length < 2) return;
        const cs = this._cellSize;

        const coords = frame.path.map(id => this._pos(id)).filter(p => p.x !== 0 || p.y !== 0);
        if (coords.length < 2) return;

        // Glow layer (behind)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
        ctx.lineWidth = Math.max(3, cs * 0.6);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);
        for (let i = 1; i < coords.length; i++) {
            ctx.lineTo(coords[i].x, coords[i].y);
        }
        ctx.stroke();
        ctx.restore();

        // Main path
        ctx.strokeStyle = '#fdcb6e';
        ctx.lineWidth = Math.max(1.5, cs * 0.22);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
        ctx.shadowBlur = cs * 0.6;
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);
        for (let i = 1; i < coords.length; i++) {
            ctx.lineTo(coords[i].x, coords[i].y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // === Layer 6: Start/End ===

    _drawEndpoints(ctx) {
        const cs = this._cellSize;

        if (this.graph.startNode) {
            const p = this._pos(this.graph.startNode);
            this._drawNutrient(ctx, p.x, p.y, '#2dd4bf', cs);
        }
        if (this.graph.endNode) {
            const p = this._pos(this.graph.endNode);
            this._drawNutrient(ctx, p.x, p.y, '#fb7185', cs);
        }
    }

    _drawNutrient(ctx, x, y, hex, cs) {
        const radius = cs * 0.45;

        // Parse hex to rgb
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);

        // Outer glow
        const glow = ctx.createRadialGradient(x, y, radius * 0.3, x, y, radius * 1.8);
        glow.addColorStop(0, `rgba(${r},${g},${b},0.7)`);
        glow.addColorStop(0.4, `rgba(${r},${g},${b},0.2)`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Solid core
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Highlight
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(x - radius * 0.15, y - radius * 0.15, radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
    }
}
