// Decorative atmosphere only; the app and its real recorded screen remain unchanged.
const positions=[
 [4,12,150,11],[91,19,242,16],[73,4,75,12],[12,79,235,18],[97,74,112,13],
 [46,14,38,9],[60,77,100,15],[28,92,55,12],[83,89,30,10],
 [4,49,42,13],[98,38,44,12],[40,3,18,11]
];
const starPositions=[[11,22],[81,12],[95,48],[18,88],[65,9],[3,67],[76,82],[37,94]];
export function fairyScene(theme,index=0,size='chapter'){
 if(theme!=='a'&&theme!=='b')return '';
 const flip=index%2===1;
 const bubbles=positions.slice(0,size==='hero'?12:10).map(([x,y,d,t],i)=>{
  const xx=flip?100-x:x, yy=(y+(index%4)*5)%100;
  return '<span class="fairy-bubble" style="--x:'+xx+'%;--y:'+yy+'%;--diam:'+d+'px;--speed:'+t+'s;--delay:-'+((i*3+index)%13)+'s;--drift:'+(i%2?'-27px':'31px')+';--rise:-'+(15+i%4*10)+'px"></span>';
 }).join('');
 const stars=starPositions.map(([x,y],i)=>'<span class="fairy-spark" style="--x:'+(flip?100-x:x)+'%;--y:'+y+'%;--delay:-'+i/2+'s;--spark:'+(i%3===0?'12px':'6px')+'"></span>').join('');
 return '<div class="fairy-world fairy-'+size+'" aria-hidden="true"><div class="fairy-haze"></div><div class="fairy-ribbon"></div>'+bubbles+stars+'</div>';
}
