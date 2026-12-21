// Guard: the India-edge probe once raised a traceback when check-host.net stalled
// mid-poll, and a traceback exits 1 - the same code the gate reads as "the site is
// broken in India". A probe outage means the site state is unknown, so it has to
// come back as exit 2 (unmeasured) with a verdict, never as breakage.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const script = fs.readFileSync('ops/india-edge-health.py', 'utf8');
assert.ok(/class ProbeUnavailable/.test(script), 'the probe must name its own outage');

const harness = `
import importlib.util, io, contextlib
spec = importlib.util.spec_from_file_location("ieh", "ops/india-edge-health.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# The service accepts the check but never returns a result.
def fake(url, accept="application/json", timeout=25):
    if "check-http" in url:
        return '{"ok":true,"request_id":"abc"}'
    raise TimeoutError("read timed out")
m._get = fake
nodes = m.probe("/", attempts=1)
assert nodes.get("probe", {}).get("state") == "error", nodes

# The service never accepts the check at all.
m._get = lambda *a, **k: (_ for _ in ()).throw(TimeoutError("read timed out"))
nodes = m.probe("/", attempts=1)
assert nodes.get("submit", {}).get("state") == "error", nodes

# main() must answer "unmeasured" and exit 2, not raise.
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    rc = m.main()
out = buf.getvalue()
assert rc == 2, "a probe outage must exit 2, got %r" % rc
assert '"unmeasured"' in out, out
print("ok")
`;

let out;
try {
  out = execFileSync('python3', ['-c', harness], { encoding: 'utf8', timeout: 110000 });
} catch (e) {
  assert.fail('probe outage harness failed: ' + (e.stdout || '') + (e.stderr || e.message));
}
assert.ok(/ok/.test(out), 'harness must finish: ' + out);
console.log('india-edge-probe-outage: ok');
