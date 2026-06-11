// animator.js — simple, robust frame pump

export class Animator {
    constructor() {
        this.generator = null;
        this.renderer = null;
        this.onFrame = null;
        this.onComplete = null;
        this.speed = 50;
        this.isRunning = false;
        this.isPaused = false;
        this._timer = null;
        this.frameHistory = [];
        this.historyIndex = -1;
        this.currentFrame = null;
        this.finalResult = null;
    }

    start(generator, renderer, onFrame, onComplete) {
        this.stop();
        this.generator = generator;
        this.renderer = renderer;
        this.onFrame = onFrame;
        this.onComplete = onComplete;
        this.frameHistory = [];
        this.historyIndex = -1;
        this.currentFrame = null;
        this.finalResult = null;
        this.isRunning = true;
        this.isPaused = false;
        this._pump();
    }

    _pump() {
        if (!this.isRunning || this.isPaused) return;

        // Process multiple frames at once if speed is very low (instant mode)
        let framesThisTick = 0;
        const maxFramesPerTick = this.speed <= 2 ? 20 : 1;

        do {
            const result = this.generator.next();
            framesThisTick++;

            if (result.done) {
                this.isRunning = false;
                this.finalResult = result.value;
                if (this.onComplete) this.onComplete(result.value);
                return;
            }

            this.currentFrame = result.value;
            this.frameHistory.push(result.value);
            this.historyIndex = this.frameHistory.length - 1;

            if (this.renderer) this.renderer.renderFrame(result.value);
            if (this.onFrame) this.onFrame(result.value);

            if (result.value.type === 'complete' || result.value.type === 'nopath') {
                this.isRunning = false;
                this.finalResult = result.value;
                if (this.onComplete) this.onComplete(result.value);
                return;
            }
        } while (framesThisTick < maxFramesPerTick);

        this._timer = setTimeout(() => this._pump(), this.speed);
    }

    pause() {
        this.isPaused = true;
        clearTimeout(this._timer);
        this._timer = null;
    }

    resume() {
        if (!this.isPaused) return;
        this.isPaused = false;
        this._pump();
    }

    stepForward() {
        if (!this.generator) return;
        this.pause();
        const result = this.generator.next();
        if (result.done) {
            this.isRunning = false;
            this.finalResult = result.value;
            if (this.onComplete) this.onComplete(result.value);
            return;
        }
        this.currentFrame = result.value;
        this.frameHistory.push(result.value);
        this.historyIndex = this.frameHistory.length - 1;
        if (this.renderer) this.renderer.renderFrame(result.value);
        if (this.onFrame) this.onFrame(result.value);
        if (result.value.type === 'complete' || result.value.type === 'nopath') {
            this.isRunning = false;
            this.finalResult = result.value;
            if (this.onComplete) this.onComplete(result.value);
        }
    }

    stepBack() {
        if (this.historyIndex <= 0) return;
        this.pause();
        this.historyIndex--;
        this.currentFrame = this.frameHistory[this.historyIndex];
        if (this.renderer && this.renderer.resetVisualization) {
            this.renderer.resetVisualization();
        }
        for (let i = 0; i <= this.historyIndex; i++) {
            if (this.renderer) this.renderer.renderFrame(this.frameHistory[i]);
        }
        if (this.onFrame && this.currentFrame) this.onFrame(this.currentFrame);
    }

    finish() {
        if (!this.generator) return;
        this.pause();
        let result;
        let lastFrame = this.currentFrame;
        while (true) {
            result = this.generator.next();
            if (result.done) break;
            lastFrame = result.value;
        }
        this.isRunning = false;
        this.finalResult = lastFrame || result.value;
        if (this.renderer && this.renderer.resetVisualization) {
            this.renderer.resetVisualization();
        }
        if (this.renderer && lastFrame) this.renderer.renderFrame(lastFrame);
        if (this.onFrame && lastFrame) this.onFrame(lastFrame);
        if (this.onComplete) this.onComplete(this.finalResult);
    }

    stop() {
        this.isRunning = false;
        this.isPaused = false;
        clearTimeout(this._timer);
        this._timer = null;
        this.generator = null;
    }

    setSpeed(ms) {
        this.speed = ms;
    }

    getProgress() {
        if (!this.currentFrame) return 0;
        return this.currentFrame.stats.nodesVisited;
    }
}
