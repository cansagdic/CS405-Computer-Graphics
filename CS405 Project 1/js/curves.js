const Curves = (function () {
    function evaluateBezier(controlPoints, t) {
        const n = controlPoints.length - 1;
        let point = [0, 0, 0];

        for (let i = 0; i <= n; i++) {
            const binomial = combination(n, i);
            const coefficient = binomial * Math.pow(1 - t, n - i) * Math.pow(t, i);
            point[0] += coefficient * controlPoints[i][0];
            point[1] += coefficient * controlPoints[i][1];
            point[2] += coefficient * controlPoints[i][2];
        }

        return point;
    }

    function evaluateBSpline(controlPoints, t) {
        const degree = 3;
        const n = controlPoints.length - 1;
        const k = degree + 1;

        if (controlPoints.length < k) {
            console.warn("Not enough control points for B-spline");
            return [0, 0, 0];
        }

        const knot = createUniformKnotVector(n + 1, k);
        const domain = [k - 1, knot.length - k];

        //Map t to domain
        const low = domain[0];
        const high = domain[1];
        t = t * (high - low) + low;

        let point = [0, 0, 0];

        for (let i = 0; i <= n; i++) {
            const b = deBoor(i, degree, t, knot);
            point[0] += b * controlPoints[i][0];
            point[1] += b * controlPoints[i][1];
            point[2] += b * controlPoints[i][2];
        }

        return point;
    }

    function createUniformKnotVector(n, k) {
        const m = n + k;
        const knot = [];
        for (let i = 0; i < m; i++) {
            knot.push(i);
        }
        return knot;
    }

    function deBoor(i, k, t, knot) {
        if (k === 0) {
            return knot[i] <= t && t < knot[i + 1] ? 1.0 : 0.0;
        }

        const denom1 = knot[i + k] - knot[i];
        const denom2 = knot[i + k + 1] - knot[i + 1];

        const term1 = denom1 !== 0 ? (t - knot[i]) / denom1 * deBoor(i, k - 1, t, knot) : 0;
        const term2 = denom2 !== 0 ? (knot[i + k + 1] - t) / denom2 * deBoor(i + 1, k - 1, t, knot) : 0;

        return term1 + term2;
    }

    function combination(n, k) {
        return factorial(n) / (factorial(k) * factorial(n - k));
    }

    function factorial(n) {
        if (n === 0 || n === 1) return 1;
        let result = 1;
        for (let i = 2; i <= n; i++) result *= i;
        return result;
    }

    return {
        evaluateBezier,
        evaluateBSpline
    };
})();
