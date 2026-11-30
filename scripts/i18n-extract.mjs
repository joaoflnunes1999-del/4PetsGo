// Lists the French interface strings of src/ (literals, JSX text, template literals as "{0}" patterns).
// Usage: node scripts/i18n-extract.mjs > strings.json
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import traverseMod from '@babel/traverse';

const traverse = traverseMod.default ?? traverseMod;
const SKIP_PROPS = new Set(['testID', 'key', 'pathname', 'name', 'source', 'href', 'contentFit', 'contentPosition', 'variant', 'color', 'tone', 'icon', 'behavior', 'keyboardType', 'autoComplete', 'textContentType', 'autoCapitalize', 'accessibilityRole', 'returnKeyType', 'mode', 'presentation', 'animation', 'pointerEvents', 'decelerationRate', 'size', 'align', 'resizeMode', 'type', 'id', 'style']);
const looksFrench = (s) => /[A-Za-zÀ-ÿ]{2}/.test(s) && (/[À-ÿ’]/.test(s) || /\s/.test(s.trim()) || /^[A-ZÀ-Ý]/.test(s.trim()));
const cleanJsx = (raw) => {
  const lines = raw.split(/\r\n|\n|\r/);
  return lines
    .map((l, i) => {
      let x = l.replace(/\t/g, ' ');
      if (i !== 0) x = x.replace(/^[ ]+/, '');
      if (i !== lines.length - 1) x = x.replace(/[ ]+$/, '');
      return x;
    })
    .filter((x, i) => x !== '' || i === 0 || i === lines.length - 1)
    .join(' ');
};
const out = new Map();
const add = (s, file) => {
  const k = s.trim();
  if (!k || !looksFrench(k)) return;
  if (!out.has(k)) out.set(k, new Set());
  out.get(k).add(file);
};
const files = [];
const walk = (d) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (f !== '__tests__' && f !== 'i18n') walk(p); }
    else if (/\.tsx?$/.test(f) && !f.endsWith('.d.ts')) files.push(p);
  }
};
walk('src');
for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  traverse(ast, {
    ImportDeclaration(p) { p.skip(); },
    ExportNamedDeclaration(p) { if (p.node.source) p.skip(); },
    CallExpression(p) {
      const c = p.node.callee;
      if (c.type === 'Identifier' && ['require', 'it', 'describe'].includes(c.name)) p.skip();
      if (c.type === 'MemberExpression' && c.property.name === 'push' && c.object.name === 'router') p.skip();
    },
    JSXAttribute(p) { if (SKIP_PROPS.has(p.node.name.name)) p.skip(); },
    ObjectProperty(p) { if (p.node.key.type === 'Identifier' && SKIP_PROPS.has(p.node.key.name) && p.node.key.name !== 'name') p.skip(); },
    TSLiteralType(p) { p.skip(); },
    JSXElement(p) {
      // Mixed children (text + expressions) are joined at runtime by Text: record the whole sentence as a pattern.
      const kids = p.node.children.filter((k) => !(k.type === 'JSXText' && cleanJsx(k.value).trim() === ''));
      if (kids.length > 1 && kids.some((k) => k.type === 'JSXText') && kids.every((k) => k.type === 'JSXText' || (k.type === 'JSXExpressionContainer' && k.expression.type !== 'JSXEmptyExpression'))) {
        let n = 0;
        const s = p.node.children.map((k) => (k.type === 'JSXText' ? cleanJsx(k.value) : k.type === 'JSXExpressionContainer' ? (k.expression.type === 'StringLiteral' ? k.expression.value : `{${n++}}`) : '')).join('');
        add(s, file);
      }
    },
    JSXText(p) { add(cleanJsx(p.node.value), file); },
    StringLiteral(p) {
      if (p.parent.type === 'ObjectProperty' && p.parent.key === p.node) return;
      add(p.node.value, file);
    },
    TemplateLiteral(p) {
      if (p.parent.type === 'TaggedTemplateExpression') return;
      const s = p.node.quasis.map((q, i) => q.value.cooked + (i < p.node.expressions.length ? `{${i}}` : '')).join('');
      add(s, file);
    },
  });
}
const res = [...out.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, f]) => ({ k, f: [...f].map((x) => x.replace(/^src\//, '')).slice(0, 2) }));
process.stdout.write(JSON.stringify(res, null, 0));
