const fs = require('fs');
const p = 'components/login-view.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
// find the Card line
let idx = lines.findIndex(l => l.includes('border border-white/20 bg-white/10 py-6 text-white'));
console.log('idx', idx);
lines[idx] = '          <Card className="relative gap-6 py-6 shadow-lg sm:py-8 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">';
const bar = [
  '            <div',
  '              className={`absolute top-0 right-0 left-0 h-1.5 transition-all duration-700 bg-gradient-to-r ${isModerator',
  "                ? 'from-blue-600 via-indigo-600 to-sky-500'",
  "                : 'from-emerald-500 via-emerald-600 to-teal-500'",
  '                }`}',
  '            />',
  '',
];
lines.splice(idx + 1, 0, ...bar);
fs.writeFileSync(p, lines.join('\n'), 'utf8');
console.log('done');