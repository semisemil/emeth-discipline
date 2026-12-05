#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { VALUES, readSettings, writeSetting } = require(path.join(__dirname, '../../../lib/settings.js'));
const { policyFor } = require('../../../lib/work-records-policy');

const USAGE = ['Usage: node settings.js status',
  ...Object.entries(VALUES).map(([name, values]) => {
    const command = name === 'work-records' ? 'records' : name;
    return `       node settings.js ${command} <${Object.keys(values).join('|')}>`;
  })].join('\n');

function runCli(argv, options = {}) {
  const [command, value] = argv;
  let result;
  const name = command === 'records' ? 'work-records' : command;
  if (argv.length === 0 || (argv.length === 1 && command === 'status')) result = readSettings(options);
  else if (argv.length === 2 && Object.hasOwn(VALUES, name) && Object.hasOwn(VALUES[name], value)) result = writeSetting(name, value, options);
  else return { exitCode: 2, error: USAGE };
  try {
    const policy = policyFor(options.cwd || process.cwd(), { globalEnabled: result.settings['work-records'].enabled });
    result.project = { root: policy.root, 'work-records': {
      override: policy.override, enabled: policy.enabled, source: policy.override === null ? 'global' : 'project',
    } };
  } catch (error) {
    result.project = { 'work-records': { enabled: false, source: 'invalid', error: error.message } };
  }
  return { exitCode: 0, result };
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
