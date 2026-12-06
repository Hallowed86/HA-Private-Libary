const left = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
const right = left.map(code => [...code].map(bit => bit === "1" ? "0" : "1").join(""));
const alternate = right.map(code => [...code].reverse().join(""));
const parity = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];

export function decodeEan(bits) {
  if (bits.slice(0, 3) !== "101" || bits.slice(45, 50) !== "01010" || bits.slice(92) !== "101") return "";
  let digits = "", pattern = "";
  for (let i = 3; i < 45; i += 7) {
    const code = bits.slice(i, i + 7);
    const ordinary = left.indexOf(code);
    const other = alternate.indexOf(code);
    if (ordinary < 0 && other < 0) return "";
    pattern += ordinary >= 0 ? "L" : "G";
    digits += ordinary >= 0 ? ordinary : other;
  }
  const lead = parity.indexOf(pattern);
  if (lead < 0) return "";
  digits = lead + digits;
  for (let i = 50; i < 92; i += 7) {
    const digit = right.indexOf(bits.slice(i, i + 7));
    if (digit < 0) return "";
    digits += digit;
  }
  const sum = [...digits].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return /^(978|979)/.test(digits) && sum % 10 === 0 ? digits : "";
}

export function scanBarcode(canvas) {
  const {width, height} = canvas;
  const context = canvas.getContext("2d", {willReadFrequently:true});
  for (const fraction of [.5, .42, .58, .34, .66]) {
    const {data} = context.getImageData(0, Math.floor(height * fraction), width, 1);
    const gray = Array.from({length:width}, (_,i) =>
      .299 * data[i*4] + .587 * data[i*4+1] + .114 * data[i*4+2]);
    const threshold = (Math.min(...gray) + Math.max(...gray)) / 2;
    const row = gray.map(value => value < threshold ? "1" : "0").join("");
    for (const line of [row, [...row].reverse().join("")]) {
      const runs = [...line.matchAll(/1+|0+/g)];
      for (let i = 0; i + 58 < runs.length; i++) {
        if (runs[i][0][0] !== "1") continue;
        const start = runs[i].index, end = runs[i+58].index + runs[i+58][0].length;
        const module = (end - start) / 95;
        if (module < 1.15 || Math.abs(runs[i][0].length / module - 1) > .65 ||
            Math.abs(runs[i+58][0].length / module - 1) > .65) continue;
        const bits = Array.from({length:95}, (_,j) => line[Math.floor(start + (j + .5)*module)]).join("");
        const isbn = decodeEan(bits);
        if (isbn) return isbn;
      }
    }
  }
  return "";
}

