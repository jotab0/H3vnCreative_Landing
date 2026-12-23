// ── INK IN WATER — port del fondo de la landing de Relay ──
// Double domain warping (Inigo Quilez) en variante clara, solo negro sobre blanco.
(function(){
  const canvas=document.getElementById('gradientCanvas');
  if(!canvas) return;
  const gl=canvas.getContext('webgl',{antialias:false,alpha:false,premultipliedAlpha:false});
  if(!gl){canvas.style.background='#fff';return;}

  const VS=`
  attribute vec2 p;
  void main(){gl_Position=vec4(p,0.0,1.0);}`;

  const FS=`
  precision highp float;
  uniform float uT;
  uniform vec2 uRes;
  uniform float uSeed;

  float hash(vec2 v){
    return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);
  }

  float noise(vec2 p){
    vec2 i=floor(p);
    vec2 f=fract(p);
    float a=hash(i);
    float b=hash(i+vec2(1.0,0.0));
    float c=hash(i+vec2(0.0,1.0));
    float d=hash(i+vec2(1.0,1.0));
    vec2 u=f*f*(3.0-2.0*f);
    return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
  }

  float fbm(vec2 p){
    float s=0.0;
    float a=0.55;
    for(int i=0;i<3;i++){
      s+=noise(p)*a;
      p*=2.0;
      a*=0.5;
    }
    return s;
  }

  // Escala de negros: núcleo negro → grises → fondo blanco
  vec3 inkRamp(float d){
    vec3 c0=vec3(0.039); // --ink #0A0A0A
    vec3 c1=vec3(0.06);
    vec3 c2=vec3(0.22);
    vec3 c3=vec3(0.82);
    vec3 c4=vec3(1.0);
    vec3 c=c0;
    c=mix(c,c1,smoothstep(0.000,0.022,d));
    c=mix(c,c2,smoothstep(0.022,0.050,d));
    c=mix(c,c3,smoothstep(0.050,0.085,d));
    c=mix(c,c4,smoothstep(0.085,0.145,d));
    return c;
  }

  void main(){
    vec2 uv=gl_FragCoord.xy/uRes;
    float aspect=uRes.x/uRes.y;

    // Desktop estira X; mobile portrait estira Y para que siempre haya tinta visible
    vec2 p=aspect>=1.0
      ? vec2(uv.x*aspect,uv.y)*2.1
      : vec2(uv.x,uv.y/aspect)*1.7;

    float t=uT*0.06;

    vec2 q;
    q.x=fbm(p+vec2(t,0.0));
    q.y=fbm(p+vec2(5.2-t*0.55,1.3));

    vec2 r;
    r.x=fbm(p+2.2*q+vec2(1.7,9.2)+t*0.35);
    r.y=fbm(p+2.2*q+vec2(8.3,2.8)-t*0.42);

    float f=fbm(p+2.2*r);

    float ink=smoothstep(0.32,0.78,f);
    float d=(1.0-ink)*0.13;
    vec3 col=inkRamp(d);

    vec2 ctr=uv-0.5;
    float vig=dot(ctr,ctr)*0.70;
    col=mix(col,vec3(1.0),vig);

    float g=hash(gl_FragCoord.xy+vec2(uSeed));
    col+=(g-0.5)*0.085;

    gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
  }`;

  function compile(type,src){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
      console.error('[ink] shader error',gl.getShaderInfoLog(s));return null;
    }
    return s;
  }
  const prog=gl.createProgram();
  const vs=compile(gl.VERTEX_SHADER,VS);
  const fs=compile(gl.FRAGMENT_SHADER,FS);
  if(!prog||!vs||!fs) return;
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);
  gl.linkProgram(prog);gl.useProgram(prog);

  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  const posLoc=gl.getAttribLocation(prog,'p');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc,2,gl.FLOAT,false,0,0);

  const uT=gl.getUniformLocation(prog,'uT');
  const uRes=gl.getUniformLocation(prog,'uRes');
  const uSeed=gl.getUniformLocation(prog,'uSeed');
  gl.uniform1f(uSeed,Math.random()*1000);

  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const w=Math.max(1,Math.floor(canvas.clientWidth*dpr));
    const h=Math.max(1,Math.floor(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      gl.viewport(0,0,w,h);
      gl.uniform2f(uRes,w,h);
    }
  }

  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reducedMotion){
    const renderStatic=()=>{resize();gl.uniform1f(uT,0);gl.drawArrays(gl.TRIANGLES,0,6);};
    renderStatic();
    window.addEventListener('resize',renderStatic,{passive:true});
    return;
  }

  const start=performance.now();
  let running=true,raf=0;
  const io=new IntersectionObserver(entries=>{
    running=entries[0].isIntersecting;
    cancelAnimationFrame(raf);
    if(running) loop();
  },{threshold:0});
  io.observe(canvas);

  function loop(){
    if(!running) return;
    resize();
    gl.uniform1f(uT,(performance.now()-start)*0.001);
    gl.drawArrays(gl.TRIANGLES,0,6);
    raf=requestAnimationFrame(loop);
  }
  loop();
  window.addEventListener('resize',resize,{passive:true});
})();
