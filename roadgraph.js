// roadgraph.js
import { Graph } from './graph.js';

export class RoadGraph extends Graph {
    constructor() {
        super();
        this.startNode = null;
        this.endNode = null;
    }

    /**
     * Factory: build a RoadGraph from an Overpass bounding box query.
     */
    static async fromBounds(south, west, north, east, startCoords, endCoords) {
        const query = `
            [out:json][timeout:25];
            way["highway"~"motorway|trunk|primary|secondary|tertiary|residential|unclassified|road"]
                (${south},${west},${north},${east});
            out geom;
        `;

        const response = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            body: query,
            headers: { 'Content-Type': 'text/plain' }
        });

        if (!response.ok) {
            throw new Error(`Overpass API returned ${response.status}`);
        }

        const data = await response.json();

        if (!data.elements || data.elements.length === 0) {
            throw new Error('No roads found in this area');
        }

        const graph = new RoadGraph();
        graph._buildFromOSM(data.elements);
        graph._snapEndpoints(startCoords, endCoords);

        return graph;
    }

    _buildFromOSM(elements) {
        const coordToId = new Map();

        const snapKey = (lat, lng) => {
            const sLat = Math.round(lat * 100000) / 100000;
            const sLng = Math.round(lng * 100000) / 100000;
            return `${sLat},${sLng}`;
        };

        const getOrCreateNode = (lat, lng) => {
            const key = snapKey(lat, lng);
            if (!coordToId.has(key)) {
                const id = `n${coordToId.size}`;
                coordToId.set(key, { id, lat, lng });
                this.addNode(id, { lat, lng });
            }
            return coordToId.get(key).id;
        };

        // Process ways into edges
        for (const element of elements) {
            if (element.type !== 'way' || !element.geometry) continue;

            const coords = element.geometry;

            for (let i = 0; i < coords.length - 1; i++) {
                const fromId = getOrCreateNode(coords[i].lat, coords[i].lon);
                const toId = getOrCreateNode(coords[i + 1].lat, coords[i + 1].lon);

                const dist = this._haversine(
                    coords[i].lat, coords[i].lon,
                    coords[i + 1].lat, coords[i + 1].lon
                );

                // Don't duplicate edges
                const existing = this.edges.get(fromId);
                if (!existing || !existing.has(toId)) {
                    this.addEdge(fromId, toId, dist);
                }
            }
        }
    }

    _snapEndpoints(startCoords, endCoords) {
        let minStartDist = Infinity;
        let minEndDist = Infinity;

        for (const [id, data] of this.nodes) {
            const dStart = this._haversine(startCoords[0], startCoords[1], data.lat, data.lng);
            if (dStart < minStartDist) {
                minStartDist = dStart;
                this.startNode = id;
            }
            const dEnd = this._haversine(endCoords[0], endCoords[1], data.lat, data.lng);
            if (dEnd < minEndDist) {
                minEndDist = dEnd;
                this.endNode = id;
            }
        }
    }

    heuristic(a, b) {
        const nodeA = this.nodes.get(a);
        const nodeB = this.nodes.get(b);
        if (!nodeA || !nodeB) return 0;
        return this._haversine(nodeA.lat, nodeA.lng, nodeB.lat, nodeB.lng);
    }

    _haversine(lat1, lng1, lat2, lng2) {
        const R = 6371000; // meters
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) ** 2;
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }
}
