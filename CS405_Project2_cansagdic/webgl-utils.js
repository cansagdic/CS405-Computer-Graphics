//webgl-utils.js
//Helper functions to keep main.js clean

/**
 * Compiles a shader from source.
 * @param {WebGLRenderingContext} gl 
 * @param {string} source - The GLSL source code
 * @param {number} type - gl.VERTEX_SHADER or gl.FRAGMENT_SHADER
 */
function compileShader(gl, source, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('An error occurred compiling the shaders: ' + gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

/**
 * Links two compiled shaders into a program.
 * @param {WebGLRenderingContext} gl 
 * @param {WebGLShader} vs - Compiled Vertex Shader
 * @param {WebGLShader} fs - Compiled Fragment Shader
 */
function createShaderProgram(gl, vsSource, fsSource) {
    const vertexShader = compileShader(gl, vsSource, gl.VERTEX_SHADER);
    const fragmentShader = compileShader(gl, fsSource, gl.FRAGMENT_SHADER);

    const shaderProgram = gl.createProgram();
    gl.attachShader(shaderProgram, vertexShader);
    gl.attachShader(shaderProgram, fragmentShader);
    gl.linkProgram(shaderProgram);

    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
        console.error('Unable to initialize the shader program: ' + gl.getProgramInfoLog(shaderProgram));
        return null;
    }

    return shaderProgram;
}