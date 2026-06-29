const fs = require('fs');
const path = require('path');

const DIRECTORIES = [
  path.join(__dirname, 'src/features'),
  path.join(__dirname, 'src/pages'),
  path.join(__dirname, 'src/components'),
  path.join(__dirname, 'src/theme')
];

const REPLACEMENTS = [
  // Backgrounds and cards
  { regex: /"#204491"/g, replacement: '"#1E293B"' }, // main card bg dark
  { regex: /"#21327C"/g, replacement: '"#334155"' }, // borders/hover dark
  { regex: /"#111827"/g, replacement: '"#0F172A"' }, // deep background dark
  { regex: /"#0B1120"/g, replacement: '"#0F172A"' }, // alternative deep background
  
  // Text and accents
  { regex: /"#D1E0F0"/g, replacement: '"#F8FAFC"' }, // light text dark
  { regex: /"#F0F6FF"/g, replacement: '"#F8FAFC"' },
  { regex: /"#475569"\)/g, replacement: '"#94A3B8")' }, // muted text dark
  { regex: /"#64748b"\)/g, replacement: '"#94A3B8")' }
];

function processDirectory(dir) {
  if (!fs.existsSync(dir)) return;
  
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      
      for (const { regex, replacement } of REPLACEMENTS) {
        content = content.replace(regex, replacement);
      }
      
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated: ${fullPath}`);
      }
    }
  }
}

for (const dir of DIRECTORIES) {
  processDirectory(dir);
}

console.log("Done updating color palettes!");
