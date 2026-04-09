/**
 * CLIPS Engine — Node.js side of the CLIPS bridge
 * CMSI 627, LMU — Yash Patel, Divykumar Patel, Kevin Perez
 *
 * Replaces ruleEngine.js as the ranking back-end.
 * Spawns clips_bridge.py, writes candidate facts as JSON to stdin,
 * and reads the ranked recommendations JSON from stdout.
 *
 * The output schema is identical to ruleEngine.rankTheaters() so
 * recommend.js and every frontend component need zero changes.
 */

const { spawn } = require('child_process');
const path      = require('path');

// ── Paths ──────────────────────────────────────────────────────
// Use Anaconda Python where clipspy is installed.
const PYTHON_BIN  = 'C:/Users/yashp/anaconda3/python.exe';
const BRIDGE_PATH = path.join(__dirname, '..', 'clips', 'clips_bridge.py');
const KBS_PATH    = path.join(__dirname, '..', 'clips', 'knowledge_base.clp');

// Timeout: if CLIPS takes longer than this, reject (ms)
const CLIPS_TIMEOUT_MS = 15000;

/**
 * rankTheatersViaCLIPS(candidates)
 *
 * @param {Array} candidates  Array of { theater, showtimes, facts } objects
 *                            (same input as ruleEngine.rankTheaters)
 * @returns {Promise<Array>}  Ranked recommendation objects
 *                            (same output schema as ruleEngine.rankTheaters)
 */
function rankTheatersViaCLIPS(candidates) {
  return new Promise((resolve, reject) => {
    // Serialize candidates for the Python bridge
    const inputJSON = JSON.stringify(
      candidates.map(({ theater, showtimes, facts }) => ({
        theater,
        showtimes,
        facts,
      }))
    );

    // Spawn the Python bridge process
    const proc = spawn(PYTHON_BIN, [BRIDGE_PATH, KBS_PATH], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(
        `Failed to spawn CLIPS bridge at "${PYTHON_BIN}": ${err.message}\n` +
        'Make sure Anaconda Python is at C:/Users/yashp/anaconda3/python.exe'
      ));
    });

    proc.on('close', (code) => {
      clearTimeout(timer);

      if (code !== 0) {
        reject(new Error(
          `CLIPS bridge exited with code ${code}.\n` +
          `stderr: ${stderr.trim() || '(empty)'}`
        ));
        return;
      }

      const raw = stdout.trim();
      if (!raw) {
        resolve([]);
        return;
      }

      let ranked;
      try {
        ranked = JSON.parse(raw);
      } catch (e) {
        reject(new Error(
          `Could not parse CLIPS bridge output as JSON: ${e.message}\n` +
          `First 300 chars: ${raw.slice(0, 300)}`
        ));
        return;
      }

      // Check if bridge returned an error object instead of an array
      if (!Array.isArray(ranked)) {
        reject(new Error(`CLIPS bridge returned error: ${JSON.stringify(ranked)}`));
        return;
      }

      resolve(ranked);
    });

    // Safety timeout
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`CLIPS bridge timed out after ${CLIPS_TIMEOUT_MS}ms`));
    }, CLIPS_TIMEOUT_MS);

    // Send candidates to Python via stdin
    proc.stdin.write(inputJSON);
    proc.stdin.end();
  });
}

module.exports = { rankTheatersViaCLIPS };
