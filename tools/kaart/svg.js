// SVG-paden van de kaartdata (M, l, z, ook m/L/h/v) naar ringen met absolute punten
exports.rings = function(d){
  const out = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0;
  const re = /([MmLlHhVvZz])|(-?\d*\.?\d+(?:e-?\d+)?)/g; let cmd = null, nums = [], m;
  const flush = () => {
    if(!cmd) return;
    const c = cmd, n = nums; nums = [];
    if(c === 'Z' || c === 'z'){ if(cur){ out.push(cur); cur = null; } x = sx; y = sy; return; }
    for(let i = 0; i < n.length || (c !== 'H' && c !== 'h' && c !== 'V' && c !== 'v' && i === 0 && false); ){
      if(c === 'M' || c === 'm'){ const nx = c === 'M' ? n[i] : x + n[i], ny = c === 'M' ? n[i+1] : y + n[i+1]; if(i === 0){ if(cur) out.push(cur); cur = [[nx, ny]]; sx = nx; sy = ny; } else cur.push([nx, ny]); x = nx; y = ny; i += 2; }
      else if(c === 'L' || c === 'l'){ x = c === 'L' ? n[i] : x + n[i]; y = c === 'L' ? n[i+1] : y + n[i+1]; cur.push([x, y]); i += 2; }
      else if(c === 'H' || c === 'h'){ x = c === 'H' ? n[i] : x + n[i]; cur.push([x, y]); i += 1; }
      else if(c === 'V' || c === 'v'){ y = c === 'V' ? n[i] : y + n[i]; cur.push([x, y]); i += 1; }
      else break;
    }
  };
  while((m = re.exec(d))){ if(m[1]){ flush(); cmd = m[1]; if(cmd === 'Z' || cmd === 'z') flush(); } else nums.push(parseFloat(m[2])); }
  flush(); if(cur) out.push(cur);
  return out;
};
