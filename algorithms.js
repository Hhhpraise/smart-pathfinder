// algorithms.js

function makeFrame(type, current, visited, frontier, cameFrom, gScore, fScore, path = []) {
    return {
        type,
        current,
        visited,
        frontier,
        cameFrom,
        gScore,
        fScore,
        path,
        stats: {
            nodesVisited: visited.size,
            frontierSize: frontier.size,
            pathLength: path.length,
            currentDistance: gScore.get(current) || 0
        }
    };
}

export function reconstructPath(cameFrom, end) {
    const path = [];
    let current = end;
    while (current !== undefined && cameFrom.has(current)) {
        path.unshift(current);
        const prev = cameFrom.get(current);
        if (prev === undefined) break;
        current = prev;
    }
    if (current !== undefined) path.unshift(current);
    return path;
}

export function* dijkstra(graph, start, end) {
    const distances = new Map();
    const cameFrom = new Map();
    const visited = new Set();
    const frontier = new Set([start]);

    for (const node of graph.getAllNodes()) {
        distances.set(node, Infinity);
    }
    distances.set(start, 0);

    while (frontier.size > 0) {
        // Pick node with minimum distance
        let current = null;
        let minDist = Infinity;
        for (const node of frontier) {
            const d = distances.get(node);
            if (d < minDist) {
                minDist = d;
                current = node;
            }
        }

        frontier.delete(current);
        visited.add(current);

        yield makeFrame('step', current, visited, frontier, cameFrom, distances, new Map());

        if (current === end) {
            const path = reconstructPath(cameFrom, end);
            yield makeFrame('found', current, visited, frontier, cameFrom, distances, new Map(), path);
            yield makeFrame('complete', current, visited, frontier, cameFrom, distances, new Map(), path);
            return;
        }

        for (const [neighbor, weight] of graph.getNeighbors(current)) {
            if (visited.has(neighbor)) continue;

            const alt = distances.get(current) + weight;
            if (alt < distances.get(neighbor)) {
                distances.set(neighbor, alt);
                cameFrom.set(neighbor, current);
                frontier.add(neighbor);
            }
        }
    }

    yield makeFrame('nopath', null, visited, frontier, cameFrom, distances, new Map());
}

export function* aStar(graph, start, end) {
    const openSet = new Set([start]);
    const closedSet = new Set();
    const gScore = new Map();
    const fScore = new Map();
    const cameFrom = new Map();

    gScore.set(start, 0);
    fScore.set(start, graph.heuristic(start, end));

    while (openSet.size > 0) {
        let current = null;
        let minF = Infinity;
        for (const node of openSet) {
            const f = fScore.get(node) ?? Infinity;
            if (f < minF) {
                minF = f;
                current = node;
            }
        }

        openSet.delete(current);
        closedSet.add(current);

        yield makeFrame('step', current, closedSet, openSet, cameFrom, gScore, fScore);

        if (current === end) {
            const path = reconstructPath(cameFrom, end);
            yield makeFrame('found', current, closedSet, openSet, cameFrom, gScore, fScore, path);
            yield makeFrame('complete', current, closedSet, openSet, cameFrom, gScore, fScore, path);
            return;
        }

        for (const [neighbor, weight] of graph.getNeighbors(current)) {
            if (closedSet.has(neighbor)) continue;

            const tentativeG = (gScore.get(current) ?? Infinity) + weight;

            if (!openSet.has(neighbor)) {
                openSet.add(neighbor);
            } else if (tentativeG >= (gScore.get(neighbor) ?? Infinity)) {
                continue;
            }

            cameFrom.set(neighbor, current);
            gScore.set(neighbor, tentativeG);
            fScore.set(neighbor, tentativeG + graph.heuristic(neighbor, end));
        }
    }

    yield makeFrame('nopath', null, closedSet, openSet, cameFrom, gScore, fScore);
}

export function* greedyBFS(graph, start, end) {
    const openSet = new Set([start]);
    const closedSet = new Set();
    const cameFrom = new Map();

    while (openSet.size > 0) {
        let current = null;
        let minH = Infinity;
        for (const node of openSet) {
            const h = graph.heuristic(node, end);
            if (h < minH) {
                minH = h;
                current = node;
            }
        }

        openSet.delete(current);
        closedSet.add(current);

        const gScore = new Map();
        gScore.set(current, 0);

        yield makeFrame('step', current, closedSet, openSet, cameFrom, gScore, new Map());

        if (current === end) {
            const path = reconstructPath(cameFrom, end);
            yield makeFrame('found', current, closedSet, openSet, cameFrom, gScore, new Map(), path);
            yield makeFrame('complete', current, closedSet, openSet, cameFrom, gScore, new Map(), path);
            return;
        }

        for (const [neighbor] of graph.getNeighbors(current)) {
            if (!closedSet.has(neighbor) && !openSet.has(neighbor)) {
                openSet.add(neighbor);
                cameFrom.set(neighbor, current);
            }
        }
    }

    yield makeFrame('nopath', null, closedSet, openSet, cameFrom, new Map(), new Map());
}

export function* bfs(graph, start, end) {
    const queue = [start];
    const visited = new Set([start]);
    const cameFrom = new Map();
    const frontier = new Set([start]);

    while (queue.length > 0) {
        const current = queue.shift();
        frontier.delete(current);

        const gScore = new Map();
        gScore.set(current, 0);

        yield makeFrame('step', current, visited, frontier, cameFrom, gScore, new Map());

        if (current === end) {
            const path = reconstructPath(cameFrom, end);
            yield makeFrame('found', current, visited, frontier, cameFrom, gScore, new Map(), path);
            yield makeFrame('complete', current, visited, frontier, cameFrom, gScore, new Map(), path);
            return;
        }

        for (const [neighbor] of graph.getNeighbors(current)) {
            if (!visited.has(neighbor)) {
                visited.add(neighbor);
                cameFrom.set(neighbor, current);
                queue.push(neighbor);
                frontier.add(neighbor);
            }
        }
    }

    yield makeFrame('nopath', null, visited, frontier, cameFrom, new Map(), new Map());
}
