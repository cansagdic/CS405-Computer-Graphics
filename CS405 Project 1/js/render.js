let gl;
let shaderProgram;
let vertexBuffer;
let axisBuffer;
let curveBuffer;
let transformLoc;
let colorLoc;
let animationTime = 0;
let animationPaused = true;
let startTime = null;
document.getElementById("toggleAnim").innerText = "Resume Animation";

let curvePoints = []; //Will be filled in Bezier.js
let bezierBuffer;

//Control points for the curve
const controlPoints = [
    [-1.0, 0.0, 0.0],
    [-0.5, 1.0, 0.0],
    [0.5, -1.0, 0.0],
    [1.0, 0.0, 0.0]
];

function initWebGL() {
    const canvas = document.getElementById('glcanvas');
    gl = canvas.getContext('webgl');

    if (!gl) {
        alert("Unable to initialize WebGL.");
        return;
    }

    resizeCanvas(canvas);
    window.addEventListener("resize", () => resizeCanvas(canvas));

    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.enable(gl.DEPTH_TEST);

    initShaders();
    initBuffers();

    document.getElementById("toggleAnim").addEventListener("click", () => {
        animationPaused = !animationPaused;
        document.getElementById("toggleAnim").innerText = animationPaused ? "Resume Animation" : "Pause Animation";
    });

    document.getElementById("resetScene").addEventListener("click", () => {
        document.getElementById("tx").value = 0;
        document.getElementById("ty").value = 0;
        document.getElementById("rz").value = 0;
        document.getElementById("sx").value = 1;
        document.getElementById("sy").value = 1;
        document.getElementById("camAngle").value = 0;
        document.getElementById("spaceMode").value = "model";
        document.getElementById("order").value = "trs";
        document.getElementById("projMode").value = "perspective";

        animationPaused = false;
        startTime = null;
        document.getElementById("toggleAnim").innerText = "Pause Animation";
    });
}

function resizeCanvas(canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
}

function initShaders() {
    const vsSource = `
        attribute vec3 aPosition;
        uniform mat4 uTransform;
        void main(void) {
            gl_Position = uTransform * vec4(aPosition, 1.0);
        }
    `;

    const fsSource = `
        precision mediump float;
        uniform vec4 uColor;
        void main(void) {
            gl_FragColor = uColor;
        }
    `;

    const vertexShader = compileShader(gl.VERTEX_SHADER, vsSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fsSource);

    shaderProgram = gl.createProgram();
    gl.attachShader(shaderProgram, vertexShader);
    gl.attachShader(shaderProgram, fragmentShader);
    gl.linkProgram(shaderProgram);

    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
        alert("Shader program failed to link.");
    }

    gl.useProgram(shaderProgram);
    transformLoc = gl.getUniformLocation(shaderProgram, "uTransform");
    colorLoc = gl.getUniformLocation(shaderProgram, "uColor");
}

function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        alert("Shader compile error: " + gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }

    return shader;
}

function initBuffers() {
    //Triangle
    const triangleVertices = new Float32Array([
        0.0,  0.5, 0.0,
       -0.5, -0.5, 0.0,
        0.5, -0.5, 0.0
    ]);
    bezierBuffer = gl.createBuffer();

    vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, triangleVertices, gl.STATIC_DRAW);

    //Axes
    const axisVertices = new Float32Array([
        0, 0, 0,   1, 0, 0,   //X
        0, 0, 0,   0, 1, 0,   //Y
        0, 0, 0,   0, 0, 1    //Z
    ]);

    axisBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, axisBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, axisVertices, gl.STATIC_DRAW);

    const segments = 100;
    curvePoints = []; 
    const curveType = document.getElementById("curveType")?.value || "bezier";

    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const pt = curveType === "bspline"
            ? Curves.evaluateBSpline(controlPoints, t)
            : Curves.evaluateBezier(controlPoints, t);
        curvePoints.push(...pt);
    }

    curveBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, curveBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(curvePoints), gl.STATIC_DRAW);
}

