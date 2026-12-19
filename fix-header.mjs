import fs from 'fs';
const p = 'C:/Users/lucas/OneDrive/Desktop/sofisticada/loja sofisticada/Loja-Sofisticada/src/components/Header/Header.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);

// fix genderParam leftover
let i = lines.findIndex(l => l.includes('label: "Feminino"'));
if (i < 0) { console.error('Feminino not found'); process.exit(1); }
console.log('L' + (i + 1) + ' before:', JSON.stringify(lines[i]));
lines[i] = '  { label: "Feminino", path: "/catalogo?category=Vestuário", type: "link" as const },';

let j = lines.findIndex(l => l.includes('return categoryParam === item.categoria && !genderParam;'));
if (j >= 0) { lines[j] = '        return categoryParam === item.categoria && !currentParams.get("gender");'; console.log('fixed L' + (j+1)); }
else { console.error('genderParam ref NOT found'); }

// 2) navigation handler: gotoItem
i = lines.findIndex(l => l.includes('navigate(`/catalogo?category=Vestuário&gender=${item.genero}`)'));
if (i >= 0) {
  console.log('L' + (i + 1) + ' goto before:', JSON.stringify(lines[i]));
  lines[i] = '        navigate(item.path);';
} else console.log('goto handler: not found (maybe already uses path)');

// 3) active check
i = lines.findIndex(l => l.includes('categoryParam === "Vestuário" && genderParam === item.genero'));
if (i >= 0) {
  console.log('L' + (i + 1) + ' active before:', JSON.stringify(lines[i]));
  lines[i] = '        return item.path ? location.search === new URL(item.path, "http://x").search : false;';
} else console.log('active check: not found');

fs.writeFileSync(p, lines.join('\r\n'), 'utf8');
console.log('OK');