export function frame(source, maxWidth = 1200) {
  const width = source.videoWidth || source.naturalWidth || source.width;
  const height = source.videoHeight || source.naturalHeight || source.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(width, maxWidth);
  canvas.height = Math.round(height * canvas.width / width);
  canvas.getContext("2d", {willReadFrequently:true}).drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function fit(points) {
  if (points.length < 8) return null;
  function regression(samples) {
    const n = samples.length;
    const x = samples.reduce((s,p) => s+p[0],0)/n;
    const y = samples.reduce((s,p) => s+p[1],0)/n;
    const variance = samples.reduce((s,p) => s+(p[0]-x)**2,0);
    if (!variance) return [0,y];
    const m = samples.reduce((s,p) => s+(p[0]-x)*(p[1]-y),0)/variance;
    return [m,y-m*x];
  }
  const candidates = [];
  for (let i=0; i<points.length-4; i+=3) {
    for (let j=i+4; j<points.length; j+=4) {
      const [a,b] = points[i], [c,d] = points[j];
      if (c === a) continue;
      const slope = (d-b)/(c-a);
      if (Math.abs(slope) > .65) continue;
      const offset = b-slope*a;
      candidates.push(points.filter(([x,y]) => Math.abs(y-slope*x-offset) < 4));
    }
  }
  const best = candidates.sort((a,b) => b.length-a.length)[0] || [];
  return best.length >= points.length * .4 ? regression(best) : null;
}

export function detectCover(source) {
  const canvas = frame(source, 260);
  const {width:w,height:h} = canvas;
  const data = canvas.getContext("2d").getImageData(0,0,w,h).data;
  function edge(x,y,dx,dy) {
    const a = ((y-dy)*w+x-dx)*4, b = ((y+dy)*w+x+dx)*4;
    return Math.abs(data[a]-data[b])+Math.abs(data[a+1]-data[b+1])+Math.abs(data[a+2]-data[b+2]);
  }
  function side(cross, length, vertical, reverse) {
    const points = [];
    for (let p=Math.round(cross*.3);p<cross*.7;p+=2) {
      const samples = [];
      for (let q=Math.round(length*.06);q<length*.37;q++) {
        const k = reverse ? length-1-q : q;
        const magnitude = vertical ? edge(k,p,2,0) : edge(p,k,0,2);
        samples.push([k,magnitude]);
      }
      const maximum = Math.max(...samples.map(([,value]) => value));
      const threshold = Math.max(112,maximum*.34);
      const peak = samples.find(([,value],i) => i>0 && i<samples.length-1 &&
        value>=threshold && value>=samples[i-1][1] && value>=samples[i+1][1]);
      if (peak) points.push([p,peak[0]]);
    }
    return fit(points);
  }
  const sides = [side(h,w,true,false),side(h,w,true,true),side(w,h,false,false),side(w,h,false,true)];
  if (sides.some(line => !line)) return null;
  function intersect([a,b],[c,d]) {
    const x=(a*d+b)/(1-a*c);
    return [x/w,(c*x+d)/h];
  }
  const [l,r,t,b]=sides;
  const points=[intersect(l,t),intersect(r,t),intersect(r,b),intersect(l,b)];
  if (points.some(point => point.some(value => value<0 || value>1))) return null;
  return points;
}

export function cropCover(source, corners) {
  const {width:w,height:h}=source;
  const [a,b,c,d]=corners.map(([x,y]) => [x*w,y*h]);
  const distance=(p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);
  const width=Math.max(2,Math.round((distance(a,b)+distance(d,c))/2));
  const height=Math.max(2,Math.round((distance(a,d)+distance(b,c))/2));
  const [dx1,dy1]=[b[0]-c[0],b[1]-c[1]];
  const [dx2,dy2]=[d[0]-c[0],d[1]-c[1]];
  const [sx,sy]=[a[0]-b[0]+c[0]-d[0],a[1]-b[1]+c[1]-d[1]];
  const det=dx1*dy2-dx2*dy1;
  if (Math.abs(det)<1) throw new Error("Bitte die Ecken in der Reihenfolge oben links bis unten links setzen.");
  const g=(sx*dy2-dx2*sy)/det, k=(dx1*sy-sx*dy1)/det;
  const out=document.createElement("canvas");
  out.width=Math.min(720,width);
  out.height=Math.max(2,Math.round(height*out.width/width));
  const input=source.getContext("2d").getImageData(0,0,w,h).data;
  const ctx=out.getContext("2d"), image=ctx.createImageData(out.width,out.height);
  for (let y=0;y<out.height;y++) {
    for (let x=0;x<out.width;x++) {
      const u=x/(out.width-1),v=y/(out.height-1), z=g*u+k*v+1;
      const px=Math.max(0,Math.min(w-1,Math.round(((b[0]*(1+g)-a[0])*u+(d[0]*(1+k)-a[0])*v+a[0])/z)));
      const py=Math.max(0,Math.min(h-1,Math.round(((b[1]*(1+g)-a[1])*u+(d[1]*(1+k)-a[1])*v+a[1])/z)));
      const index=(y*out.width+x)*4, from=(py*w+px)*4;
      image.data.set(input.subarray(from,from+4),index);
    }
  }
  ctx.putImageData(image,0,0);
  return out.toDataURL("image/jpeg",.83);
}

/** Extract valid ISBN-13 from OCR text; never trust arbitrary digit sequences. */
export function isbnFromPrintedText(text) {
  const candidates=String(text||'').match(/(?:ISBN(?:[-\s]*1[03])?\s*[:：]?\s*)?(?:97[89][\s-]*)?\d[\d\s-]{8,20}[\dXx]/gi)||[];
  for(const candidate of candidates){
    const raw=candidate.replace(/[^0-9X]/gi,'');
    let isbn=raw;
    if(/^\d{9}[\dX]$/i.test(raw)){
      const sum=[...raw.toUpperCase()].reduce((a,c,i)=>a+(c==='X'?10:Number(c))*(10-i),0);
      if(sum%11!==0)continue;
      const digits='978'+raw.slice(0,9);
      isbn=digits+((10-[...digits].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10)%10);
    }
    if(!/^(978|979)\d{10}$/.test(isbn))continue;
    if([...isbn].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10===0)return isbn;
  }
  return '';
}
