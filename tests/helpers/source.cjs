const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root, 'public', name), 'utf8');

// Resolve the actual script tags so integration tests exercise the same
// controller definitions and order as the shipped pages.
function scriptsBefore(page, target) {
  const tags = [...read(page).matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g)];
  const names = tags.map(match => match[1]);
  const index = names.indexOf(target);
  if (index < 0) throw Error(`${target} is missing from ${page}`);
  return names.slice(0, index).filter(name => !['design-templates.js', 'city-map.js', 'city-rules.js', 'building-assets.js'].includes(name)).map(read).join('\n');
}

exports.appSource = () => scriptsBefore('index.html', 'app.js') + '\n' + read('app.js').replace(/render\(\);\s*loadSave\(\);\s*\}\)\(\);\s*$/, 'render();loadSave();\n})();');
// Retain the markup for CSS assertions while supporting the external engine.
exports.citySource = () => read('city.html') + '\n' + read('city.js');
exports.cityControllers = () => scriptsBefore('city.html', 'city.js');
exports.cityParts = (includeControls = false) => {
  const engine = read('city.js');
  const locate = pattern => {
    const match = pattern.exec(engine);
    if (!match) throw Error(`Missing engine boundary: ${pattern}`);
    return match.index;
  };
  const completion = locate(/function completeStudyBlock\(\)/);
  const api = locate(/\bconst game\s*=/);
  return {
    source: scriptsBefore('city.html', 'city.js') + '\n' + engine.slice(locate(/\bconst N\s*=/), includeControls ? locate(/document\.addEventListener\('keydown'/) : locate(/\bconst controls\s*=/)),
    completion: engine.slice(completion, api),
    game: engine.slice(api, locate(/window\.studyCity\s*=\s*game/))
  };
};
