// main.js

// 1. SHADER SOURCES


//STANDARD SHADER 
const vsSourceStandard = `
    attribute vec4 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform mat4 uNormalMatrix;
    varying highp vec3 vNormal;
    void main(void) {
        gl_Position = uProjectionMatrix * uModelViewMatrix * aPosition;
        vNormal = (uNormalMatrix * vec4(aNormal, 0.0)).xyz;
    }
`;

const fsSourceStandard = `
    varying highp vec3 vNormal;
    void main(void) {
        highp vec3 normal = normalize(vNormal);
        highp vec3 lightDir = normalize(vec3(0.5, 1.0, 1.0)); 
        highp float diff = max(dot(normal, lightDir), 0.0);
        highp vec3 baseColor = vec3(0.7, 0.55, 0.3);
        highp vec3 finalColor = baseColor * (diff * 0.7 + 0.3);
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

//TOON SHADER 
const vsSourceToon = `
    attribute vec4 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform mat4 uNormalMatrix;
    varying highp vec3 vNormal;
    varying highp vec3 vLightDir;
    void main(void) {
        gl_Position = uProjectionMatrix * uModelViewMatrix * aPosition;
        vNormal = (uNormalMatrix * vec4(aNormal, 0.0)).xyz;
        vLightDir = normalize(vec3(0.5, 1.0, 1.0)); 
    }
`;

const fsSourceToon = `
    varying highp vec3 vNormal;
    varying highp vec3 vLightDir;
    void main(void) {
        highp vec3 normal = normalize(vNormal);
        highp vec3 light = normalize(vLightDir);
        highp float intensity = dot(normal, light);
        highp vec3 color;
        highp vec3 bronze = vec3(0.7, 0.55, 0.3);

        if (intensity > 0.95) { color = bronze * 1.3; } 
        else if (intensity > 0.5) { color = bronze; } 
        else if (intensity > 0.25) { color = bronze * 0.6; } 
        else { color = bronze * 0.3; }

        gl_FragColor = vec4(color, 1.0);
    }
`;

//OIL PAINTING SHADER
const vsSourceOil = `
    attribute vec4 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform mat4 uNormalMatrix;
    varying highp vec3 vNormal;
    varying highp vec3 vPos; 
    void main(void) {
        gl_Position = uProjectionMatrix * uModelViewMatrix * aPosition;
        vPos = (uModelViewMatrix * aPosition).xyz;
        vNormal = (uNormalMatrix * vec4(aNormal, 0.0)).xyz;
    }
