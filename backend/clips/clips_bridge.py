#!/usr/bin/env python
"""
CLIPS Bridge — AMC Theater Outing Advisor
CMSI 627, LMU — Yash Patel, Divykumar Patel, Kevin Perez

This script is the bridge between Node.js and the CLIPS expert system.

Usage:
    python clips_bridge.py <path_to_knowledge_base.clp>

Input  (stdin):  JSON array of candidate objects
                 [{ theater: {...}, showtimes: [...], facts: {...} }, ...]

Output (stdout): JSON array of ranked recommendation objects
                 (same schema as ruleEngine.js rankTheaters output)

How it works:
  1. Load the CLIPS knowledge base (.clp file) into a fresh environment
  2. Assert one (theater-facts ...) fact per candidate into working memory
  3. Call env.run() — CLIPS fires all matching rules (forward chaining)
  4. Collect (score-contribution ...) facts from working memory
  5. Collect (discarded ...) facts — theaters eliminated by hard constraints
  6. Aggregate scores per theater, sort, and return ranked JSON
"""

import sys
import json
import os
import clips  # clipspy — Python binding for CLIPS


# ── Helpers ───────────────────────────────────────────────────

def to_clips_bool(val):
    """Convert Python bool/truthy to CLIPS symbol TRUE or FALSE."""
    return 'TRUE' if val else 'FALSE'


def build_assert_string(facts):
    """
    Convert a Python facts dict (from factBuilder.js) into a
    CLIPS assert string for the theater-facts template.

    nextShowtimeMinutes is None in JS when no shows remain.
    We encode None as -1 (CLIPS INTEGER) because CLIPS slots
    cannot hold NULL. All rules check (>= ?nsm 0) before
    comparing against the threshold, so -1 safely means 'none'.
    """
    nsm = facts.get('nextShowtimeMinutes')
    nsm_int = int(nsm) if nsm is not None else -1

    # Build the assert string slot by slot
    s = '(theater-facts'
    s += f' (theaterId "{facts["theaterId"]}")'
    s += f' (chain "{facts.get("chain", "AMC")}")'
    s += f' (distanceMiles {float(facts.get("distanceMiles", 999)):.6f})'
    s += f' (rating {float(facts.get("rating", 0)):.2f})'
    s += f' (reviewCount {int(facts.get("reviewCount", 0))})'
    s += f' (nextShowtimeMinutes {nsm_int})'
    s += f' (showtimeCountToday {int(facts.get("showtimeCountToday", 0))})'
    s += f' (showtimesAvailable {to_clips_bool(facts.get("showtimesAvailable", False))})'
    s += f' (preferredFormatAvailable {to_clips_bool(facts.get("preferredFormatAvailable", False))})'
    s += f' (hasIMAX {to_clips_bool(facts.get("hasIMAX", False))})'
    s += f' (hasDolby {to_clips_bool(facts.get("hasDolby", False))})'
    s += f' (hasRecliners {to_clips_bool(facts.get("hasRecliners", False))})'
    s += f' (hasReservedSeating {to_clips_bool(facts.get("hasReservedSeating", False))})'
    s += f' (hasFamilyShowtime {to_clips_bool(facts.get("hasFamilyShowtime", False))})'
    s += f' (hasEveningShowtime {to_clips_bool(facts.get("hasEveningShowtime", False))})'
    s += f' (groupType "{facts.get("groupType", "solo")}")'
    s += f' (needsAccessibility {to_clips_bool(facts.get("needsAccessibility", False))})'
    s += f' (withinTimeWindow {to_clips_bool(facts.get("withinTimeWindow", True))})'
    s += ')'
    return s


def clean_reason(reason_str):
    """
    Clean up CLIPS float representation in reason strings.
    CLIPS may emit e.g. '1.29999999' — round to 1 decimal.
    """
    import re
    def round_float(m):
        try:
            return f'{float(m.group()):.1f}'
        except Exception:
            return m.group()
    return re.sub(r'\d+\.\d{3,}', round_float, str(reason_str))


# ── Main engine ───────────────────────────────────────────────

