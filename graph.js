// graph.js
export class Graph {
    constructor() {
        this.nodes = new Map();   // nodeId → data object
        this.edges = new Map();   // nodeId → Map<neighborId, weight>
    }

    addNode(id, data = {}) {
        this.nodes.set(id, data);
        if (!this.edges.has(id)) {
            this.edges.set(id, new Map());
        }
    }

    addEdge(from, to, weight = 1) {
        if (!this.edges.has(from)) this.addNode(from);
        if (!this.edges.has(to)) this.addNode(to);
        this.edges.get(from).set(to, weight);
        this.edges.get(to).set(from, weight);
    }

    getNeighbors(nodeId) {
        return this.edges.get(nodeId) || new Map();
    }

    getNodeData(nodeId) {
        return this.nodes.get(nodeId) || null;
    }

    getAllNodes() {
        return Array.from(this.nodes.keys());
    }

    nodeCount() {
        return this.nodes.size;
    }

    // Override in subclasses for algorithm-specific heuristics
    heuristic(a, b) {
        return 0;
    }
}
