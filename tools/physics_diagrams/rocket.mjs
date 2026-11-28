import { Diagram, P } from './common.mjs';

export function rocketDiagram() {
  const d = new Diagram('火箭喷气与系统动量', '选定同一时刻的火箭与喷出燃气作为系统');
  d.ellipse(820, 547, 655, 282, {stroke:P.gold,width:4,dash:'16 12'});
  d.text(850, 311, '系统边界', {color:P.gold,anchor:'middle',size:44});
  d.rect(518, 448, 565, 172, {fill:P.panel,stroke:P.cyan,width:6});
  d.path('M1083 448 Q1210 480 1260 534 Q1210 590 1083 620 Z', {fill:P.panel,stroke:P.cyan,width:6});
  d.path('M620 448 L735 384 L793 448 M620 620 L735 684 L793 620', {fill:P.panel,stroke:P.cyan,width:6});
  d.rect(475, 473, 43, 122, {fill:P.bg,stroke:P.cyan,width:6});
  d.text(860, 549, 'm', {anchor:'middle',size:72});
  d.text(900, 733, '火箭', {anchor:'middle',size:48});
  for(let i=0;i<9;i++) {
    const x=240+(i%3)*72, y=463+Math.floor(i/3)*66;
    d.circle(x,y,9+((i*7)%8),{fill:P.gold,stroke:P.gold,width:1});
  }
  d.text(330, 385, '喷出燃气 dm', {anchor:'middle',size:44,color:P.gold});
  d.arrow(406,696,200,696,{color:P.gold,width:7});
  d.text(308,763,'u：向后',{anchor:'middle',size:44,color:P.gold});
  d.arrow(1200,390,1430,390,{color:P.cyan,width:7});
  d.text(1300,347,'v：向前',{anchor:'middle',size:44,color:P.cyan});
  d.arrow(190,905,1490,905,{color:P.muted,width:4});
  d.text(1490,966,'x',{anchor:'end',size:44,color:P.muted});
  d.text(795,971,'气体与火箭的速度均相对同一参考系',{anchor:'middle',size:41,color:P.muted});
  d.text(800,1060,'沿 x 方向：外力冲量可忽略时，系统总动量守恒',{anchor:'middle',size:42,color:P.gold});
  return d.finish();
}
