// renderer-map.js

export class MapRenderer {
    constructor(container, onRouteRequest) {
        this.container = container;
        this.onRouteRequest = onRouteRequest;

        this.map = L.map(container).setView([39.8283, -98.5795], 4);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(this.map);

        this.startMarker = null;
        this.endMarker = null;
        this.visitedMarkers = [];
        this.frontierMarkers = [];
        this.pathPolyline = null;
        this.roadPolylines = [];
        this.clickCount = 0;
        this.startCoords = null;
        this.endCoords = null;

        this._bindClickHandler();

        // Invalidate size after container becomes visible
        setTimeout(() => this.map.invalidateSize(), 100);
    }

    _bindClickHandler() {
        this._clickHandlerFn = (e) => {
            // If both already placed, clicking again resets and lets user start fresh
            if (this.clickCount >= 2) {
                this.clearMarkers();
            }

            if (this.clickCount === 0) {
                this._placeStart(e.latlng.lat, e.latlng.lng);
                this.clickCount = 1;
            } else if (this.clickCount === 1) {
                this._placeEnd(e.latlng.lat, e.latlng.lng);
                this.clickCount = 2;

                if (this.onRouteRequest) {
                    this.onRouteRequest(
                        [this.startCoords.lat, this.startCoords.lng],
                        [this.endCoords.lat, this.endCoords.lng]
                    );
                }
            }
        };
        this.map.on('click', this._clickHandlerFn);
    }

    _placeStart(lat, lng) {
        this.startCoords = { lat, lng };
        if (this.startMarker) this.map.removeLayer(this.startMarker);

        this.startMarker = L.marker([lat, lng], {
            draggable: true,
            icon: L.divIcon({
                className: '',
                html: '<div style="background: #00b894; color: white; padding: 4px 10px; border-radius: 12px; font-weight: 600; font-size: 11px; box-shadow: 0 0 12px rgba(0,184,148,0.6); cursor: grab;">START</div>',
                iconSize: [60, 22],
                iconAnchor: [30, 11]
            })
        }).addTo(this.map);

        this.startMarker.on('dragend', (e) => {
            const pos = e.target.getLatLng();
            this.startCoords = { lat: pos.lat, lng: pos.lng };
            this._requestRouteIfReady();
        });
    }

    _placeEnd(lat, lng) {
        this.endCoords = { lat, lng };
        if (this.endMarker) this.map.removeLayer(this.endMarker);

        this.endMarker = L.marker([lat, lng], {
            draggable: true,
            icon: L.divIcon({
                className: '',
                html: '<div style="background: #e17055; color: white; padding: 4px 10px; border-radius: 12px; font-weight: 600; font-size: 11px; box-shadow: 0 0 12px rgba(225,112,85,0.6); cursor: grab;">END</div>',
                iconSize: [60, 22],
                iconAnchor: [30, 11]
            })
        }).addTo(this.map);

        this.endMarker.on('dragend', (e) => {
            const pos = e.target.getLatLng();
            this.endCoords = { lat: pos.lat, lng: pos.lng };
            this._requestRouteIfReady();
        });
    }

    _requestRouteIfReady() {
        if (this.startCoords && this.endCoords && this.onRouteRequest) {
            this.onRouteRequest(
                [this.startCoords.lat, this.startCoords.lng],
                [this.endCoords.lat, this.endCoords.lng]
            );
        }
    }

    clearMarkers() {
        this.clickCount = 0;
        if (this.startMarker) { this.map.removeLayer(this.startMarker); this.startMarker = null; }
        if (this.endMarker) { this.map.removeLayer(this.endMarker); this.endMarker = null; }
        this.startCoords = null;
        this.endCoords = null;
    }

    renderFrame(frame) {
        // Clear previous frontier markers
        this.frontierMarkers.forEach(m => this.map.removeLayer(m));
        this.frontierMarkers = [];

        // Batch-add visited nodes (only new ones)
        for (const id of frame.visited) {
            if (this._renderedVisited && this._renderedVisited.has(id)) continue;
            if (!this._renderedVisited) this._renderedVisited = new Set();
            this._renderedVisited.add(id);

            const node = this._getNodeData(id);
            if (!node) continue;

            const marker = L.circleMarker([node.lat, node.lng], {
                radius: 4,
                color: '#6c5ce7',
                fillColor: '#6c5ce7',
                fillOpacity: 0.5,
                weight: 1
            }).addTo(this.map);
            this.visitedMarkers.push(marker);
        }

        // Draw frontier nodes
        for (const id of frame.frontier) {
            const node = this._getNodeData(id);
            if (!node) continue;

            const marker = L.circleMarker([node.lat, node.lng], {
                radius: 6,
                color: '#00cec9',
                fillColor: '#00cec9',
                fillOpacity: 0.7,
                weight: 2
            }).addTo(this.map);
            this.frontierMarkers.push(marker);
        }

        // Highlight current node
        if (frame.current) {
            const node = this._getNodeData(frame.current);
            if (node) {
                const marker = L.circleMarker([node.lat, node.lng], {
                    radius: 8,
                    color: '#fdcb6e',
                    fillColor: '#fdcb6e',
                    fillOpacity: 0.9,
                    weight: 3
                }).addTo(this.map);
                this.frontierMarkers.push(marker);
            }
        }

        // Draw path
        if (frame.path.length > 0 && this.pathPolyline) {
            this.map.removeLayer(this.pathPolyline);
        }
        if (frame.path.length > 0) {
            const coords = frame.path
                .map(id => this._getNodeData(id))
                .filter(n => n)
                .map(n => [n.lat, n.lng]);

            if (coords.length > 1) {
                this.pathPolyline = L.polyline(coords, {
                    color: '#fdcb6e',
                    weight: 4,
                    opacity: 0.9
                }).addTo(this.map);
            }
        }
    }

    _getNodeData(id) {
        if (!this._graph) return null;
        return this._graph.getNodeData(id);
    }

    setGraph(graph) {
        this._graph = graph;
        this._renderedVisited = new Set();
    }

    resetVisualization() {
        this.visitedMarkers.forEach(m => this.map.removeLayer(m));
        this.frontierMarkers.forEach(m => this.map.removeLayer(m));
        if (this.pathPolyline) this.map.removeLayer(this.pathPolyline);
        this.visitedMarkers = [];
        this.frontierMarkers = [];
        this.pathPolyline = null;
        this._renderedVisited = new Set();
    }

    drawRoadNetwork(graph) {
        // Draw all edges as thin gray lines for reference
        this.roadPolylines.forEach(p => this.map.removeLayer(p));
        this.roadPolylines = [];

        const drawn = new Set();
        for (const [id, neighbors] of graph.edges) {
            const nodeA = graph.getNodeData(id);
            if (!nodeA) continue;

            for (const [nid] of neighbors) {
                const edgeKey = id < nid ? `${id}-${nid}` : `${nid}-${id}`;
                if (drawn.has(edgeKey)) continue;
                drawn.add(edgeKey);

                const nodeB = graph.getNodeData(nid);
                if (!nodeB) continue;

                const line = L.polyline([[nodeA.lat, nodeA.lng], [nodeB.lat, nodeB.lng]], {
                    color: '#1f2f50',
                    weight: 1,
                    opacity: 0.5
                }).addTo(this.map);
                this.roadPolylines.push(line);
            }
        }
    }

    centerOn(lat, lng, zoom) {
        this.map.setView([lat, lng], zoom);
    }

    getBounds() {
        return this.map.getBounds();
    }

    destroy() {
        this.map.off('click', this._clickHandlerFn);
        this.map.remove();
    }
}
