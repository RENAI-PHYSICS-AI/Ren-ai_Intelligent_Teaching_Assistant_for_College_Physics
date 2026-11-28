// One explicitly reviewed display-only entity repair. Do not generalize this
// into HTML decoding of other lesson content or alter the Markdown sources.
export const captionDisplayFix=Object.freeze({
  course:'大学物理1',lessonNo:14,page:21,blockId:'text-08',kind:'caption',
  beforeText:'r&lt;R时只包围I·r²/R²；在r=1.0 cm处B=2.0×10⁻⁵ T。',
  afterText:'r<R时只包围I·r²/R²；在r=1.0 cm处B=2.0×10⁻⁵ T。'
});
export const isCaptionLesson=a=>a.course===captionDisplayFix.course&&a.lessonNo===captionDisplayFix.lessonNo;
export const escapeCaptionHtml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function correctedCaptionBlock(block){
  const f=captionDisplayFix;
  if(block.id!==f.blockId||block.kind!==f.kind||block.sourceText!==f.beforeText||block.text!==f.beforeText||block.sourceLines?.length!==1||block.sourceLines[0]!==f.beforeText||block.richText?.length!==1||block.richText[0].text!==f.beforeText||block.lineBreakOffsets?.length!==0)throw new Error('Caption baseline does not match the single approved display repair');
  const next=structuredClone(block);next.sourceText=f.afterText;next.text=f.afterText;next.sourceLines=[f.afterText];next.richText[0].text=f.afterText;return next;
}
export function correctedCaptionHtml(html){
  const f=captionDisplayFix,section=new RegExp(`(<section\\b[^>]*\\bdata-slide="${f.page}"[^>]*>)([\\s\\S]*?)(</section>)`);
  const before=`<figcaption><span>${escapeCaptionHtml(f.beforeText)}</span></figcaption>`,after=`<figcaption><span>${escapeCaptionHtml(f.afterText)}</span></figcaption>`;
  let changed=false;const next=html.replace(section,(_,open,body,close)=>{if(body.split(before).length-1!==1)throw new Error('Expected exactly one approved caption node on the approved page');changed=true;return open+body.replace(before,after)+close;});
  if(!changed)throw new Error('Approved caption slide section not found');return next;
}
