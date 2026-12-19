'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Resolve the route as a reader does, including links inside selected procedures.
function routedSources(text, plugin) {
  const [header, ...sections] = text.trimEnd().split(/^File: /m);
  const root = plugin.split(path.sep).join('/');
  assert.equal(header.split('\n')[0], 'Plugin root: ' + root);
  assert.equal(text.split(root).length, 2, 'one installed root');
  assert.match(header, /files.*relative to .*root.*links.*relative to .*file/i);
  assert.ok(sections.length, 'source sections');
  return sections.map(section => {
    const [name, ...lines] = section.trimEnd().split('\n');
    assert.match(name, /^(?:references|skills)\/.+\.md$/);
    const file = path.resolve(plugin, name);
    assert.equal(path.relative(plugin, file).split(path.sep).join('/'), name);
    const body = lines.join('\n');
    assert.equal(body, fs.readFileSync(file, 'utf8').trim(), 'complete source: ' + name);
    const links = [...body.matchAll(/\]\(([^)]+)\)/g)].map(([, target]) => {
      const [relative, anchor] = target.split('#');
      const destination = relative ? path.resolve(path.dirname(file), relative) : file;
      return destination + (anchor ? '#' + anchor : '');
    });
    return { file, links };
  });
}

module.exports = { routedSources };