def run_clips_engine(candidates, clp_path):
    """
    Core function:
    - Creates a fresh CLIPS Environment
    - Loads the knowledge base
    - Asserts theater-facts for every candidate
    - Runs forward-chaining inference
    - Collects and returns ranked results
    """

    # 1. Initialise CLIPS environment
    env = clips.Environment()

    # 2. Load knowledge base (deftemplates + defrules)
    env.load(clp_path)

    # 3. Assert working memory — one fact per theater
    for candidate in candidates:
        assert_str = build_assert_string(candidate['facts'])
        env.assert_string(assert_str)

    # 4. Run the forward-chaining engine
    #    CLIPS fires all scoring + hard-constraint rules until agenda is empty
    env.run()

    # 5. CLIPS aggregation: sum score-contribution facts → score-total facts
    #    Called as a CLIPS deffunction so aggregation logic stays inside CLIPS
    env.eval('(aggregate-scores)')

    # 6. CLIPS ranking: count higher-scoring peers → theater-rank facts
    #    Called as a CLIPS deffunction so ranking logic stays inside CLIPS
    env.eval('(assign-ranks)')

    # ── From here the bridge is a thin reader — no logic, just translation ──

    # 7. Read discarded theater IDs from CLIPS working memory
    discarded_ids = set()
    try:
        discarded_tmpl = env.find_template('discarded')
        for fact in discarded_tmpl.facts():
            discarded_ids.add(fact['theaterId'])
    except Exception as e:
        print(f'[clips_bridge] Warning: could not read discarded template: {e}',
              file=sys.stderr)

    # 8. Read CLIPS-computed ranks from theater-rank facts
    clips_ranks = {}   # theaterId -> rank integer
    try:
        rank_tmpl = env.find_template('theater-rank')
        for fact in rank_tmpl.facts():
            clips_ranks[fact['theaterId']] = int(fact['rank'])
    except Exception as e:
        print(f'[clips_bridge] Warning: could not read theater-rank template: {e}',
              file=sys.stderr)

    # 9. Read CLIPS-computed totals from score-total facts
    clips_totals = {}  # theaterId -> total score integer
    try:
        total_tmpl = env.find_template('score-total')
        for fact in total_tmpl.facts():
            clips_totals[fact['theaterId']] = int(fact['total'])
    except Exception as e:
        print(f'[clips_bridge] Warning: could not read score-total template: {e}',
              file=sys.stderr)

    # 10. Read reason traces from score-contribution facts
    clips_reasons = {}  # theaterId -> list of reason dicts
    try:
        sc_tmpl = env.find_template('score-contribution')
        for fact in sc_tmpl.facts():
            tid = fact['theaterId']
            if tid not in clips_reasons:
                clips_reasons[tid] = []
            clips_reasons[tid].append({
                'ruleId':     str(fact['ruleId']),
                'reason':     clean_reason(fact['reason']),
                'category':   str(fact['category']),
                'scoreDelta': int(fact['points']),
            })
    except Exception as e:
        print(f'[clips_bridge] Warning: could not read score-contribution template: {e}',
              file=sys.stderr)

    # 11. Build result objects using CLIPS-computed scores and ranks
    results = []
    for candidate in candidates:
        theater   = candidate['theater']
        facts     = candidate['facts']
        showtimes = candidate.get('showtimes', [])
        tid       = theater['theaterId']

        # Skip theaters eliminated by CLIPS hard constraints
        if tid in discarded_ids:
            continue

        # Use CLIPS-computed score; fall back to 0 if missing
        score = clips_totals.get(tid, 0)
        rank  = clips_ranks.get(tid, 999)

        # Restore nextShowtimeMinutes: -1 → None
        nsm_raw = facts.get('nextShowtimeMinutes')
        nsm     = None if (nsm_raw is None or nsm_raw == -1) else nsm_raw

        results.append({
            'theaterId':           tid,
            'name':                theater.get('name', ''),
            'score':               score,
            'rank':                rank,        # set by CLIPS assign-ranks
            'distanceMiles':       facts.get('distanceMiles'),
            'rating':              theater.get('rating'),
            'reviewCount':         theater.get('reviewCount'),
            'amenities':           theater.get('amenities', []),
            'formats':             theater.get('formats', []),
            'address':             theater.get('address', ''),
            'lat':                 theater.get('lat'),
            'lng':                 theater.get('lng'),
            'phone':               theater.get('phone'),
            'website':             theater.get('website'),
            'reasons':             clips_reasons.get(tid, []),
            'showtimes':           showtimes,
            'nextShowtimeMinutes': nsm,
            'showtimeCountToday':  facts.get('showtimeCountToday', 0),
        })

    # 12. Sort by CLIPS-assigned rank (primary), then by score/rating/distance for
    #     tie-breaking within the same rank (theaters that scored identically share a rank)
    results.sort(key=lambda r: (
        r['rank'],
        -(r['rating'] or 0),
        r['distanceMiles'] or 999.0,
        r['name'],
    ))

    return results


# ── Entry point ───────────────────────────────────────────────

def main():
    if len(sys.argv) < 2:
        error = {'error': 'Usage: clips_bridge.py <path_to_knowledge_base.clp>'}
        print(json.dumps(error))
        sys.exit(1)

    clp_path = os.path.abspath(sys.argv[1])

    if not os.path.exists(clp_path):
        error = {'error': f'Knowledge base not found: {clp_path}'}
        print(json.dumps(error))
        sys.exit(1)

    # Read candidate array from stdin (written by clipsEngine.js)
    raw_input = sys.stdin.read().strip()
    if not raw_input:
        print(json.dumps([]))
        return

    try:
        candidates = json.loads(raw_input)
    except json.JSONDecodeError as e:
        error = {'error': f'Invalid JSON from stdin: {e}'}
        print(json.dumps(error))
        sys.exit(1)

    ranked = run_clips_engine(candidates, clp_path)

    # Output ranked results as JSON — Node.js reads this from stdout
    print(json.dumps(ranked))


if __name__ == '__main__':
    main()
