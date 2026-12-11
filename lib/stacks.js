export const stacks = [
  {id:"vanilla",name:"原生 Web",glyph:"</>"},
  {id:"react",name:"React",glyph:"Re"},
  {id:"vue",name:"Vue",glyph:"V"},
  {id:"svelte",name:"Svelte",glyph:"Sv"},
  {id:"solid",name:"Solid",glyph:"So"},
  {id:"preact",name:"Preact",glyph:"Pr"},
  {id:"unspecified",name:"未标注",glyph:"···"},
];
export function stackCatalog(items) {
  const ui=items.filter(r=>r.section==="ui");
  return stacks.map(stack=>({...stack,count:ui.filter(r=>r.stack===stack.id).length}))
    .filter(s=>s.count > 0);
}
