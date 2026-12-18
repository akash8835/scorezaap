#!/usr/bin/env python3
"""India-edge health probe for scorezaap.tech.

Why this exists: the routine checks run from a US egress, so an edge-specific
failure (one region's copy of the worker throwing, Cloudflare 1101) read as a
healthy green tick while Indian visitors were getting 500s. This probe asks
public nodes inside India to fetch the pages that matter and treats any 5xx
there as a failure, so regional breakage shows up as a failure instead of a
green tick.

Usage: python3 ops/india-edge-health.py [--json]
Exit 0 = healthy, 1 = unhealthy (details on stdout).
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
POLL_SECONDS = 25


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
    """Poll until every node has an answer or the deadline passes."""
    deadline = time.time() + POLL_SECONDS
    last = {}
    while time.time() < deadline:
        last = json.loads(_get("https://check-host.net/check-result/" + rid))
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


def main():
    result = {"ok": True, "site": SITE, "checked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "paths": {}, "direct": {}, "failures": []}

    for path in PATHS:
        try:
            rid = submit(path)
        except Exception as e:
            result["ok"] = False
            result["failures"].append("%s: could not submit probe (%s)" % (path, str(e)[:100]))
            continue
        nodes = collect(rid)
        result["paths"][path] = nodes
        codes = [v.get("status") or v.get("code") for v in nodes.values() if v.get("state") == "answered"]
        fives = [c for c in codes if c and c.startswith("5")]
        twohundreds = [c for c in codes if c == "200"]
        if fives:
            result["ok"] = False
            result["failures"].append("%s: Indian node returned %s" % (path, ",".join(sorted(set(fives)))))
        elif not twohundreds:
            result["ok"] = False
            result["failures"].append("%s: no Indian node got a 200 (%s)" % (
                path, ", ".join("%s=%s" % (n, v.get("state")) for n, v in nodes.items())))
        time.sleep(1)

    for path in PATHS:
        d = direct(path)
        result["direct"][path] = d
        if d.get("error") or (d.get("status") or 0) >= 500 or d.get("error_page"):
            result["ok"] = False
            result["failures"].append("%s: direct fetch %s" % (path, d.get("error") or d.get("status")))

    print(json.dumps(result, indent=1 if "--json" in sys.argv else None))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
