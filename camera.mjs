import { worldBounds,worldCenters } from './world.mjs?v=26';

const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
export function createCamera() {
  let width=1,height=1;
  let zoom=1;
  let x=150,y=50;
  let bounds=worldBounds;
  let fitting=false;
  const scale = () => Math.min(width/88,height/92)*zoom;
  const fitZoom = () => Math.min(width/(bounds.right-bounds.left),height/(bounds.bottom-bounds.top))/Math.min(width/88,height/92);
  const size = () => ({ min:Math.min(.65,fitZoom()),max:2.7 });
  function contain() {
    const marginX=width/2/scale(),marginY=height/2/scale();
    const bound = (value,lower,upper,margin) => lower+margin >= upper-margin ?
      (lower+upper)/2 : clamp(value,lower+margin,upper-margin);
    x=bound(x,bounds.left,bounds.right,marginX);
    y=bound(y,bounds.top,bounds.bottom,marginY);
  }
  function fit() {
    x=(bounds.left+bounds.right)/2;
    y=(bounds.top+bounds.bottom)/2;
    zoom=fitZoom();
    contain();
  }
  return {
    project:(wx,wy) => [width/2+(wx-x)*scale(),height/2+(wy-y)*scale()],
    setBounds:(next) => {
      const changed = next.left!==bounds.left || next.right!==bounds.right || next.top!==bounds.top || next.bottom!==bounds.bottom;
      bounds=next;
      if (fitting && changed) fit();
      else contain();
    },
    visible:() => ({ left:x-width/(2*scale()),right:x+width/(2*scale()),top:y-height/(2*scale()),bottom:y+height/(2*scale()) }),
    resize:(w,h) => { width=w; height=h; if (fitting) fit(); else contain(); },
    pan:(dx,dy) => { fitting=false; x-=dx/scale(); y-=dy/scale(); contain(); },
    zoomBy:(factor,mx=width/2,my=height/2) => {
      fitting=false;
      const wx=x+(mx-width/2)/scale(),wy=y+(my-height/2)/scale();
      const {min,max}=size();
      zoom=clamp(zoom*factor,min,max);
      x=wx-(mx-width/2)/scale(); y=wy-(my-height/2)/scale();
      contain();
    },
    focus:(region) => { fitting=false; [x,y]=worldCenters[region]; zoom=1; contain(); },
    focusPoint:(point) => { fitting=false; x=point.x; y=point.y; zoom=Math.max(zoom,1.15); contain(); },
    fit:() => { fitting=true; fit(); },
    isOverview:()=>zoom<.60,
    pixels:scale
  };
}
