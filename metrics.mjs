import { fmt } from './views.mjs?v=38';

export const metricLabels = {
  satisfaction:['만족도','점','satisfaction'],
  cash:['자금','만 원','cash'],
  net:['시간당 손익','만 원','net'],
  riders:['누적 승객','명','today-riders'],
  load:['최고 혼잡도','%','load'],
  score:['운영점수','점','score'],
  share:['분담률','%','share']
};

export function drawMetric(canvas,points,key) {
  const ctx=canvas.getContext('2d');
  const values=points.map(point=>point[key]);
  const min=Math.min(...values);
  const max=Math.max(...values);
  const low=min===max ? min-1 : min;
  const high=min===max ? max+1 : max;
  const first=points[0].hour;
  const last=points.at(-1).hour;
  const left=103, right=canvas.width-19, top=18, bottom=canvas.height-38;
  const x=hour=>first===last ? (left+right)/2 : left+(hour-first)/(last-first)*(right-left);
  const y=value=>bottom-(value-low)/(high-low)*(bottom-top);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.font='19px system-ui, sans-serif';
  ctx.textAlign='right';
  ctx.textBaseline='middle';
  ctx.fillStyle='#36594e';
  ctx.strokeStyle='#cedad1';
  ctx.lineWidth=1;
  for (const ratio of [0,.5,1]) {
    const level=low+(high-low)*ratio;
    const at=y(level);
    ctx.beginPath();
    ctx.moveTo(left,at);
    ctx.lineTo(right,at);
    ctx.stroke();
    ctx.fillText(fmt(level),left-8,at,90);
  }
  ctx.beginPath();
  points.forEach((point,index)=>{
    if (index===0) ctx.moveTo(x(point.hour),y(point[key]));
    else ctx.lineTo(x(point.hour),y(point[key]));
  });
  ctx.strokeStyle='#176654';
  ctx.lineWidth=4;
  ctx.stroke();
  ctx.fillStyle='#176654';
  ctx.beginPath();
  ctx.arc(x(last),y(values.at(-1)),5,0,2*Math.PI);
  ctx.fill();
  ctx.fillStyle='#36594e';
  const day = hour=>Math.floor(hour/24)+1+'일차 '+String(hour%24).padStart(2,'0')+':00';
  ctx.textAlign='left';
  ctx.fillText(day(first),left,bottom+23);
  if (first!==last) {
    ctx.textAlign='right';
    ctx.fillText(day(last),right,bottom+23);
  }
}
