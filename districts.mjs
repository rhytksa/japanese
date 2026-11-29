export const districts = {
  home:{ label:'주거지', detail:'아침 출근과 저녁 귀가 수요가 많습니다.', ink:'#7c4a32', roof:'#cd805d' },
  office:{ label:'업무지구', detail:'아침에는 도착, 저녁에는 출발 수요가 많습니다.', ink:'#345b70', roof:'#79a9bd' },
  shop:{ label:'상업지구', detail:'오후와 저녁에 쇼핑 수요가 늘어납니다.', ink:'#814a64', roof:'#c785a5' },
  factory:{ label:'공장단지', detail:'이른 아침과 오후 교대 시간에 출퇴근 수요가 늘어납니다.', ink:'#685441', roof:'#c0a285' },
  tourist:{ label:'관광지구', detail:'낮 시간에 방문 수요가 집중됩니다.', ink:'#4e6840', roof:'#98b372' },
  park:{ label:'공원', detail:'낮 시간에 나들이 수요가 생깁니다.', ink:'#4e6840', roof:'#98b372' },
  college:{ label:'대학가', detail:'통학 시간에 도착 수요가 늘어납니다.', ink:'#595485', roof:'#a69ac2' },
  rail:{ label:'철도역', detail:'광역·장거리 열차와 연결되는 환승 거점입니다.', ink:'#3a5674', roof:'#759ac3' },
  bus:{ label:'버스터미널', detail:'시외버스와 시내버스를 갈아타는 교통 거점입니다.', ink:'#386353', roof:'#87ad91' },
  air:{ label:'공항', detail:'이른 아침부터 저녁까지 공항 이용객이 오갑니다.', ink:'#315c71', roof:'#75acbe' },
  port:{ label:'항구', detail:'이른 시간에 항만 근로자와 여객 수요가 생깁니다.', ink:'#335f73', roof:'#7ba5bd' },
  agency:{ ink:'#657669', roof:'#a6b5a3' },
  cityhall:{ ink:'#435b65', roof:'#a0b7bb' },
  fire:{ ink:'#903a2f', roof:'#d67b65' },
  hospital:{ ink:'#576d77', roof:'#afc8cb' },
  police:{ ink:'#354d72', roof:'#829bc0' },
  stadium:{ ink:'#38645d', roof:'#97bca3' },
  landmark:{ ink:'#51466d', roof:'#dfb66a' },
  amusement:{ ink:'#754d73', roof:'#bd88a0' },
  hub:{ label:'병원가', detail:'낮과 저녁에 방문객이 오갑니다.', ink:'#587265', roof:'#b8c9ad' }
};
const districtKinds = [
  'home','office','tourist','home','shop','office','college','factory','park','bus','home','port',
  'home','office','shop','hub','home','tourist','home','air','shop','factory','home','tourist',
  'rail','home','tourist','factory','home','tourist','home','shop','port','park'
];

export function districtOf(id,site) {
  const kind = site?.district ?? districtKinds[id] ?? 'home';
  return { kind,...districts[kind] };
}

export function districtTraffic(id,hour,site) {
  const kind = site?.district ?? districtKinds[id];
  if (kind === 'factory') return (hour >= 5 && hour <= 8) || (hour >= 15 && hour <= 18) ? 1.42 : .66;
  if (kind === 'tourist' || kind === 'park') return hour >= 10 && hour <= 17 ? 1.35 : .65;
  if (kind === 'shop') return hour >= 13 && hour <= 20 ? 1.28 : .73;
  if (kind === 'air') return hour >= 5 && hour <= 22 ? 1.22 : .78;
  if (kind === 'rail' || kind === 'bus') return (hour >= 6 && hour <= 10) || (hour >= 16 && hour <= 21) ? 1.25 : .9;
  if (kind === 'port') return hour >= 6 && hour <= 14 ? 1.32 : .74;
  return 1;
}

