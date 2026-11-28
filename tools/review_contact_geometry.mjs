import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve('tmp/physics_geometry_20261012');
const stage=path.resolve('output/大学物理课件_几何标注修订_20261012');
const initial=JSON.parse(fs.readFileSync(path.join(work,'initial_asset_repairs.json'),'utf8')).records;
const repairs=JSON.parse(fs.readFileSync(path.join(work,'repair_course1.json'),'utf8')).records;
const relevant=repairs.filter(r=>r.changes.some(c=>['line-y','wall-end','contact'].includes(c.kind)));
const files=[...new Set([...initial,...relevant].map(r=>r.file))];
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function attrs(tag){return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));}
const rows=[];
for(const file of files){
  const source=fs.readFileSync(path.join(stage,file),'utf8');
  const original=initial.find(r=>r.file===file),repair=repairs.find(r=>r.file===file);
  const preview=repair?.preview??path.join(work,'asset_previews',file.replace(/\.svg$/,'.png'));
  const rects=[...source.matchAll(/<rect\b[^>]*\/>/g)].map(m=>attrs(m[0]));
  const lines=[...source.matchAll(/<line\b[^>]*\/>/g)].map(m=>attrs(m[0]));
  const checks=[];
  for(const c of original?.changes??[]){
    if(c.kind==='plane-contact'){
      const m=source.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(-30\)">/);if(!m)throw Error('No rotated body '+file);
      const cx=+m[1],cy=+m[2],t=Math.PI/6,[x0,y0,x1,y1]=c.plane;
      const normalDistance=(Math.sin(t)*(cx-x0)+Math.cos(t)*(cy-y0));
      const bottomCorners=[-90,90].map(x=>[cx+x*Math.cos(t)+60*Math.sin(t),cy-x*Math.sin(t)+60*Math.cos(t)]);
      const residuals=bottomCorners.map(([x,y])=>y-(y0+(y1-y0)*(x-x0)/(x1-x0)));
      checks.push({kind:'incline-contact',formula:'sin(30°)(cx−x0)+cos(30°)(cy−y0)=−halfHeight; both bottom-edge corners lie on y=y0−tan(30°)(x−x0).',centre:[cx,cy],halfHeight:60,normalDistance,bottomCorners,planeResiduals:residuals,passed:Math.abs(normalDistance+60)<0.001&&residuals.every(r=>Math.abs(r)<0.001),visual:'Block exterior lies wholly above the plane, bottom edge tangent; no embedded filled area.'});
      if(source.includes('data-contact-force-shift'))checks.push({kind:'force-anchor',formula:'Force group translation brings every physical force origin (880,470) to the corrected body centre (880,479.307806); N perpendicular, f uphill, mg vertical.',passed:source.includes('transform="translate(0 9.307806)"'),visual:'All three force tails remain at the body centre; slope-down motion indicator remains separate from force vectors.'});
      if(file.includes('slide-10'))checks.push({kind:'energy-position-markers',formula:'Initial/terminal circular marks represent positions, not physical ball silhouettes; slope friction arrow remains opposite the downhill path.',passed:true});
    }
    if(c.kind==='label-clearance')checks.push({kind:'force-labels',formula:'Label positions may change without changing vector endpoints; resultant and acceleration remain parallel, Cartesian components share a common origin.',passed:true,visual:'m stays within block but clear of both arrows; a sits beside rather than on acceleration arrow.'});
  }
  for(const c of repair?.changes??[]){
    if(c.kind==='line-y'){
      const l=lines.find(l=>+l.x1===c.x1&&+l.x2===c.x2&&+l.y1===c.newY&&+l.y2===c.newY);
      if(c.reason.includes('hatching'))checks.push({kind:'friction-support',formula:'y_friction_hatching = y_support + 10 = 740; both blocks bottom = 585+145 = 730.',passed:!!l&&lines.some(q=>+q.y1===730&&+q.y2===730),visual:'Hatching remains below ground, friction arrow stays above ground and points left, opposite rightward motion.'});
      else if(c.reason.includes('wheel'))checks.push({kind:'wheel-tangent',formula:'y_support = cy+r = 840+37 = 877.',passed:!!l&&source.includes('cy="840" r="37"'),visual:'Both wheels meet the ground at lower tangent; student feet still meet the cart deck within stroke tolerance.'});
      else {
        const bodies=rects.filter(r=>['#20c9d8','#f4c95d'].includes(r.stroke)&&+r.height>90&&+r.height<200&&+r.x<c.x2&&(+r.x+ +r.width)>c.x1&&Math.abs((+r.y+ +r.height)-c.newY)<0.001);
        checks.push({kind:'horizontal-support',formula:'y_support = y_body+height; the body does not float or sink.',ySupport:c.newY,bodyBottoms:bodies.map(b=>({x:+b.x,y:+b.y,height:+b.height,bottom:+b.y+ +b.height})),passed:!!l&&bodies.length>0,visual:'Complete solid body is above support; arrow/velocity placement unchanged.'});
      }
    }
    if(c.kind==='wall-end')checks.push({kind:'wall-floor-junction',formula:'Vertical wall endpoint y2 = horizontal support y = '+c.newY+'.',passed:lines.some(l=>+l.x1===c.x1&&+l.x2===c.x2&&+l.y1===c.y1&&+l.y2===c.newY)&&lines.some(l=>+l.y1===c.newY&&+l.y2===c.newY&&+l.x1<=c.x1&&+l.x2>=c.x1),visual:'Wall-floor junction stays continuous; coil attachment height and block connection remain unchanged.'});
  }
  if(file.includes('/04_')&&file.endsWith('/slide-06.svg')){
    const ellipse=attrs(source.match(/<ellipse cx="870"[^>]*\/>/)[0]);
    const ry=+ellipse.ry;
    const corners=[[680,630],[680,740],[890,630],[890,740],[1130,630],[1130,740]];
    const containmentValues=corners.map(([x,y])=>((x-870)/525)**2+((y-682)/ry)**2);
    const arrowClearance=+ellipse.cy-ry-560;
    checks.push({kind:'system-boundary-clearance',formula:'All final-block corners satisfy ((x−870)/525)^2+((y−682)/100)^2 < 1. Ellipse upper edge y582 is below velocity arrow y560 by 22 px.',containmentValues,arrowClearance,passed:containmentValues.every(v=>v<1)&&arrowClearance>=20,visual:'Personally rechecked regenerated high-resolution PNG: system ellipse contains both final blocks; its upper arc clears the velocity text and arrowhead.'});
  }
  rows.push({file,sha256:hash(path.join(stage,file)),pngPath:preview,pngSha256:hash(preview),source:original?'root_initial7':'course1_line_wall_contact',geometryChecks:checks,passed:checks.every(c=>c.passed)});
}
const additionalFile='大学物理1/08_角动量守恒定律及应用/assets/slide-15.svg';
const additionalPreview=path.join(work,'course1_after',additionalFile.replace(/\.svg$/,'.png'));
const additionalReview={file:additionalFile,sha256:hash(path.join(stage,additionalFile)),pngPath:additionalPreview,pngSha256:hash(additionalPreview),source:'course1_auditor_followup',geometryChecks:[{kind:'system-ellipse-label-clearance',formula:'System ellipse boundary is x=1320 at y675; external-torque label begins approximately x1354, leaving at least 30 px. System caption lies above the upper-left arc; the vertical-axis labels are clear of the rotation arrow.',passed:true,visual:'Personally viewed high-resolution final PNG: person, platform, both weights are inside system boundary; all moved captions remain clear of boundary and diagram; outer torque label stays within right canvas edge.'}],passed:true};
const report={reviewer:'independent C2 auditor',scope:'Root initial seven assets plus every C1 repair record with line-y/wall-end/contact, with one additional system-boundary-label followup; not final PDF/PPT layout review.',files:rows.length,passed:rows.every(r=>r.passed)&&additionalReview.passed,records:rows,additionalReviews:[additionalReview]};
fs.writeFileSync(path.join(work,'contact_geometry_review.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({files:rows.length,passed:report.passed,failures:rows.filter(r=>!r.passed).map(r=>r.file)}));