`;

const fsSourceOil = `
    precision mediump float;
    varying highp vec3 vNormal;
    varying highp vec3 vPos;

    // Simplex Noise (Standard GLSL)
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    float snoise(vec3 v) {
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i  = floor(v + dot(v, C.yyy) );
        vec3 x0 = v - i + dot(i, C.xxx) ;
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min( g.xyz, l.zxy );
        vec3 i2 = max( g.xyz, l.zxy );
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy; 
        vec3 x3 = x0 - D.yyy;      
        i = mod289(i);
        vec4 p = permute( permute( permute(
                 i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
               + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
               + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
        float n_ = 0.142857142857; 
        vec3  ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_ );    
        vec4 x = x_ *ns.x + ns.yyyy;
        vec4 y = y_ *ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4( x.xy, y.xy );
        vec4 b1 = vec4( x.zw, y.zw );
        vec4 s0 = floor(b0)*2.0 + 1.0;
        vec4 s1 = floor(b1)*2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
        vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
        vec3 p0 = vec3(a0.xy,h.x);
        vec3 p1 = vec3(a0.zw,h.y);
        vec3 p2 = vec3(a1.xy,h.z);
        vec3 p3 = vec3(a1.zw,h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                      dot(p2,x2), dot(p3,x3) ) );
    }

    void main(void) {
        vec3 normal = normalize(vNormal);
        vec3 lightDir = normalize(vec3(0.5, 1.0, 1.0)); 
        float noiseVal = snoise(vPos * 2.0); 
        vec3 noisyNormal = normalize(normal + vec3(noiseVal * 0.3));
        float lightIntensity = dot(noisyNormal, lightDir);
        vec3 baseColor = vec3(0.7, 0.55, 0.3); 
        float specular = pow(max(dot(reflect(-lightDir, noisyNormal), vec3(0,0,1)), 0.0), 16.0);
        vec3 finalColor = baseColor * (lightIntensity * 0.5 + 0.5);
        finalColor += vec3(1.0, 1.0, 1.0) * specular * 0.5;
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

//OUTLINE SHADER
const vsSourceOutline = `
    attribute vec4 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    void main(void) {
        
        float outlineWidth = 0.6; 
        
        // Extrude vertex along normal
        vec4 pos = aPosition + vec4(aNormal * outlineWidth, 0.0); 
        gl_Position = uProjectionMatrix * uModelViewMatrix * pos;
    }
`;

const fsSourceOutline = `
    void main(void) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); // Solid Black
    }
`;


//2. MAIN APPLICATION

async function main() {
    const canvas = document.getElementById('gl-canvas');
    const gl = canvas.getContext('webgl');
    if (!gl) { alert('No WebGL'); return; }

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener('resize', resize);
    resize();

    gl.clearColor(0.2, 0.2, 0.2, 1.0);
    gl.enable(gl.DEPTH_TEST);
    //Enable Culling 
    gl.enable(gl.CULL_FACE);

    console.log("Fetching model.obj...");
    const response = await fetch('./model.obj');
    if (!response.ok) { alert('Could not load model.obj'); return; }
    const text = await response.text();
    const modelData = parseOBJ(text); 

    //COMPILE ALL SHADERS
    const progStandard = createShaderProgram(gl, vsSourceStandard, fsSourceStandard);
    const progToon = createShaderProgram(gl, vsSourceToon, fsSourceToon);
    const progOil = createShaderProgram(gl, vsSourceOil, fsSourceOil);
    const progOutline = createShaderProgram(gl, vsSourceOutline, fsSourceOutline);

    function getProgramLocations(program) {
        return {
            program: program,
            attribs: {
                vertexPosition: gl.getAttribLocation(program, 'aPosition'),
                vertexNormal: gl.getAttribLocation(program, 'aNormal'),
            },
            uniforms: {
                projectionMatrix: gl.getUniformLocation(program, 'uProjectionMatrix'),
                modelViewMatrix: gl.getUniformLocation(program, 'uModelViewMatrix'),
                normalMatrix: gl.getUniformLocation(program, 'uNormalMatrix'),
            }
        };
    }

    const locStandard = getProgramLocations(progStandard);
    const locToon = getProgramLocations(progToon);
    const locOil = getProgramLocations(progOil);
    const locOutline = getProgramLocations(progOutline);

    //Track current state
    let renderMode = 'standard'; 

    //UI Update
    const uiSelect = document.getElementById('shader-select');
    
    
    if (!document.querySelector('option[value="outline"]')) {
        const opt = document.createElement('option');
        opt.value = 'outline';
        opt.innerHTML = 'Edge Detection';
        uiSelect.appendChild(opt);
    }

    uiSelect.addEventListener('change', (e) => {
        renderMode = e.target.value;
    });

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(modelData.positions), gl.STATIC_DRAW);

    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(modelData.normals), gl.STATIC_DRAW);

    const vertexCount = modelData.positions.length / 3;
    let modelRotation = 0.0;

    function render(now) {
        now *= 0.001; 
        const deltaTime = now - (window.lastTime || now);
        window.lastTime = now;

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        //Matrices
        const fov = 45 * Math.PI / 180;
        const aspect = gl.canvas.clientWidth / gl.canvas.clientHeight;
        const projectionMatrix = mat4.create();
        mat4.perspective(projectionMatrix, fov, aspect, 0.1, 1000.0);

        const modelViewMatrix = mat4.create();
        mat4.translate(modelViewMatrix, modelViewMatrix, [0.0, -3.0, -200.0]); 
        modelRotation += deltaTime * 0.4;
        mat4.rotate(modelViewMatrix, modelViewMatrix, modelRotation, [0, 1, 0]);

        const normalMatrix = mat4.create();
        mat4.invert(normalMatrix, modelViewMatrix);
        mat4.transpose(normalMatrix, normalMatrix);

        //RENDER LOGIC
        
        //1. Determine which shader to use for the main object
        let mainLoc = locStandard;
        if (renderMode === 'toon' || renderMode === 'outline') mainLoc = locToon;
        if (renderMode === 'oil') mainLoc = locOil;

        //2. If 'outline' mode, Draw the Black Hull first
        if (renderMode === 'outline') {
            gl.cullFace(gl.FRONT); // Cull FRONT faces, so we draw BACK faces
            gl.useProgram(locOutline.program);

            //Bind Buffers for Outline Shader
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.vertexAttribPointer(locOutline.attribs.vertexPosition, 3, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(locOutline.attribs.vertexPosition);

            gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
            gl.vertexAttribPointer(locOutline.attribs.vertexNormal, 3, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(locOutline.attribs.vertexNormal);

            gl.uniformMatrix4fv(locOutline.uniforms.projectionMatrix, false, projectionMatrix);
            gl.uniformMatrix4fv(locOutline.uniforms.modelViewMatrix, false, modelViewMatrix);
            
            gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
            
            gl.cullFace(gl.BACK); //Switch back to normal culling for next pass
        }

        //3. Draw the Main Object
        gl.cullFace(gl.BACK); //Ensure we are culling back faces
        gl.useProgram(mainLoc.program);

        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.vertexAttribPointer(mainLoc.attribs.vertexPosition, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(mainLoc.attribs.vertexPosition);

        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
        gl.vertexAttribPointer(mainLoc.attribs.vertexNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(mainLoc.attribs.vertexNormal);

        gl.uniformMatrix4fv(mainLoc.uniforms.projectionMatrix, false, projectionMatrix);
        gl.uniformMatrix4fv(mainLoc.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniformMatrix4fv(mainLoc.uniforms.normalMatrix, false, normalMatrix);

        gl.drawArrays(gl.TRIANGLES, 0, vertexCount);

        requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
}

window.onload = main;