export function drawDistrict(ctx,x,y,kind,scale) {
  const { ink,roof } = districts[kind];
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  const rect = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); };
  function shape(points,color) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  function block(x,y,w,h) {
    rect(x,y,w,h,roof);
    shape([[x+w,y],[x+w+4,y-4],[x+w+4,y+h-4],[x+w,y+h]],ink);
    shape([[x,y],[x+4,y-4],[x+w+4,y-4],[x+w,y]],'#ede4cb');
    for (let row=y+4;row<y+h-3;row+=6) {
      for (let col=x+3;col<x+w-2;col+=6) rect(col,row,2.6,2.4,'#f6f3df');
    }
  }
  const tree = (x,y) => {
    rect(x-1,y,2,5,'#6b6348');
    ctx.beginPath();
    ctx.arc(x,y-2,4.5,0,2*Math.PI);
    ctx.fillStyle='#739668';
    ctx.fill();
  };
  ctx.beginPath();
  ctx.ellipse(0,7,20,7,0,0,2*Math.PI);
  ctx.fillStyle='#344b432b';
  ctx.fill();
  if (kind === 'home') {
    block(-15,-3,11,11); block(1,-12,12,19);
    shape([[-17,-3],[-10,-10],[-2,-3]],ink);
    tree(17,3);
  } else if (kind === 'shop') {
    block(-15,-7,28,15);
    rect(-16,-2,30,4,ink);
    for(let x=-15;x<13;x+=6) rect(x,-2,3,4,'#f4dfbd');
    rect(-2,3,4,6,ink);
  } else if (kind === 'factory') {
    rect(8,-15,5,20,ink); rect(8,-16,5,3,'#b36a52');
    rect(-16,-3,28,12,roof);
    shape([[-16,-3],[-8,-9],[-8,-3],[0,-9],[0,-3],[8,-9],[8,-3]],ink);
    rect(-12,1,18,3,'#f5dcad');
  } else if (kind === 'tourist' || kind === 'park') {
    tree(-13,1); tree(14,2);
    if (kind === 'park') { tree(-3,-5); tree(6,0); rect(-8,6,16,2,'#a89a70'); }
    else {
      rect(-9,-2,18,10,roof); rect(-4,1,8,7,ink);
      shape([[-12,-2],[0,-13],[12,-2]],ink); rect(-12,8,24,2,'#c0a783');
    }
  } else if (kind === 'cityhall' || kind === 'agency') {
    rect(-15,4,30,4,ink);
    rect(-12,-3,24,7,roof);
    for (let col=-9;col<=9;col+=6) rect(col,-4,2,8,'#f5efe0');
    shape([[-15,-4],[0,-13],[15,-4]],ink);
    if (kind === 'cityhall') { rect(-1,-19,2,7,ink); rect(1,-19,7,4,'#cf7059'); }
  } else if (kind === 'fire') {
    block(-15,-6,27,13);
    rect(-12,1,9,6,ink); rect(2,1,8,6,ink);
    rect(10,-14,4,13,ink);
    rect(-13,4,8,3,'#f7d16f');
  } else if (kind === 'hospital' || kind === 'police') {
    block(-15,-9,27,16);
    rect(-5,-11,10,10,'#f5efe0');
    if (kind === 'hospital') {
      rect(-1,-10,2,8,'#a94c45'); rect(-4,-7,8,2,'#a94c45');
    } else {
      shape([[-4,-10],[4,-10],[3,-5],[0,-2],[-3,-5]],ink);
    }
  } else if (kind === 'stadium') {
    for (const [y,rx,ry,color] of [[4,19,8,ink],[-1,19,8,roof],[-1,13,5,'#628969']]) {
      ctx.beginPath(); ctx.ellipse(0,y,rx,ry,0,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
    }
    rect(-.5,-5,1,8,'#f6f3df');
  } else if (kind === 'landmark') {
    block(-18,2,32,8);
    shape([[-8,2],[-4,-21],[4,-21],[8,2]],ink);
    shape([[-4,2],[-1,-21],[3,-21],[4,2]],roof);
    ctx.beginPath();
    ctx.ellipse(0,-22,13,7,0,0,Math.PI*2);
    ctx.fillStyle=roof; ctx.fill();
    rect(-11,-23,22,2,'#fff0b3');
    rect(-.8,-33,1.6,6,ink);
    shape([[0,-38],[2,-34],[6,-33],[2,-32],[0,-29],[-2,-32],[-6,-33],[-2,-34]],roof);
    tree(-16,-1); tree(15,3);
  } else if (kind === 'amusement') {
    ctx.strokeStyle=ink; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(1,-3,10,0,2*Math.PI); ctx.stroke();
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      ctx.beginPath(); ctx.moveTo(1,-3); ctx.lineTo(1+10*Math.cos(a),-3+10*Math.sin(a)); ctx.stroke();
      rect(10*Math.cos(a),-5+10*Math.sin(a),3,3,roof);
    }
    shape([[-5,8],[1,-3],[7,8]],ink);
    tree(-14,4); tree(15,4);
  } else if (kind === 'air') {
    rect(-17,0,34,8,ink);
    for(let x=-15;x<17;x+=7) rect(x,3,4,1.5,'#f8edb9');
    shape([[-13,-6],[-4,-6],[3,-14],[6,-14],[3,-6],[13,-5],[15,-3],[3,-3],[7,0],[3,0],[-4,-3],[-13,-3]],roof);
  } else if (kind === 'port') {
    rect(-18,-1,36,11,'#94c5d0'); rect(-15,-7,30,3,ink);
    rect(4,-15,2,11,ink); rect(4,-15,9,2,ink);
    shape([[-12,1],[11,1],[6,7],[-8,7]],ink);
    rect(-7,-3,9,4,roof);
  } else if (kind === 'rail') {
    rect(-17,5,34,2,ink); rect(-17,9,34,1,ink);
    block(-13,-5,24,10); rect(-10,-3,18,3,'#e6eee5');
  } else if (kind === 'bus') {
    block(-14,-11,23,14);
    rect(-12,2,27,6,ink); rect(-11,-1,22,4,roof);
    rect(-8,0,3,2,'#f9efcc'); rect(-2,0,3,2,'#f9efcc'); rect(5,0,3,2,'#f9efcc');
    rect(-9,8,4,2,ink); rect(8,8,4,2,ink);
  } else {
    block(-13,-7,11,15); block(1,-14,12,22);
  }
  ctx.restore();
}
