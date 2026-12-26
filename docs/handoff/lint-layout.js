#!/usr/bin/env node
// FamilyFlix layout lint. Run:  node lint-layout.js [folder]
// One page column, defined once (prim.PageColumn + --page-* tokens). This fails the build when a
// page picks its own width, centering or hero padding instead of using it.
//
// Rules
//  L1  No `max-width` of 700px or more outside prim.PageColumn (use <prim.PageColumn>).
//  L2  No centering with `margin: 0 auto` outside prim.PageColumn.
//  L3  No literal `130px` top padding (use --page-pad-hero through PageColumn hero).
//  L4  Dialog widths use var(--modal-w), not a literal px width of 560 to 900.
//  L5  tokens.css must define --page-w, --page-pad, --page-pad-hero, --page-head-gap, --modal-w, --back-size
//      and the stable scrollbar gutter rule.
// A line can opt out with a trailing  layout-ok: <reason>  comment (kept rare, reviewed in PRs).
const fs = require('fs'),
  path = require('path');
const dir = process.argv[2] || __dirname;
const out = [];
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.dc.html') && f !== 'prim.PageColumn.dc.html');
for (const f of files) {
  fs.readFileSync(path.join(dir, f), 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/layout-ok/.test(line)) return;
      const at = (rule) =>
        out.push(`${f}:${i + 1}  ${rule}  ${line.trim().slice(0, 90)}`);
      let m;
      const mw = /max-?[wW]idth\s*:\s*'?(\d+)px/g;
      while ((m = mw.exec(line)))
        if (+m[1] >= 700) at('L1 page width must come from prim.PageColumn');
      if (/margin\s*:\s*'?0 auto'?\s*[;'"}]/.test(line))
        at('L2 centered column must be prim.PageColumn');
      if (/padding[A-Za-z-]*\s*:\s*'?130px/.test(line))
        at('L3 hero top padding must come from --page-pad-hero');
      const w = /(?<![-\w])width\s*:\s*'?(\d+)px/g;
      while ((m = w.exec(line)))
        if (+m[1] >= 560 && +m[1] <= 900)
          at('L4 dialog width must be var(--modal-w)');
    });
}
const tp = path.join(dir, 'tokens.css');
if (fs.existsSync(tp)) {
  const t = fs.readFileSync(tp, 'utf8');
  for (const k of [
    '--page-w',
    '--page-pad',
    '--page-pad-hero',
    '--page-head-gap',
    '--modal-w',
    '--back-size',
    'scrollbar-gutter: stable',
  ])
    if (!t.includes(k)) out.push(`tokens.css  L5 missing ${k}`);
}
if (out.length) {
  console.error(out.join('\n') + `\n\n${out.length} layout problem(s).`);
  process.exit(1);
}
console.log(`Layout OK (${files.length} components checked).`);
