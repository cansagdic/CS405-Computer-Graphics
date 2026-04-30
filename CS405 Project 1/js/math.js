//Matrices
const Mat4 = {
    identity: function () {
        return [
            1, 0, 0, 0,  
            0, 1, 0, 0,  
            0, 0, 1, 0,  
            0, 0, 0, 1   
        ];
    },

    translation: function (tx, ty, tz) {
        return [
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            tx, ty, tz, 1
        ];
    },

    scaling: function (sx, sy, sz) {
        return [
            sx, 0,  0,  0,
            0,  sy, 0,  0,
            0,  0,  sz, 0,
            0,  0,  0,  1
        ];
    },

    rotationX: function (angleRad) {
        const c = Math.cos(angleRad);
        const s = Math.sin(angleRad);
        return [
            1, 0, 0, 0,
            0, c, s, 0,
            0, -s, c, 0,
            0, 0, 0, 1
        ];
    },

    rotationY: function (angleRad) {
        const c = Math.cos(angleRad);
        const s = Math.sin(angleRad);
        return [
            c, 0, -s, 0,
            0, 1, 0, 0,
            s, 0, c, 0,
            0, 0, 0, 1
        ];
    },

    rotationZ: function (angleRad) {
        const c = Math.cos(angleRad);
        const s = Math.sin(angleRad);
        return [
            c, s, 0, 0,
            -s, c, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ];
    },

    multiply: function (a, b) {
        const result = new Array(16).fill(0);
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                for (let i = 0; i < 4; i++) {
                    result[col * 4 + row] += a[i * 4 + row] * b[col * 4 + i];
                }
            }
        }
        return result;
    },

    //Perspective Projection
    perspective: function(fov, aspect, near, far) {
        const f = 1.0 / Math.tan(fov / 2);
        const rangeInv = 1.0 / (near - far);

        return [
            f / aspect, 0, 0, 0,
            0, f, 0, 0,
            0, 0, (near + far) * rangeInv, -1,
            0, 0, (2 * near * far) * rangeInv, 0
        ];
    },

    //Orthographic Projection
    orthographic: function(left, right, bottom, top, near, far) {
        const lr = 1 / (left - right);
        const bt = 1 / (bottom - top);
        const nf = 1 / (near - far);

        return [
            -2 * lr, 0, 0, 0,
            0, -2 * bt, 0, 0,
            0, 0, 2 * nf, 0,
            (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1
        ];
    }
};

const Vec3 = {
    normalize: function(v) {
        const len = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
        return [v[0]/len, v[1]/len, v[2]/len];
    },

    subtract: function(a, b) {
        return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    },

    cross: function(a, b) {
        return [
            a[1]*b[2] - a[2]*b[1],
            a[2]*b[0] - a[0]*b[2],
            a[0]*b[1] - a[1]*b[0]
        ];
    },

    dot: function(a, b) {
        return a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    }
};

Mat4.lookAt = function(eye, target, up) {
    const z = Vec3.normalize(Vec3.subtract(eye, target)); 
    const x = Vec3.normalize(Vec3.cross(up, z));          
    const y = Vec3.cross(z, x);

    return [
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -Vec3.dot(x, eye), -Vec3.dot(y, eye), -Vec3.dot(z, eye), 1
    ];
};
