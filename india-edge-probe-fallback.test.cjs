// Guard: one real Indian answer per hour is the point of the gate. The free probe
// service times out or 502s on the 150 KB /api/scores JSON while the page itself
// serves fine, and that used to burn the whole hour as "unmeasured" with no Indian
// signal at all. The gate must fall through to the next path in the rotation, keep
// /api/scores in the rotation, and only report unmeasured when no path answers.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const script = fs.readFileSync('ops/india-edge-health.py', 'utf8');
assert.ok(/\[:2\]/.test(script), 'the gate must probe a fallback path when the first one goes unanswered');

const harness = `
import importlib.util, io, json, contextlib
spec = importlib.util.spec_from_file_location("ieh", "ops/india-edge-health.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# Direct fetches are always fine here; this test is about the India answer.
m.direct = lambda path: {"status": 200, "bytes": 1000, "error_page": False}

# The probe service cannot fetch the first path in the rotation, but the next
# path answers from both Indian nodes.
calls = []
def probe(path, attempts=2):
    calls.append(path)
    if len(calls) == 1:
        return {"submit": {"state": "error", "detail": "HTTP Error 502: Bad Gateway"}}
    return {"in1.node.check-host.net": {"state": "answered", "status": "200", "seconds": 1.0},
            "in2.node.check-host.net": {"state": "answered", "status": "200", "seconds": 1.1}}
m.probe = probe
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    rc = m.main()
out = buf.getvalue()
data = json.loads(out)
assert len(calls) == 2, "must fall through to a second path once, got %r" % (calls,)
assert rc == 0, "an Indian answer on the fallback path means pass, got %r" % rc
assert data["verdict"] == "pass", data["verdict"]
assert data["unmeasured"] == [], "an answered hour is not unmeasured: %r" % (data["unmeasured"],)
assert calls[0] in m.PATHS and calls[1] in m.PATHS, calls
assert calls[0] != calls[1], "the fallback must be a different path"
assert "/api/scores" in m.PATHS, "the live-board path stays in the rotation"

# Nothing answers on either path: still unmeasured (exit 2), never breakage.
calls.clear()
m.probe = lambda path, attempts=2: (calls.append(path) or {"submit": {"state": "error", "detail": "read timed out"}})
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    rc = m.main()
data = json.loads(buf.getvalue())
assert len(calls) == 2, calls
assert rc == 2, "no Indian answer on any path is unmeasured, got %r" % rc
assert data["verdict"] == "unmeasured", data["verdict"]
assert len(data["unmeasured"]) == 2, data["unmeasured"]

# A real 5xx from an Indian node is still breakage, and stops the fallback.
calls.clear()
m.probe = lambda path, attempts=2: (calls.append(path) or {"in1.node.check-host.net": {"state": "answered", "status": "522", "seconds": 3.0}})
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    rc = m.main()
data = json.loads(buf.getvalue())
assert len(calls) == 1, "a 5xx answer ends the run, got %r" % (calls,)
assert rc == 1, "an Indian 5xx is breakage, got %r" % rc
assert data["failures"], data
print("ok")
`;

let out;
try {
  out = execFileSync('python3', ['-c', harness], { encoding: 'utf8', timeout: 110000 });
} catch (e) {
  assert.fail('probe fallback harness failed: ' + (e.stdout || '') + (e.stderr || e.message));
}
assert.ok(/ok/.test(out), 'harness must finish: ' + out);
console.log('india-edge-probe-fallback: ok');
