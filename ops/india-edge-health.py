#!/usr/bin/env python3
"""India-edge health probe for scorezaap.tech.

Why this exists: the routine checks run from a US egress, so an edge-specific
failure (one region's copy of the worker throwing, Cloudflare 1101) read as a
healthy green tick while Indian visitors were getting 500s. This probe asks
public nodes inside India to fetch the pages that matter and treats any 5xx
there as a failure, so regional breakage shows up as a failure instead of a
green tick.

Usage: python3 ops/india-edge-health.py [--json]
Exit 0 = healthy, 1 = unhealthy, 2 = the probe service never answered (site state unknown).
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

SITE = "https://scorezaap.tech"
# in1/in2 are the India nodes check-host.net publishes; ask both so one flaky
# node cannot decide health on its own.
NODES = ["in2.node.check-host.net", "in1.node.check-host.net"]
PATHS = ["/", "/api/scores", "/sports/cricket"]
POLL_SECONDS = 30


def _get(url, accept="application/json", timeout=25):
    req = urllib.request.Request(url, headers={"Accept": accept, "User-Agent": "scorezaap-health/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf8", "replace")


def submit(path):
    q = urllib.parse.urlencode([("host", SITE + path)] + [("node", n) for n in NODES])
    data = json.loads(_get("https://check-host.net/check-http?" + q))
    if not data.get("ok"):
        raise RuntimeError("check-host rejected the request: %s" % data.get("error"))
    return data["request_id"]


def collect(rid):
    """Poll until every node has an answer or the deadline passes.

    The probe service itself can stall: a read that times out is the service not
    answering, which means the site state is unknown, not broken. Let it surface
    as a probe error so main() can report "unmeasured" (exit 2) instead of a
    traceback that reads as a site failure.
    """
    deadline = time.time() + POLL_SECONDS
    last = {}
    while time.time() < deadline:
        try:
            last = json.loads(_get("https://check-host.net/check-result/" + rid))
        except Exception as e:
            raise ProbeUnavailable(str(e)[:100]) from e
        if all(v is not None for v in last.values()):
            break
        time.sleep(3)
    out = {}
    for node, val in last.items():
        if not val:
            out[node] = {"state": "pending"}
            continue
        entry = val[0] if isinstance(val, list) else val
        if entry is None:
            out[node] = {"state": "pending"}
        elif isinstance(entry, dict):
            out[node] = {"state": "no-answer", "detail": str(entry.get("message", ""))[:80]}
        elif isinstance(entry, list) and len(entry) >= 4:
            # [seconds, ?, node state, http status, ip]
            out[node] = {"state": "answered", "status": str(entry[3]),
                         "node_state": str(entry[2]), "seconds": round(float(entry[0]), 2)}
        elif isinstance(entry, list) and len(entry) == 2 and entry[1] is None:
            out[node] = {"state": "pending"}
        else:
            out[node] = {"state": "unknown", "detail": str(entry)[:80]}
    return out


def direct(path):
    """A body-level check from this host: catches an error page served with 200."""
    url = SITE + path
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "scorezaap-health/1.0"}),
                                    timeout=25) as r:
            body = r.read(400000).decode("utf8", "replace")
            bad = "Worker threw exception" in body or "Error 1101" in body
            return {"status": r.status, "bytes": len(body), "error_page": bad}
    except urllib.error.HTTPError as e:
        body = e.read(200000).decode("utf8", "replace")
        return {"status": e.code, "bytes": len(body),
                "error_page": "Worker threw exception" in body or "Error 1101" in body}
    except Exception as e:  # network trouble is a failure too
        return {"error": str(e)[:120]}


class ProbeUnavailable(Exception):
    """The probe service did not answer; the site state is unknown."""


def probe(path, attempts=2):
    """Ask the Indian nodes; a node that never answers is unmeasured, not broken.

    The check-host queue sometimes answers late or not at all. Treating silence
    as breakage would cry wolf on a healthy site, so a path with no answer is
    retried once and then reported as unmeasured.
    """
    nodes = {}
    for attempt in range(attempts):
        try:
            rid = submit(path)
        except Exception as e:
            nodes = {"submit": {"state": "error", "detail": str(e)[:100]}}
            time.sleep(2)
            continue
        try:
            nodes = collect(rid)
        except ProbeUnavailable as e:
            nodes = {"probe": {"state": "error", "detail": str(e)[:100]}}
            time.sleep(2)
            continue
        if any(v.get("state") == "answered" for v in nodes.values()):
            return nodes
        time.sleep(3)
    return nodes


def main():
    result = {"ok": True, "site": SITE, "checked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "paths": {}, "direct": {}, "failures": [], "unmeasured": []}

    # One path per run, rotating: the free probe service rate-limits quickly, and
    # a single real Indian answer an hour is worth more than three refusals.
    #
    # One answer is the whole point of the hour, so a path the free probe cannot
    # fetch in time falls through to the next path in the rotation once. The
    # 150 KB /api/scores JSON is the usual culprit: the probe service times out or
    # 502s on it while the page itself serves fine, and that used to burn the hour
    # as unmeasured with no Indian signal at all. Falling back keeps /api/scores in
    # the rotation (it is the live-board path the Dec 18 edge failure broke) without
    # letting its size cost the measurement.
    hour = time.gmtime().tm_hour % len(PATHS)
    answered = False
    for path in (PATHS[hour:] + PATHS[:hour])[:2]:
        nodes = probe(path)
        result["paths"][path] = nodes
        codes = [v.get("status") for v in nodes.values() if v.get("state") == "answered"]
        fives = [c for c in codes if c and c.startswith("5")]
        twohundreds = [c for c in codes if c == "200"]
        if fives:
            result["ok"] = False
            result["failures"].append("%s: Indian node returned %s" % (path, ",".join(sorted(set(fives)))))
            answered = True
        elif twohundreds:
            answered = True
        else:
            result["unmeasured"].append("%s: no Indian node answered (%s)" % (
                path, ", ".join("%s=%s" % (n, v.get("state")) for n, v in nodes.items())))
        if answered:
            break
        time.sleep(1)
    if answered:
        # A real Indian answer this run settles the hour; a path the probe service
        # could not fetch alongside it is not an unknown site state.
        result["unmeasured"] = []

    for path in PATHS:
        d = direct(path)
        result["direct"][path] = d
        if d.get("error") or (d.get("status") or 0) >= 500 or d.get("error_page"):
            result["ok"] = False
            result["failures"].append("%s: direct fetch %s" % (path, d.get("error") or d.get("status")))

    result["verdict"] = "fail" if not result["ok"] else ("unmeasured" if result["unmeasured"] else "pass")
    print(json.dumps(result, indent=1 if "--json" in sys.argv else None))
    if not result["ok"]:
        return 1
    return 2 if result["unmeasured"] else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception as e:  # a probe fault is unknown state, never site breakage
        print(json.dumps({"ok": False, "site": SITE, "verdict": "unmeasured",
                          "unmeasured": ["probe error: %s" % str(e)[:120]],
                          "checked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}))
        sys.exit(2)
