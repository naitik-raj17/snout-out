// A tiny in-memory DynamoDB: enough of its expression language to test our real conditions
const RESERVED = /^(status|name|token|date|item|items|by|count|open|data|key|value|values|type|user|time|region|role|show|order|group|index|state|year|day|hour)$/i;
const fail = () => Object.assign(new Error('cond'), { name: 'ConditionalCheckFailedException' });

function evaluator(item, { ExpressionAttributeNames: names = {}, ExpressionAttributeValues: values = {} }) {
  const parts = path => path.split('.').map(p => { if (p[0] === '#') { if (!(p in names)) throw new Error(`missing name ${p}`); return names[p]; } if (RESERVED.test(p)) throw new Error(`reserved word ${p}`); return p; });
  const get = path => parts(path).reduce((o, k) => o?.[k], item);
  const operand = x => { if (x[0] === ':') { if (!(x in values)) throw new Error(`missing value ${x}`); return values[x]; } return get(x); };
  const test = text => {
    const tokens = text.match(/<=|>=|<>|[()=<>,]|[^\s()=<>,]+/g); let i = 0;
    const or = () => { let r = and(); while (tokens[i] === 'OR') { i++; const x = and(); r = r || x; } return r; };
    const and = () => { let r = one(); while (tokens[i] === 'AND') { i++; const x = one(); r = r && x; } return r; };
    const one = () => {
      if (tokens[i] === '(') { i++; const r = or(); i++; return r; }
      if (/^attribute_(not_)?exists$/.test(tokens[i])) { const not = tokens[i].includes('not'), has = get(tokens[i + 2]) !== undefined; i += 4; return not ? !has : has; }
      const a = operand(tokens[i]), op = tokens[i + 1], b = operand(tokens[i + 2]); i += 3;
      if (op === '<>') return a !== b;
      if (a === undefined || b === undefined) return false;
      return { '=': a === b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op];
    };
    return or();
  };
  const set = (path, v) => { const ks = parts(path), last = ks.pop(), o = ks.reduce((x, k) => x[k], item); if (v === undefined) delete o[last]; else o[last] = v; };
  const term = x => { const f = x.match(/^(\w+)\((.+?),\s*(.+)\)$/); if (!f) return operand(x); return f[1] === 'if_not_exists' ? get(f[2]) ?? operand(f[3]) : [...operand(f[2]), ...operand(f[3])]; };
  const apply = text => {
    for (const [, verb, rest] of text.matchAll(/(SET|REMOVE|ADD)\s+(.+?)(?=\s+(?:SET|REMOVE|ADD)\s|$)/g)) for (const part of rest.split(/,\s*(?![^(]*\))/)) {
      if (verb === 'REMOVE') set(part.trim(), undefined);
      else if (verb === 'ADD') { const [k, v] = part.trim().split(/\s+/), old = get(k), add = operand(v); set(k, add instanceof Set ? new Set([...(old ?? []), ...add]) : (old ?? 0) + add); }
      else { const [, k, ex] = part.trim().match(/^(\S+) = (.+)$/), [a, op, b] = ex.split(/ ([+-]) /); set(k, op ? term(a) + (op === '+' ? 1 : -1) * term(b) : term(a)); }
    }
  };
  return { test, apply };
}

export const fakeDdb = tables => async ({ constructor: { name }, input }) => {
  const rows = tables[input.TableName]; if (!rows) throw new Error(`no table ${input.TableName}`);
  const same = key => rows.find(r => Object.entries(key).every(([k, v]) => r[k] === v));
  if (name === 'GetCommand') return { Item: structuredClone(same(input.Key)) };
  if (name === 'ScanCommand') return { Items: structuredClone(rows) };
  if (name === 'QueryCommand') return { Items: structuredClone(rows.filter(r => evaluator(r, input).test(input.KeyConditionExpression))) };
  if (name === 'DeleteCommand') { const i = rows.indexOf(same(input.Key)); if (i >= 0) rows.splice(i, 1); return {}; }
  if (name === 'PutCommand') {
    const ids = { S: ['spotId'], V: ['sub'], R: ['rescueId'], H: ['spotId'], N: ['needId'], E: ['eventId'], P: ['eventId', 'sub'] }[input.TableName];
    const old = same(Object.fromEntries(ids.map(k => [k, input.Item[k]])));
    if (input.ConditionExpression && !evaluator(old ?? {}, input).test(input.ConditionExpression)) throw fail();
    if (old) rows.splice(rows.indexOf(old), 1, input.Item); else rows.push(input.Item);
    return {};
  }
  let item = same(input.Key);
  if (input.ConditionExpression && !evaluator(item ?? {}, input).test(input.ConditionExpression)) throw fail();
  if (!item) rows.push(item = { ...input.Key });
  evaluator(item, input).apply(input.UpdateExpression);
  return { Attributes: structuredClone(item) };
};
