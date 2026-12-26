// The slow light behind everything. It takes on the colour of whichever game
// you point at: CMGGlow.tint('#ff2b45').
window.CMGGlow = (function () {
  var root = document.documentElement, REST = '#ff2b45';
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255 || 0; }); }
  function isLight() { return root.getAttribute('data-theme') === 'light'; }
  var tint = rgb(REST), tintTarget = tint.slice(), api = { tint: function (hex) { tintTarget = rgb(hex || REST); } };
  (function () {
    var canvas = document.getElementById('aurora');
    if (!canvas || reduced) return;
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return;

    var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    var fs = [
      'precision mediump float;',
      'uniform vec2 r;uniform float t;uniform vec3 tint;uniform vec2 m;uniform float s;',
      'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
      ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
      'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
      'void main(){',
      ' vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;',
      ' float T=t*.045;',
      ' p.y+=s*.35;',
      ' vec2 q=vec2(fbm(p*1.3+T),fbm(p*1.3-T+4.));',
      ' vec2 w=vec2(fbm(p*1.6+q*1.8+vec2(1.7,9.2)+T*1.3),fbm(p*1.6+q*1.8+vec2(8.3,2.8)-T));',
      ' float f=fbm(p*1.1+w*1.6);',
      ' vec3 base=vec3(.02,.024,.04);',
      ' vec3 violet=vec3(.32,.12,.75);',
      ' vec3 col=base;',
      ' col=mix(col,violet*.55,smoothstep(.35,.9,w.y)*.55);',
      ' col=mix(col,tint*.95,smoothstep(.45,1.05,f)*.85);',
      ' col+=tint*pow(smoothstep(.55,1.,f*w.x*1.4),3.)*.5;',
      ' float md=length(uv-m);col+=tint*.08*smoothstep(.45,0.,md);',
      ' float vg=smoothstep(1.25,.25,length(uv-vec2(.6,.85)));',
      ' col*=mix(.35,1.,vg);',
      ' col*=1.-s*.35;',
      ' gl_FragColor=vec4(col,1.);',
      '}'
    ].join('\n');

    function sh(type, src) {
      var o = gl.createShader(type);
      gl.shaderSource(o, src); gl.compileShader(o);
      return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null;
    }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't');
    var uTint = gl.getUniformLocation(prog, 'tint'), uM = gl.getUniformLocation(prog, 'm'), uS = gl.getUniformLocation(prog, 's');

    // The field is soft, so a low-res buffer upscaled by CSS looks identical and costs ~1/10th.
    var SCALE = 0.32;
    function resize() {
      canvas.width = Math.max(2, Math.round(window.innerWidth * SCALE));
      canvas.height = Math.max(2, Math.round(window.innerHeight * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener('resize', resize);

    var mouse = [0.7, 0.6], mouseT = [0.7, 0.6];
    window.addEventListener('pointermove', function (e) {
      mouseT[0] = e.clientX / window.innerWidth;
      mouseT[1] = 1 - e.clientY / window.innerHeight;
    }, { passive: true });

    var start = performance.now(), last = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden || isLight() || document.body.classList.contains('playing')) return;
      if (now - last < 33) return; // ~30fps is plenty for a slow field
      last = now;
      for (var i = 0; i < 3; i++) tint[i] += (tintTarget[i] - tint[i]) * 0.09;
      mouse[0] += (mouseT[0] - mouse[0]) * 0.05;
      mouse[1] += (mouseT[1] - mouse[1]) * 0.05;
      var scroll = Math.min(1, window.scrollY / (window.innerHeight * 1.5));
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, (now - start) / 1000);
      gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
      gl.uniform2f(uM, mouse[0], mouse[1]);
      gl.uniform1f(uS, scroll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
    }
  requestAnimationFrame(frame);
  }());
  return api;
}());