function render(timestamp) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const tx = parseFloat(document.getElementById("tx").value);
    const ty = parseFloat(document.getElementById("ty").value);
    const rz = parseFloat(document.getElementById("rz").value);
    const sx = parseFloat(document.getElementById("sx").value);
    const sy = parseFloat(document.getElementById("sy").value);
    const order = document.getElementById("order").value;
    const camAngle = parseFloat(document.getElementById("camAngle").value);
    const projMode = document.getElementById("projMode").value;
    const spaceMode = document.getElementById("spaceMode").value;

    if (!startTime) startTime = timestamp;
    const elapsed = (timestamp - startTime) / 1000;

    let t = animationPaused ? animationTime : (elapsed % 5) / 5;
    if (!animationPaused) animationTime = t;

    const curveType = document.getElementById("curveType")?.value || "bezier";
    const pos = curveType === "bspline"
        ? Curves.evaluateBSpline(controlPoints, t)
        : Curves.evaluateBezier(controlPoints, t);

    const moveAlongCurve = Mat4.translation(pos[0], pos[1], pos[2]);
    const userT = Mat4.translation(tx, ty, 0);
    const userR = Mat4.rotationZ(rz);
    const userS = Mat4.scaling(sx, sy, 1);

    let modelMatrix;
    if (order === "trs") {
        modelMatrix = Mat4.multiply(moveAlongCurve, Mat4.multiply(userT, Mat4.multiply(userR, userS)));
    } else {
        modelMatrix = Mat4.multiply(moveAlongCurve, Mat4.multiply(userR, Mat4.multiply(userT, userS)));
    }

    let viewMatrix;
    if (spaceMode === "camera") {
        const eye = [0, 0, 0];
        const target = [0, 0, -1];
        const up = [0, 1, 0];
        viewMatrix = Mat4.lookAt(eye, target, up);
    } else {
        const radius = 2.0;
        const eye = [radius * Math.cos(camAngle), 1.0, radius * Math.sin(camAngle)];
        const target = [0, 0, 0];
        const up = [0, 1, 0];
        viewMatrix = Mat4.lookAt(eye, target, up);
    }

    let projectionMatrix;
    if (projMode === "perspective") {
        const fov = Math.PI / 4;
        const aspect = gl.canvas.width / gl.canvas.height;
        const near = 0.1, far = 100;
        projectionMatrix = Mat4.perspective(fov, aspect, near, far);
    } else {
        const left = -2, right = 2, bottom = -2, top = 2, near = 0.1, far = 100;
        projectionMatrix = Mat4.orthographic(left, right, bottom, top, near, far);
    }
    
    //Combined Transforms
    const viewModel = Mat4.multiply(viewMatrix, modelMatrix);
    const mvp = Mat4.multiply(projectionMatrix, viewModel);

    let finalTransform;
    if (spaceMode === "model") {
        finalTransform = modelMatrix;
    } else if (spaceMode === "camera") {
        const scaleDown = Mat4.scaling(0.3, 0.3, 0.3);
        finalTransform = Mat4.multiply(scaleDown, viewModel);
    } else {
        finalTransform = mvp;
    }

    const aPosition = gl.getAttribLocation(shaderProgram, "aPosition");
    
    //Drawing Triangles
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(aPosition);
    gl.uniformMatrix4fv(transformLoc, false, new Float32Array(finalTransform));
    gl.uniform4f(colorLoc, 0.0, 0.4, 1.0, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    
    //Drawing axes in MVP
    let worldMVP;
    if (spaceMode === "camera") {
        const fixedView = Mat4.lookAt([0, 0, 3], [0, 0, 0], [0, 1, 0]);
        worldMVP = Mat4.multiply(projectionMatrix, fixedView);
    } else {
        worldMVP = Mat4.multiply(projectionMatrix, viewMatrix);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, axisBuffer);
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(transformLoc, false, new Float32Array(worldMVP));

    gl.uniform4f(colorLoc, 1, 0, 0, 1);
    gl.drawArrays(gl.LINES, 0, 2);
    gl.uniform4f(colorLoc, 0, 1, 0, 1);
    gl.drawArrays(gl.LINES, 2, 2);
    gl.uniform4f(colorLoc, 0, 0, 1, 1);
    gl.drawArrays(gl.LINES, 4, 2);

    if (curvePoints && curvePoints.length > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, curveBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(curvePoints), gl.STATIC_DRAW);
        gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(aPosition);

        gl.uniformMatrix4fv(transformLoc, false, new Float32Array(worldMVP));
        gl.uniform4f(colorLoc, 1.0, 1.0, 0.0, 1.0);
        gl.drawArrays(gl.LINE_STRIP, 0, curvePoints.length / 3);
    }


    //Displaying Matrix
    updateMatrixDisplay(finalTransform);
    requestAnimationFrame(render);
}

function updateMatrixDisplay(mat) {
    const display = document.getElementById("matrixDisplay");
    let str = "";
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
            const val = mat[col * 4 + row];
            str += val.toFixed(2).padStart(7) + " ";
        }
        str += "\n";
    }
    display.textContent = str;
}

window.onload = () => {
    initWebGL();
    requestAnimationFrame(render);
};