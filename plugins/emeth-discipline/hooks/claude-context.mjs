import { handleFold, supportsFold } from './claude-fold.mjs';

const tool = 'mcp__emeth-discipline__context';
const enabled = value => !/^(?:off|false|0)$/i.test(value ?? '');
const pass = ($, event, next) => next(event);
const warningPoint = usage => usage.tokens < usage.threshold * 0.8 ? usage.threshold * 0.8 : undefined;

async function measure($) {
  const { context } = await $.session.usage({ breakdown: 'summary' });
  const { totalTokens, rawMaxTokens, autoCompactThreshold, isAutoCompactEnabled } = context.breakdown ?? {};
  return { tokens: context.tokens ?? totalTokens, max: context.window, window: rawMaxTokens,
    threshold: autoCompactThreshold, automatic: isAutoCompactEnabled };
}

function meter({ tokens, window, threshold, automatic, max }) {
  const point = automatic === false ? 'disabled' : threshold ?? 'unknown';
  return `Emeth context: ${tokens} tokens used; auto-compact at ${point}; window ${window ?? max}, model limit ${max}.`;
}

async function restore($, state) {
  if (!state.raised) return;
  const current = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW');
  if (current === state.raised.value) {
    const result = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', state.raised.previous);
    if (result.deny) throw new Error(result.deny);
  }
  state.raised = undefined;
}

export function register(on) {
  let fold, adaptive, interactive, pending, running, requested, warnAt, supersededTurn, generation = 0;
  const state = {};

  on('session.start', async ($, e, next) => {
    generation++;
    pending = running = undefined;
    requested = false;
    warnAt = supersededTurn = undefined;
    interactive = e.isInteractive;
    const available = (await $.tool.list()).some(t => !t.mcp);
    fold = available && enabled(await $.env.get('EMETH_OUTPUT_FOLD')) && { mode: 'active' };
    adaptive = available && enabled(await $.env.get('EMETH_ADAPTIVE_COMPACT'));
    if (adaptive) {
      await $.tool.register({
        name: 'context', isDeferred: false,
        description: 'Manage the main conversation. Compact when earlier context is no longer needed. Specify keep: open requests, decisions, constraints and evidence. Call compact last; it ends the turn and resumes unless resume=false. Near auto-compaction, raise window temporarily instead if essential details would be lost.',
        inputSchema: {
          type: 'object', additionalProperties: false, required: ['action'],
          properties: {
            action: { type: 'string', enum: ['status', 'compact', 'raise', 'restore'] },
            keep: { type: 'string', description: 'What the summary must preserve.' },
            resume: { type: 'boolean', description: 'Continue outstanding work after compaction.' },
            window: { type: 'integer', description: 'Requested compaction window in tokens.' },
          },
        },
      });
    }
    return next(e);
  });

  on('http.fetch', async ($, e, next) => {
    if (!fold || next.origin?.plugin !== 'engine') return next(e);
    return handleFold($, e, next, fold);
  }).catch(pass);

  on('tool.offer', { tool }, ($, e, next) => adaptive && !e.agentId ? next(e) : { isOffered: false })
    .catch(() => ({ isOffered: false }));

  on('prompt.submit', async ($, e, next) => {
    if (!adaptive || e.agentId || e.origin?.kind === 'plugin' || e.origin?.kind === 'task-notification') return next(e);
    generation++;
    supersededTurn = e.turnId;
    pending = undefined;
    requested = false;
    if (e.command) return next(e);
    const usage = await measure($);
    if (!Number.isFinite(usage.tokens)) return next(e);
    warnAt = warningPoint(usage);
    return next({ ...e, context: [...(e.context ?? []), meter(usage)] });
  }).catch(pass);

  // Long tool loops may not get another user prompt before automatic compaction.
  on('tool.call', async ($, e, next) => {
    // Remove only Emeth's hint before native validation and permission checks.
    if (fold && typeof e.fold === 'boolean' && supportsFold(e.tool)) {
      e = { ...e };
      delete e.fold;
    }
    const result = await next(e);
    if (!warnAt || e.agentId || result.deny || e.tool === tool) return result;
    const usageNow = await $.session.usage().catch(() => undefined);
    if (!(usageNow?.context.tokens >= warnAt)) return result;
    warnAt = undefined;
    const usage = await measure($).catch(() => undefined);
    if (!usage) return result;
    return { ...result, context: [...(result.context ?? []), meter(usage)] };
  }).catch(pass);

  on('tool.run', { tool }, async ($, e) => {
    if (!adaptive || e.agentId || running || pending) return { deny: 'Context control unavailable or busy.' };
    const { action, keep, resume, window } = e;
    if (action === 'status') return { result: meter(await measure($)) };
    if (action === 'compact') {
      if (requested) return { deny: 'Already requested compaction for this task. Continue the work.' };
      if (typeof keep !== 'string' || !keep.trim()) return { deny: 'Specify what to keep.' };
      pending = { keep: keep.trim(), resume: resume !== false, generation };
      requested = true;
      return { result: 'Compaction scheduled. End this turn now.', isEnd: true };
    }
    if (action === 'restore') {
      await restore($, state);
      const usage = await measure($);
      warnAt = warningPoint(usage);
      return { result: meter(usage) };
    }
    if (action !== 'raise') return { deny: 'Unknown context action.' };
    const usage = await measure($);
    if (!usage.automatic || !Number.isSafeInteger(window) || window < 100000 ||
        !(window > usage.window && window <= usage.max)) {
      return { deny: 'Use a larger window within the model limit while auto-compaction is enabled.' };
    }
    const previous = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW');
    const value = String(window);
    const result = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', value);
    if (result.deny) return { deny: result.deny };
    if (!state.raised || previous !== state.raised.value) state.raised = { previous, value };
    else state.raised.value = value;
    const updated = await measure($).catch(() => undefined);
    if (updated?.window !== window) {
      await restore($, state);
      return { deny: 'The host did not apply this compaction window.' };
    }
    warnAt = warningPoint(updated);
    return { result: meter(updated) + ' Temporary until the next compaction.' };
  }).catch(() => ({ deny: 'Could not change the conversation context.' }));

  on('session.compact', async ($, e, next) => {
    const keep = !e.agentId && running && e.trigger === 'manual' && !e.instructions && running.keep;
    const result = await next(keep ? { ...e, instructions: keep } : e);
    if (!e.agentId && e.trigger !== 'precompute' && result.skip === undefined) {
      pending = undefined;
      warnAt = undefined;
      await restore($, state);
    }
    return result;
  }).catch(pass);

  on('turn.complete', async ($, e, next) => {
    const result = await next(e);
    if (e.agentId || !pending) return result;
    const job = pending;
    pending = undefined;
    if (e.reason !== 'answer' || job.generation !== generation || (e.turnId && e.turnId === supersededTurn)) return result;
    running = job;
    let failed = false;
    try {
      if (interactive) {
        const outcome = await $.session.compact({ instructions: job.keep });
        failed = outcome.skip !== undefined;
      } else {
        await $.command.run({ command: 'compact' });
      }
    } catch {
      failed = true;
    } finally {
      if (running === job) running = undefined;
    }
    if (job.generation === generation && job.resume) {
      const text = (failed ? 'Compaction did not complete. ' : '') +
        'Continue the outstanding user request from the current context, respecting the original scope and permissions.';
      await $.prompt.submit({ text });
    }
    return result;
  });

  on('session.end', async ($, e, next) => {
    generation++;
    pending = running = undefined;
    await restore($, state);
    return next(e);
  });
}
