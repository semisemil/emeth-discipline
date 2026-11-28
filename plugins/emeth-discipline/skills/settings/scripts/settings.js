#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { VALUES, readSettings, writeSetting } = require(path.join(__dirname, '../../../lib/settings.js'));

const USAGE = ['Usage: node settings.js status',
  ...Object.entries(VALUES).map(([name, values]) => {
    const command = name === 'work-records' ? 'records' : name;
    return `       node settings.js ${command} <${Object.keys(values).join('|')}>`;
  })].join('\n');

function runCli(argv, options = {}) {
  const [command, value] = argv;
  if (argv.length === 0 || (argv.length === 1 && command === 'status')) return { exitCode: 0, result: readSettings(options) };
  const name = command === 'records' ? 'work-records' : command;
  if (argv.length === 2 && Object.hasOwn(VALUES, name) && Object.hasOwn(VALUES[name], value)) {
    return { exitCode: 0, result: writeSetting(name, value, options) };
  }
  return { exitCode: 2, error: USAGE };
}

if (require.main === module) {
  try {
    const { exitCode, result, error } = runCli(process.argv.slice(2));
    if (error) process.stderr.write(`${error}\n`);
    else process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = exitCode;
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ code: error.code, message: error.message, path: error.path })}\n`);
    process.exitCode = 1;
  }
}

module.exports = { runCli };
