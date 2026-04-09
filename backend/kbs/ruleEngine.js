/**
 * KBS Rule Engine
 *
 * Implements forward-chaining with score accumulation.
 *
 * For each candidate theater (represented as a "facts" object):
 *   1. Hard constraints run first — a failing constraint discards the theater.
 *   2. Scoring rules run on the remaining candidates, accumulating a total score
 *      and recording an explanation trace entry for each fired rule.
 *   3. Results are ranked by score, with deterministic tie-breaking:
 *        (1) higher rating  (2) shorter distance  (3) alphabetical name
 */

const RULES = require('./rules.json');

// ---------------------------------------------------------------------------
// Condition evaluation
// ---------------------------------------------------------------------------

/**
 * Evaluate a single condition object against a facts map.
 * Supports ops: eq, neq, lt, lte, gt, gte, not_null
 */
function evalCondition(cond, facts) {
  const { field, op, value } = cond;
  const actual = facts[field];

  switch (op) {
    case 'eq':
      return actual === value;
    case 'neq':
      return actual !== value;
    case 'lt':
      return typeof actual === 'number' && actual < value;
    case 'lte':
      return typeof actual === 'number' && actual <= value;
    case 'gt':
      return typeof actual === 'number' && actual > value;
    case 'gte':
      return typeof actual === 'number' && actual >= value;
    case 'not_null':
      return actual !== null && actual !== undefined;
    default:
      console.warn(`Unknown condition op: ${op}`);
      return false;
  }
}

/** All conditions in a rule's conditions array must be true (AND logic). */
function ruleMatches(rule, facts) {
  return (rule.conditions || []).every((cond) => evalCondition(cond, facts));
}

// ---------------------------------------------------------------------------
// Template interpolation
// ---------------------------------------------------------------------------

/**
 * Replace {fieldName} placeholders in the explanation template with actual
 * fact values, formatted for readability.
 */
function interpolate(template, facts) {
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const val = facts[key];
    if (val === null || val === undefined) return '?';
    if (typeof val === 'number') {
      // Round floats to 1 decimal for display
      return Number.isInteger(val) ? String(val) : val.toFixed(1);
    }
    return String(val);
  });
}

// ---------------------------------------------------------------------------
// Core engine
// ---------------------------------------------------------------------------

/**
 * Apply all rules to a single theater's facts.
 *
 * Returns { keep: boolean, score: number, traces: Array }
 *   keep   — false if a hard constraint discarded this theater
 *   score  — total accumulated score
 *   traces — array of { ruleId, reason, category, scoreDelta }
 */
function evaluateTheater(facts) {
  let score = 0;
  const traces = [];

  for (const rule of RULES) {
    if (!ruleMatches(rule, facts)) continue;

    if (rule.type === 'hard_constraint' && rule.action === 'discard') {
      return { keep: false, score: 0, traces: [] };
    }

    if (rule.type === 'score') {
      score += rule.score;
      traces.push({
        ruleId: rule.id,
        reason: interpolate(rule.template, facts),
        category: rule.category,
        scoreDelta: rule.score,
      });
    }
  }

  return { keep: true, score, traces };
}

/**
 * Rank an array of { theater, facts } objects.
 *
 * Returns an array of recommendation objects sorted best-first:
 * {
 *   rank, theaterId, name, score,
 *   distanceMiles, rating, reviewCount, amenities, address,
 *   reasons: [{ ruleId, reason, category, scoreDelta }],
 *   theater  (full normalized object)
 * }
 */
function rankTheaters(candidates) {
  const results = [];

  for (const { theater, facts, showtimes } of candidates) {
    const { keep, score, traces } = evaluateTheater(facts);
    if (!keep) continue;

    results.push({
      theaterId: theater.theaterId,
      name: theater.name,
      score,
      distanceMiles: facts.distanceMiles,
      rating: theater.rating,
      reviewCount: theater.reviewCount,
      amenities: theater.amenities,
      formats: theater.formats,
      address: theater.address,
      lat: theater.lat,
      lng: theater.lng,
      phone: theater.phone,
      website: theater.website,
      reasons: traces,
      showtimes: showtimes || [],
      nextShowtimeMinutes: facts.nextShowtimeMinutes,
      showtimeCountToday: facts.showtimeCountToday,
    });
  }

  // Deterministic sort: score DESC, rating DESC, distanceMiles ASC, name ASC
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
    if (a.distanceMiles !== b.distanceMiles) return a.distanceMiles - b.distanceMiles;
    return a.name.localeCompare(b.name);
  });

  results.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return results;
}

module.exports = { rankTheaters, evaluateTheater, ruleMatches };
