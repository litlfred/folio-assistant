#!/usr/bin/env bash
# Lake / olean cache service — restore, verify, seed, and diagnose the
# prebuilt `.lake/` artifacts for a Lean package.
#
# WHY THIS EXISTS
#
# Restoring oleans used to be an eight-line git incantation copied out of
# a 600-line skill file, with a documented `FETCH_HEAD` race and no way to
# tell a real hit from a silent miss. Agents burned hours rebuilding
# Mathlib from source because a restore *looked* like it worked. This is
# that procedure as one command, done correctly.
#
# A from-source Mathlib build is 30-60 minutes. A restore is ~2 minutes.
# Always try `restore` first.
#
# USAGE
#
#   scripts/lake-cache.sh status   [--lake-root DIR]
#   scripts/lake-cache.sh restore  [--lake-root DIR] [--package NAME] [--branch BR]
#   scripts/lake-cache.sh restore-toolchain [--branch BR]
#   scripts/lake-cache.sh install-toolchain [--toolchain PIN] [--force]
#   scripts/lake-cache.sh seed       [--lake-root DIR] [--package NAME] [--branch BR] [--push] [--force]
#   scripts/lake-cache.sh contribute [--lake-root DIR] [--package NAME] [--force]
#   scripts/lake-cache.sh list
#   scripts/lake-cache.sh doctor   [--lake-root DIR]
#   scripts/lake-cache.sh resolve-branch --key <pkg>-<slug>
#
# Cache branches are `cat/folio-assistant-sci/lake-cache/<pkg>-<slug>`.
# The legacy `cat-lake-cache/` and `lake-cache/` names are no longer read:
# every remote was renamed on 2026-10-24 (beans folio-assistant-qr4n,
# folio-assistant-oycs).
#
# The package and branch are derived automatically from
# `.github/lake-packages.json` + `lean-toolchain`; pass them only to
# override.
#
# `install-toolchain` fetches the Lean toolchain straight from its GitHub
# release, for hosts where elan's own download hosts are unreachable.
# Honours $LEAN_RELEASE_BASE (mirror / file:// tree) and $ELAN_HOME.
#
# EXIT CODES
#   0  success / cache present
#   1  cache miss (nothing restored — a build is required)
#   2  usage or environment error (git missing, not a repo, bad roster)
#   3  cache present but UNUSABLE (corrupt or toolchain mismatch)
#
# Callers should branch on these rather than grepping the output.
set -uo pipefail

# ── On-disk formats ─────────────────────────────────────────────────
#
# Cache branches have appeared in two shapes, and confusing them is what
# made the CI restore silently dead:
#
#   parts  — `lake-oleans.tgz.part00..NN`, concatenated then untarred.
#            This is what the branches actually carry today (GitHub
#            rejects single blobs over 100 MB, hence the split).
#   tree   — a literal `.lake/` directory committed to the branch.
#            Older shape; still read for backward compatibility.
#
# `restore` detects which is present rather than assuming.

PROG="${0##*/}"
PRIVATE_REF="refs/lake-cache-restore"

# ── Branch family names ─────────────────────────────────────────────
#
# The BUILT-IN fallback names (special-branches.json is gone, owner 2026-10-05);
# copied here because a folio may restore a cache with no `bun` on the
# path. tests/cache-family-fallbacks.test.ts fails if the scripts disagree.
#
# The family is `cat/folio-assistant-sci/lake-cache/` (owner, 2026-10-02:
# special branches are `cat/<harness>/<name>`; bean folio-assistant-9io2).
# It was `lake-cache/`, then the interim `cat-lake-cache/` (bean
# folio-assistant-32f6). Every remote was renamed through the rename API on
# 2026-10-24 (bean folio-assistant-qr4n), so the built-in legacy list is
# empty (bean folio-assistant-oycs). LEGACY_CACHE_PREFIXES stays as a
# space-separated list (no prefix contains a space) because a folio that
# declares its own family still falls back to the built-in name below.
CACHE_PREFIX="cat/folio-assistant-sci/lake-cache"
LEGACY_CACHE_PREFIXES=""

die()  { printf '%s: %s\n' "$PROG" "$*" >&2; exit 2; }
info() { printf '  %s\n' "$*"; }
warn() { printf '  ! %s\n' "$*" >&2; }

command -v git >/dev/null 2>&1 || die "git not found on PATH"

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null) \
  || die "not inside a git repository"

# ── The folio's own declaration wins (bean folio-assistant-rva2) ────
#
# Owner, 2026-10-03: "each harness declares it, (and each instance can also
# declare), why centralize?" A folio that declares its lake-cache family —
# a directory entry with graphTypology `lake-cache` and `storage.keyedBy:
# "family"` in its `<instance>.json` — names the prefix here, and the
# built-in name above becomes the newest legacy fallback, so branches under
# the platform's name are still found. With no declaration, or no python3
# to read one, nothing changes. Read-only and silent: the declaration's
# own validity is check:declared-dirs' finding, not this script's.
declared_cache_prefix() {
  command -v python3 >/dev/null 2>&1 || return 0
  python3 - "$REPO_ROOT" <<'PY' 2>/dev/null
import glob, json, os, sys
for path in sorted(glob.glob(os.path.join(sys.argv[1], "*.json"))):
    try:
        d = json.load(open(path))
    except Exception:
        continue
    dirs = d.get("directories") if isinstance(d, dict) else None
    if not isinstance(dirs, list):
        continue
    for e in dirs:
        if not isinstance(e, dict):
            continue
        st = e.get("storage") if isinstance(e.get("storage"), dict) else {}
        kinds = e.get("graphTypologies") if isinstance(e.get("graphTypologies"), list) else []
        if "lake-cache" in kinds and st.get("keyedBy") == "family" and isinstance(st.get("branchPrefix"), str) and st["branchPrefix"]:
            print(st["branchPrefix"].rstrip("/"))
            sys.exit(0)
PY
}
DECLARED_PREFIX=$(declared_cache_prefix)
if [ -n "$DECLARED_PREFIX" ] && [ "$DECLARED_PREFIX" != "$CACHE_PREFIX" ]; then
  _legacy="$CACHE_PREFIX"
  for p in $LEGACY_CACHE_PREFIXES; do
    [ "$p" = "$DECLARED_PREFIX" ] || _legacy="$_legacy $p"
  done
  CACHE_PREFIX="$DECLARED_PREFIX"
  LEGACY_CACHE_PREFIXES="$_legacy"
fi

# ── Argument parsing ────────────────────────────────────────────────
CMD="${1:-}"; shift || true
LAKE_ROOT=""
PACKAGE=""
BRANCH=""
KEY=""
PUSH=0
TOOLCHAIN=""
FORCE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --lake-root) LAKE_ROOT="${2:-}"; shift 2 ;;
    --package)   PACKAGE="${2:-}";   shift 2 ;;
    --branch)    BRANCH="${2:-}";    shift 2 ;;
    --key)       KEY="${2:-}";       shift 2 ;;
    --toolchain) TOOLCHAIN="${2:-}"; shift 2 ;;
    --push)      PUSH=1; shift ;;
    --force)     FORCE=1; shift ;;
    -h|--help)   CMD="help"; shift ;;
    *) die "unknown option: $1" ;;
  esac
done

# ── Resolution ──────────────────────────────────────────────────────

# The Lake root is the directory holding `lakefile.toml` and `.lake/`.
# Default to the nearest enclosing one, so the script works from inside a
# package without the caller knowing the layout.
resolve_lake_root() {
  if [ -n "$LAKE_ROOT" ]; then
    printf '%s\n' "$(cd "$LAKE_ROOT" 2>/dev/null && pwd)" || die "no such --lake-root: $LAKE_ROOT"
    return
  fi
  local d="$PWD"
  while [ "$d" != "/" ]; do
    if [ -f "$d/lakefile.toml" ] || [ -f "$d/lakefile.lean" ]; then
      printf '%s\n' "$d"; return
    fi
    d=$(dirname "$d")
  done
  printf '%s\n' "$REPO_ROOT"
}

# Toolchain slug: `leanprover/lean4:v4.24.0` -> `v4-24-0`.
# Read the Lake root's pin first, then the repo root's.
toolchain_slug() {
  local root="$1" f=""
  [ -f "$root/lean-toolchain" ] && f="$root/lean-toolchain"
  [ -z "$f" ] && [ -f "$REPO_ROOT/lean-toolchain" ] && f="$REPO_ROOT/lean-toolchain"
  [ -z "$f" ] && return 1
  cut -d: -f2 "$f" | tr -d '[:space:]' | tr . -
}

# The FULL pin, e.g. `leanprover/lean4:v4.24.0` — `--toolchain` wins, then
# the Lake root's file, then the repo root's.
toolchain_pin() {
  local root="${1:-$REPO_ROOT}" f=""
  [ -n "$TOOLCHAIN" ] && { printf '%s\n' "$TOOLCHAIN"; return; }
  [ -f "$root/lean-toolchain" ] && f="$root/lean-toolchain"
  [ -z "$f" ] && [ -f "$REPO_ROOT/lean-toolchain" ] && f="$REPO_ROOT/lean-toolchain"
  [ -z "$f" ] && return 1
  tr -d '[:space:]' < "$f"
}

# elan's on-disk directory name for a pin: `/` -> `--`, `:` -> `---`.
# So `leanprover/lean4:v4.24.0` -> `leanprover--lean4---v4.24.0`.
#
# This is NOT `tr '/:' '--'`. That single-character form yields
# `leanprover-lean4-v4.24.0`, which matches no real elan install — and a
# guard that tests the wrong path silently never fires. `reseed-lean-cache.sh`
# had exactly that bug in the check meant to catch a non-linking toolchain
# before elan skips the download, i.e. the one trap the script exists to
# enforce.
elan_dir_name() {
  printf '%s\n' "$1" | sed -e 's#/#--#g' -e 's#:#---#g'
}

# Package short name.
#
# Three sources, in order — the tool must work with ZERO configuration,
# because needing a roster before you can restore a cache is most of the
# friction being removed here.
#
#   1. --package                        explicit wins
#   2. .github/lake-packages.json       the roster the refresh workflow
#                                       reads, so agent and CI agree
#   3. the cache branches themselves    `lake-cache/<pkg>-<slug>` already
#                                       encodes the package; if exactly
#                                       one branch matches this toolchain
#                                       slug exactly (no extra suffix),
#                                       that IS the package
#
# (3) matters in practice: the roster currently lives in folio-assistant
# while the paths it names belong to the content repo, so a content repo
# may legitimately have no roster at all.
resolve_package() {
  local root="$1" roster="$REPO_ROOT/.github/lake-packages.json"
  [ -n "$PACKAGE" ] && { printf '%s\n' "$PACKAGE"; return; }

  local rel="${root#"$REPO_ROOT"/}"
  [ "$rel" = "$root" ] && rel="."

  if [ -f "$roster" ]; then
    local hit
    hit=$(python3 - "$roster" "$rel" <<'PY' 2>/dev/null
import json, sys
roster, rel = sys.argv[1], sys.argv[2]
try:
    pkgs = json.load(open(roster)).get("packages", [])
except Exception:
    pkgs = []
for p in pkgs:
    if p.get("lake-root", ".").rstrip("/") == rel.rstrip("/"):
        print(p["package"]); break
PY
)
    [ -n "$hit" ] && { printf '%s\n' "$hit"; return; }
  fi

  # Infer from the branch family. Only an EXACT `<pkg>-<slug>` match
  # counts — the suffixed variants (`-test`, `-new`, topic branches) are
  # experiments, and silently restoring one of those would be worse than
  # failing to resolve.
  #
  # `toolchain` is excluded: `lake-cache/toolchain-<slug>` caches the elan
  # TOOLCHAIN (see `restore-toolchain`), not a Lake package's oleans.
  # Without this exclusion a single-package repo has two exact matches and
  # inference declines for no good reason.
  local slug; slug=$(toolchain_slug "$root") || return 1
  # Every prefix is matched ANCHORED at `^`, so `lake-cache/` cannot match
  # inside `cat-lake-cache/…` or `cat/folio-assistant-sci/lake-cache/…`.
  local cands p sed_args=()
  for p in "$CACHE_PREFIX" $LEGACY_CACHE_PREFIXES; do
    sed_args+=(-e "s#^${p}/\(.*\)-${slug}\$#\1#p")
  done
  cands=$(cmd_list_names \
    | sed -n "${sed_args[@]}" \
    | sort -u | grep -vx 'toolchain')
  [ "$(printf '%s\n' "$cands" | grep -c .)" -eq 1 ] && printf '%s\n' "$cands"
}

# ── Cache inspection ────────────────────────────────────────────────

# A restore is only real if oleans actually landed. `.lake/` existing
# proves nothing — a failed extract, or a Lake dir holding only a
# manifest, both leave the directory present and the build cold.
# Validate that a tar/tgz archive contains ONLY regular files and directories
# (`-` or `d` in `tar -tvf`, refusing symlinks `l`, hardlinks `h`, devices and
# FIFOs; bean folio-assistant-8eyy) and that every member path is relative, has
# no `..` traversal segment, and (when a prefix regex is given) matches it.
validate_tar_archive() {
  local archive="$1"
  local prefix_re="${2:-}"
  local list_types list_names bad_types bad_names
  if ! list_types=$(tar -tvf "$archive" 2>/dev/null); then
    warn "cannot list archive '$archive'"
    return 1
  fi
  bad_types=$(printf '%s\n' "$list_types" | awk 'NF && !/^[-d]/' | head -5)
  if [ -n "$bad_types" ]; then
    warn "archive rejected — non-regular/non-directory member(s) found (only - and d allowed):"
    printf '%s\n' "$bad_types" | sed 's/^/  /' >&2
    return 1
  fi
  if ! list_names=$(tar -tf "$archive" 2>/dev/null); then
    warn "cannot list archive member names '$archive'"
    return 1
  fi
  bad_names=$(printf '%s\n' "$list_names" | awk -v pre="$prefix_re" '
    NF {
      if ($0 ~ /^\// || $0 ~ /(^|\/)\.\.($|\/)/) { print; next }
      if (pre != "" && $0 !~ pre) { print; next }
    }
  ' | head -5)
  if [ -n "$bad_names" ]; then
    warn "archive rejected — unsafe member path(s) found:"
    printf '%s\n' "$bad_names" | sed 's/^/  /' >&2
    return 1
  fi
  return 0
}

count_oleans() {
  find "$1/.lake" -name '*.olean' -type f 2>/dev/null | head -20000 | wc -l | tr -d ' '
}

# Oleans belonging to the package ITSELF, as opposed to its dependencies.
#
# A SECOND way a healthy-looking total lies, distinct from the gutting
# check below. A cache branch can carry thousands of dependency oleans
# and NONE of the package's own modules: nothing was evicted, so the
# stamp check passes; the branch was simply seeded without the package.
# Every build then recompiles it, and sibling `.lean` files cannot
# elaborate standalone.
count_own_oleans() {
  find "$1/.lake/build/lib" -name '*.olean' -type f 2>/dev/null | head -20000 | wc -l | tr -d ' '
}

# Exit 0 = this family SHOULD carry own-package oleans, so zero of them
# is a defect worth reporting.
#
# `mathlib` is the exception: its roster entry has lake-root `.`, where
# the "own package" is the workspace-root shim that exists only to pull
# Mathlib in. Its `.lake/build/lib` is empty by construction and the
# dependencies ARE the payload.
#
# `seed` has always exempted it. `status` did not, and so reported the
# workspace-root cache as `7268 oleans / own pkg 0` under the alarm
# "ZERO belong to this package" — a false positive that reads exactly
# like a gutted per-package cache and was mistaken for one. Both callers
# now ask here, so they cannot disagree again.
own_oleans_expected() {  # pkg
  [ "$1" != "mathlib" ]
}

# Trace files, which are what Lake actually consults for staleness.
#
# THE reason a cache can look full and still not help `lake build`. Lake
# decides a module is up to date from its `.trace` sibling, not from the
# `.olean`. An olean with no trace is "out-of-date and needs to be
# rebuilt" — so Lake rebuilds it, and rebuilding EVICTS the untraced
# neighbours.
#
# Measured on lake-cache/qou-v4-24-0: 7268 oleans, 775 traces. Building
# ONE module ran 823 targets and left 772 oleans — every survivor had a
# trace (494 mathlib oleans, 494 traces, zero of 200 sampled missing
# one). The cache only ever worked for direct `lean` invocations with
# LEAN_PATH, never for a build.
count_traces() {
  find "$1/.lake" -name '*.trace' -type f 2>/dev/null | head -20000 | wc -l | tr -d ' '
}

# Trace coverage as a percentage of oleans. Below ~90% a `lake build`
# will rebuild — and evict — the shortfall.
# Fraction of oleans that actually have their OWN trace sibling.
#
# This used to be `total .trace files * 100 / oleans`, which is not a
# coverage at all: most `.trace` files in a Lake tree do not belong to an
# olean. A real tree carries `.c.o.export.trace`, `cache.trace` (a
# binary), `.tar.gz.trace`, `lake.trace`, `package-lock.json.trace` …
# Measured on a partially built qou tree: 13 oleans, 25 traces, reported
# as 192% coverage when the true figure was 100%.
#
# Both consumers fail OPEN on an inflated number — phase 2 of the reseed
# skips fetching the upstream cache at >= 90%, and the seed guard lets a
# cache through — so an over-count is the dangerous direction.
#
# Two sibling forms exist, and both count:
#   build/lib/lean/Cache/IO.olean  ->  build/lib/lean/Cache/IO.trace
#   .lake/lakefile.olean           ->  .lake/lakefile.olean.trace
count_paired_traces() {  # root -> oleans that have their own trace
  { find "$1/.lake" -name '*.trace' -type f 2>/dev/null | head -40000
    printf '@@\n'
    find "$1/.lake" -name '*.olean' -type f 2>/dev/null | head -20000
  } | awk '
    /^@@$/   { mode = 1; next }
    mode == 0 { seen[$0] = 1; next }
    {
      base = $0; sub(/\.olean$/, "", base)
      if ((base ".trace") in seen || ($0 ".trace") in seen) n++
    }
    END { print n + 0 }'
}

trace_coverage_pct() {  # root
  local o paired
  o=$(count_oleans "$1")
  [ "$o" -eq 0 ] && { printf '0\n'; return; }
  paired=$(count_paired_traces "$1")
  printf '%s\n' $(( paired * 100 / o ))
}

# A restore stamps how many oleans it laid down. Counting alone cannot
# distinguish a healthy cache from a GUTTED one: `lake build` re-resolves
# the dep graph and can evict most of a restored Mathlib, leaving a count
# that is nonzero — and so passes any `> 0` test — but far below what was
# restored. Observed in the wild: 7268 -> 459, after which `restore`
# reported "already present, nothing to do" and refused to repair.
#
# The stamp is written INTO `.lake/`, so it dies with the tree it
# describes and needs no network to read. Checking against the cache
# branch instead would mean fetching ~1.6 GB of split parts just to
# answer `status`.
STAMP_REL=".lake/.lake-cache-stamp"

write_stamp() {  # root count branch
  printf '%s %s\n' "$2" "$3" > "$1/$STAMP_REL" 2>/dev/null || true
}

# Echoes the stamped count, or nothing when unstamped (older caches, or
# a tree built from source). Absence is not an error — it only means the
# shortfall check cannot run.
read_stamp_count() {
  [ -f "$1/$STAMP_REL" ] || return 1
  awk 'NR==1{print $1}' "$1/$STAMP_REL" 2>/dev/null | grep -E '^[0-9]+$'
}

# Exit 0 = gutted. A build may legitimately ADD oleans (a package's own
# modules compile on top of restored deps), so only a SHORTFALL counts.
is_gutted() {  # root have
  local want; want=$(read_stamp_count "$1") || return 1
  [ -n "$want" ] && [ "$2" -lt "$want" ]
}

cmd_status() {
  local root; root=$(resolve_lake_root)
  local slug pkg
  slug=$(toolchain_slug "$root") || { warn "no lean-toolchain found"; slug="(unknown)"; }
  pkg=$(resolve_package "$root"); [ -z "$pkg" ] && pkg="(not in roster)"
  local n; n=$(count_oleans "$root")

  printf 'lake cache status\n'
  info "lake root:  $root"
  info "package:    $pkg"
  info "toolchain:  $slug"
  info "branch:     $(cache_branch "$pkg-$slug")"
  local own; own=$(count_own_oleans "$root")
  local tr cov; tr=$(count_paired_traces "$root"); cov=$(trace_coverage_pct "$root")
  info "oleans:     $n  (deps + own)"
  info "own pkg:    $own"
  info "traced:     $tr/$n oleans  (${cov}%)"
  # Gutting is checked first: an evicted tree is the more urgent of the
  # two failures, and it is repairable by re-running restore.
  if is_gutted "$root" "$n"; then
    local want; want=$(read_stamp_count "$root")
    printf '\n  cache GUTTED — %s oleans on disk, %s were restored.\n' "$n" "$want"
    printf '  Something evicted them; `lake build` is the usual culprit.\n'
    printf '  Repair with: %s restore\n' "$PROG"
    return 3
  fi
  if [ "$n" -gt 0 ]; then
    printf '\n  cache PRESENT — %s oleans on disk.\n' "$n"
    if [ "$own" -eq 0 ] && own_oleans_expected "$pkg"; then
      warn "but ZERO belong to this package — only its dependencies are cached."
      info "Anything importing the package's own modules still rebuilds, and"
      info "sibling .lean files will not elaborate standalone. Reseed with a"
      info "build that includes the package: $PROG seed (after a full build)."
    fi
    if [ "$cov" -lt 90 ]; then
      warn "trace coverage is only ${cov}% — \`lake build\` WILL rebuild the rest."
      info "Lake reads .trace, not .olean, to decide staleness, and rebuilding"
      info "evicts the untraced neighbours. This cache is usable for direct"
      info "\`lean\` + LEAN_PATH but NOT for a build. Reseed from a tree where"
      info "traces accompany the oleans."
    fi
    return 0
  fi
  printf '\n  cache ABSENT — run: %s restore\n' "$PROG"
  return 1
}

# ── Restore ─────────────────────────────────────────────────────────

cmd_restore() {
  local root; root=$(resolve_lake_root)
  local slug pkg
  slug=$(toolchain_slug "$root") || die "no lean-toolchain — cannot derive the cache branch"
  pkg=$(resolve_package "$root")
  [ -z "$pkg" ] && die "could not resolve the package for lake-root '$root'.
Add it to .github/lake-packages.json, or pass --package NAME.
Known packages: $(cmd_list_names | tr '\n' ' ')"
  local br="${BRANCH:-$(cache_branch "$pkg-$slug")}"

  local have; have=$(count_oleans "$root")
  if is_gutted "$root" "$have"; then
    # Repair rather than no-op: the old `> 0` test called this "present"
    # and refused, so the only recovery was `rm -rf .lake`. Extraction
    # overlays the existing tree, restoring exactly the evicted files.
    local want; want=$(read_stamp_count "$root")
    warn "cache GUTTED — $have oleans on disk, $want were restored. Repairing."
  elif [ "$have" -gt 0 ]; then
    printf 'cache already present (%s oleans) — nothing to do.\n' "$have"
    printf 'Force a re-restore by removing %s/.lake first.\n' "$root"
    # Adopt an unstamped tree as its own baseline, so a cache restored by
    # an older version of this script (or built from source) still gets
    # shortfall protection from here on. Only ever written when absent —
    # re-stamping on every call would ratchet the baseline upward and
    # silently mask a gutting.
    if ! read_stamp_count "$root" >/dev/null 2>&1; then
      write_stamp "$root" "$have" "$br (adopted)"
      info "stamped this tree at $have oleans as the shortfall baseline."
    fi
    return 0
  fi

  printf 'restoring %s -> %s\n' "$br" "$root/.lake"

  # Fetch into a PRIVATE ref, not FETCH_HEAD.
  #
  # FETCH_HEAD is global and mutable: a concurrent `git fetch` anywhere
  # in the repo repoints it mid-restore, the part blobs then resolve
  # against the wrong commit, and the assembled tarball is truncated —
  # surfacing as `gzip: not in gzip format`, i.e. exactly like a corrupt
  # cache. This is the race the old copy-paste recipe warned about and
  # could not actually prevent.
  #
  # Look the branch up first, and keep git's error. `ls-remote --exit-code`
  # returns 2 for "no such ref" and something else for "could not ask"
  # (network, auth). Until 2026-12-07 this ran `git fetch ... 2>/dev/null`
  # and printed "not found on origin" for ANY failure, so a lock held by a
  # concurrent fetch, a network error or a full disk all read as a missing
  # branch (same defect as litlfred/qou#10987, fixed there in #10989).
  git update-ref -d "$PRIVATE_REF" 2>/dev/null || true
  local lookup_err lookup_rc
  lookup_err=$(git ls-remote --exit-code --heads origin "$br" 2>&1 >/dev/null)
  lookup_rc=$?
  if [ "$lookup_rc" -eq 2 ]; then
    warn "cache branch '$br' not found on origin."
    info "Available: $(cmd_list_names | tr '\n' ' ')"
    info "A build is required. Afterwards run: $PROG seed"
    return 1
  elif [ "$lookup_rc" -ne 0 ]; then
    warn "could not look up '$br' on origin (git ls-remote exit $lookup_rc):"
    printf '%s\n' "$lookup_err" | sed 's/^/    /' >&2
    return 2
  fi
  # The branch exists, so a fetch failure is a lock, the network or the
  # disk: retry once, then print git's own words, which name the fix.
  local fetch_err="" attempt
  for attempt in 1 2; do
    if fetch_err=$(git fetch --depth=1 origin "+$br:$PRIVATE_REF" 2>&1); then
      fetch_err=""; break
    fi
    [ "$attempt" = 1 ] && sleep 10
  done
  if [ -n "$fetch_err" ]; then
    warn "cache branch '$br' exists on origin, but fetching it failed:"
    printf '%s\n' "$fetch_err" | sed 's/^/    /' >&2
    return 2
  fi

  local tmp; tmp=$(mktemp -d) || die "mktemp failed"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'; git update-ref -d '$PRIVATE_REF' 2>/dev/null || true" RETURN

  # --full-tree: `git ls-tree` is CWD-PREFIX-RELATIVE by default. Run from
  # a package subdirectory (the normal case — you are in the Lake root),
  # it would list that path inside the orphan branch, which does not
  # exist there, and return NOTHING. The restore then reports "carries
  # neither parts nor a tree" against a perfectly good cache.
  local names; names=$(git ls-tree --full-tree --name-only "$PRIVATE_REF")
  # Accept numeric OR alphabetic suffixes. `sort` orders both correctly
  # within a scheme, and tolerating both means a branch seeded by hand
  # with a default `split` still restores instead of reading as empty.
  local parts; parts=$(printf '%s\n' "$names" | grep -E '\.tgz\.part([0-9]+|[a-z]+)$' | sort)

  if [ -n "$parts" ]; then
    info "format: split tarball ($(printf '%s\n' "$parts" | wc -l | tr -d ' ') parts)"
    local tgz="$tmp/cache.tgz"
    local p
    while IFS= read -r p; do
      git show "$PRIVATE_REF:$p" >> "$tgz" || { warn "failed reading part $p"; return 3; }
    done <<< "$parts"
    if ! validate_tar_archive "$tgz" '^(\.lake(/|$)|content/.*/\.lake(/|$))'; then
      warn "tarball failed member type/path check — cache branch '$br' refused."
      return 3
    fi
    if ! tar xzf "$tgz" -C "$root" 2>/dev/null; then
      warn "tarball did not extract — cache branch '$br' is corrupt."
      info "Reseed it after a successful build: $PROG seed --branch $br"
      return 3
    fi
  elif printf '%s\n' "$names" | grep -qx '.lake'; then
    # Legacy shape: a committed `.lake/` tree.
    info "format: committed .lake/ tree (legacy)"
    local legacy_tar="$tmp/legacy.tar"
    if ! git archive --format=tar "$PRIVATE_REF" -- '.lake' > "$legacy_tar" 2>/dev/null; then
      warn "could not archive the .lake tree from '$br'."
      return 3
    fi
    if ! validate_tar_archive "$legacy_tar" '^\.lake(/|$)'; then
      warn "legacy .lake archive failed member type/path check — branch '$br' refused."
      return 3
    fi
    if ! tar -xf "$legacy_tar" -C "$tmp" 2>/dev/null; then
      warn "could not extract the .lake tree from '$br'."
      return 3
    fi
    rm -rf "$root/.lake"
    mv "$tmp/.lake" "$root/.lake"
  else
    warn "branch '$br' carries neither *.tgz.part* nor a .lake/ tree."
    info "Contents: $(printf '%s ' $names)"
    return 3
  fi

  # Verify, rather than trusting that extraction implies usability.
  local n; n=$(count_oleans "$root")
  if [ "$n" -eq 0 ]; then
    warn "extract succeeded but produced NO oleans — cache is unusable."
    info "Most likely seeded from a build that had not compiled, or for a"
    info "different lake-root. Rebuild, then: $PROG seed --branch $br"
    return 3
  fi
  write_stamp "$root" "$n" "$br"
  local own; own=$(count_own_oleans "$root")
  printf '\nrestored %s oleans from %s.\n' "$n" "$br"
  if [ "$own" -eq 0 ]; then
    warn "ZERO of them belong to this package — dependencies only."
    info "The package's own modules still need building, and sibling .lean"
    info "files will not elaborate standalone until they are. Not a failed"
    info "restore; an incompletely SEEDED branch."
  else
    info "$own are this package's own — no rebuild needed."
  fi
  return 0
}

# ── Seed ────────────────────────────────────────────────────────────


# ── No-shrink guard ─────────────────────────────────────────────────
#
# The enabling mechanism for agentic contribution, not just a safety net.
#
# If every authoring session can push its build back, the cache improves
# continuously — but only if a session that compiled a SUBSET can never
# replace a fuller cache. `seed` records its counts in the branch's
# commit message, so the incumbent's figures are readable without
# downloading ~1.6 GB of tarball blobs (`--filter=blob:none` fetches the
# commit and skips the payload).
#
# Returns 0 when publishing is safe, 1 when it would shrink the branch.
# The seed commit SUBJECT is a parsed interface: `would_shrink` reads the
# incumbent's counts back out of it, and an unparseable subject is treated as
# "no recorded counts", which SILENTLY DISABLES the anti-shrink guard. Nothing
# at the point of writing used to say so, and it has already been broken twice:
# once by a hand seed that appended ", 99% traced" inside the parens, and once
# structurally (see the counted-tip note in cmd_seed). Writer and reader now
# live side by side, and `cmd_seed` round-trips the subject before pushing.
seed_subject() {  # pkg slug oleans own
  printf 'lake-cache: %s at %s (%s oleans, %s own)' "$1" "$2" "$3" "$4"
}

# Tolerates trailing text before the closing paren, so subjects like
# "(6172 oleans, 2443 own, 99% traced)" still parse rather than reading as a
# legacy branch with no counts.
parse_counts() {  # subject -> "<oleans> <own>", empty if unparseable
  printf '%s' "$1" | sed -n 's/.*(\([0-9]*\) oleans, \([0-9]*\) own[,)].*/\1 \2/p'
}

branch_counts() {  # branch -> "<oleans> <own>", empty if unreadable
  local ref="refs/lake-cache-prevcheck"
  git update-ref -d "$ref" 2>/dev/null || true
  timeout 60 git fetch --depth=1 --filter=blob:none -q origin "+$1:$ref" 2>/dev/null || return 1
  local msg; msg=$(git log -1 --format=%s "$ref" 2>/dev/null)
  git update-ref -d "$ref" 2>/dev/null || true
  parse_counts "$msg"
}

would_shrink() {  # branch cand_oleans cand_own
  local prev; prev=$(branch_counts "$1") || return 1
  [ -z "$prev" ] && return 1   # no recorded counts (new or legacy branch)
  local po pw; po=${prev%% *}; pw=${prev##* }
  info "incumbent $1: $po oleans, $pw own"
  # 90% tolerates churn between Mathlib revisions without tolerating a
  # partial build replacing a complete one.
  [ "$2" -lt $(( po * 90 / 100 )) ] || [ "$3" -lt $(( pw * 90 / 100 )) ]
}

cmd_seed() {
  local root; root=$(resolve_lake_root)
  local slug pkg
  slug=$(toolchain_slug "$root") || die "no lean-toolchain"
  pkg=$(resolve_package "$root"); [ -z "$pkg" ] && die "pass --package NAME"
  local br="${BRANCH:-$(cache_branch "$pkg-$slug")}"

  local n; n=$(count_oleans "$root")
  [ "$n" -eq 0 ] && die "no oleans under $root/.lake — build before seeding.
Seeding an empty cache is worse than none: the next agent gets a hit,
skips the build, and fails with no oleans."

  # Refuse to seed a package whose OWN modules are absent: thousands of
  # dependency oleans and none of the package's own makes the total look
  # healthy while every consumer still rebuilds from source.
  #
  # Exemptions live in `own_oleans_expected` — `status` asks the same
  # question, and the two used to answer it differently.
  local own; own=$(count_own_oleans "$root")
  if own_oleans_expected "$pkg" && [ "$own" -eq 0 ]; then
    die "refusing to seed '$br': $n oleans present but ZERO belong to '$pkg'.
Only .lake/packages/ was populated — .lake/build/lib is empty, so the
package itself never built. Run a full \`lake build\` in $root first.
Seeding this would reproduce the bug it is meant to fix."
  fi

  # Refuse to publish a cache Lake will not trust.
  #
  # Oleans without their `.trace` siblings are invisible to Lake's
  # staleness check: it rebuilds them and evicts them in the process. A
  # branch seeded that way restores a big number and helps no build —
  # which is exactly the state lake-cache/qou-v4-24-0 is in (7268 oleans,
  # 775 traces). Catching it at seed time is the only place it is cheap.
  local cov; cov=$(trace_coverage_pct "$root")
  if [ "$cov" -lt 90 ]; then
    die "refusing to seed '$br': trace coverage is only ${cov}% ($(count_paired_traces "$root") of $n oleans carry their trace).
Lake reads .trace to decide staleness, so it would rebuild — and evict —
everything untraced. Seed from a tree where a real \`lake build\`
produced the traces alongside the oleans."
  fi

  # Never replace a fuller cache with a thinner one. This is what lets an
  # agent contribute a partial build without risking everyone else's.
  if [ "$PUSH" -eq 1 ] && would_shrink "$br" "$n" "$own"; then
    if [ "$FORCE" -eq 0 ]; then
      die "refusing to publish '$br': the candidate ($n oleans, $own own) is
materially smaller than what is already there. Usually this means a
partial build is about to overwrite a complete cache. Finish the build,
or pass --force for a deliberate downgrade."
    fi
    warn "--force: publishing a smaller cache than the incumbent"
  fi

  # Round-trip the subject through the reader before force-pushing anything.
  # Cheap, and it is the check whose absence disabled the guard twice.
  local subj; subj=$(seed_subject "$pkg" "$slug" "$n" "$own")
  [ "$(parse_counts "$subj")" = "$n $own" ] \
    || die "refusing to seed: the commit subject this would write does not parse
back to its own counts, so \`would_shrink\` would read the published branch as
having none and skip the anti-shrink guard entirely.
  subject: $subj
  parsed:  '$(parse_counts "$subj")'  (expected '$n $own')"

  printf 'seeding %s from %s (%s oleans, %s own, %s%% traced)\n' "$br" "$root/.lake" "$n" "$own" "$cov"
  local tmp; tmp=$(mktemp -d) || die "mktemp failed"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'" RETURN

  if [ "$PUSH" -eq 1 ]; then
    # Stream the tarball STRAIGHT INTO THE OBJECT STORE.
    #
    # `split --filter` hands each chunk to `git hash-object -w --stdin`, so a
    # part never exists as a file and there is no worktree to check out and no
    # copy to make. The only growth is the objects themselves. Measured on qou
    # (2026-08-30, .lake 7.7 GB -> 2.34 GB of parts):
    #
    #   worktree path   parts 2.34 + checkout 1.3 + copies 2.34 + objects 2.34
    #                   ~= 8.2 GB peak  -> ENOSPC in a 7.3 GB container
    #   this path       objects 2.34 + one chunk in flight 90 MB  ~= 2.4 GB
    #
    # 90 MB parts clear GitHub's 100 MB blob limit; `-d -a 3` gives NUMERIC
    # suffixes, which the restore requires -- it matches `\.tgz\.part[0-9]+$`,
    # so alphabetic suffixes produce a branch it reports as carrying no parts.
    local manifest; manifest="$tmp/manifest"
    tar czf - -C "$root" .lake \
      | split -d -a 3 -b 90m \
          --filter='sha=$(git hash-object -w --stdin) && printf "%s %s\n" "$sha" "$FILE" >> '"$manifest" \
          - "lake-oleans.tgz.part" \
      || die "failed to stream the split tarball into the object store"
    local nparts; nparts=$(wc -l < "$manifest")
    [ "$nparts" -gt 0 ] || die "no parts produced"

    # Push in batches. GitHub rejects any single push whose pack exceeds 2 GiB,
    # and $_batch * 90 MB stays under it (15 -> ~1.35 GiB). Each commit's tree
    # is the parts SO FAR, so every push after the first is a fast-forward
    # carrying only that batch's blobs.
    #
    # The tip always carries the counted subject: `would_shrink` parses it, and
    # a tip left on an intermediate "(through part N)" message reads as "no
    # recorded counts" and silently disables the guard.
    local _batch="${LAKE_CACHE_SEED_BATCH:-15}" cursor=0 parent="" tree commit msg
    while [ "$cursor" -lt "$nparts" ]; do
      local prev="$cursor"
      cursor=$(( cursor + _batch )); [ "$cursor" -gt "$nparts" ] && cursor="$nparts"
      [ "$cursor" -gt "$prev" ] || die "seed batching made no progress ($prev -> $cursor)"
      tree=$(while read -r _sha _name; do
               printf '100644 blob %s\t%s\n' "$_sha" "$_name"
             done < <(head -n "$cursor" "$manifest") | git mktree) \
        || die "git mktree failed"
      if [ "$cursor" -eq "$nparts" ]; then msg="$subj"
      else msg="lake-cache: $pkg at $slug (through part $cursor)"; fi
      if [ -z "$parent" ]; then
        commit=$(git -c user.name=folio-lake-cache-bot \
                     -c user.email=folio-lake-cache-bot@users.noreply.github.com \
                     commit-tree "$tree" -m "$msg")
      else
        commit=$(git -c user.name=folio-lake-cache-bot \
                     -c user.email=folio-lake-cache-bot@users.noreply.github.com \
                     commit-tree "$tree" -p "$parent" -m "$msg")
      fi
      parent="$commit"
      printf '  parts %s/%s ... ' "$cursor" "$nparts"
      git push -f origin "$commit:refs/heads/$br" >/dev/null 2>&1 \
        || die "push to '$br' failed at parts $cursor/$nparts"
      printf 'ok\n'
    done
    printf '\npushed %s (%s oleans, %s own, %s parts)\n' "$br" "$n" "$own" "$nparts"
    return 0
  fi

  # Dry path: the manual recipe below needs the parts as real files.
  #
  # `-d` is REQUIRED, not cosmetic. Without it `split` emits alphabetic
  # suffixes (`partaa`, `partab`), and the restore matches
  # `\.tgz\.part[0-9]+$` -- so a seed made without `-d` produces parts
  # the restore cannot see. `-a 3` gives headroom to 1000 parts.
  tar czf - -C "$root" .lake | split -d -a 3 -b 90m - "$tmp/lake-oleans.tgz.part" \
    || die "failed to create the split tarball"

  printf '\nParts written to %s\n' "$tmp"
  printf 'Push them to the orphan branch with:\n\n'
  printf '  git checkout --orphan %s\n  git rm -rf . >/dev/null\n  cp %s/lake-oleans.tgz.part* .\n' "$br" "$tmp"
  printf '  git add lake-oleans.tgz.part* && git commit -m "lake cache: %s"\n' "$br"
  printf '  git push -f origin %s\n\n' "$br"
  printf 'Or pass --push to do it automatically (CI).\n'
  printf 'Manual by default: seeding force-pushes an orphan branch, which is\n'
  printf 'destructive and should be a deliberate act.\n'
}

# ── Toolchain restore ───────────────────────────────────────────────

# `lake-cache/toolchain-<slug>` caches the elan TOOLCHAIN itself (the
# Lean binaries), not any package's oleans. Distinct tier, distinct
# failure: with no toolchain, `lake` does not exist and every olean
# restore is moot. Where `elan toolchain install` is slow or the elan
# host is firewalled, this is the difference between minutes and hours.
cmd_restore_toolchain() {
  local root; root=$(resolve_lake_root)
  local slug; slug=$(toolchain_slug "$root") || die "no lean-toolchain"
  local br="${BRANCH:-$(cache_branch "toolchain-$slug")}"
  local dest="${ELAN_HOME:-$HOME/.elan}"

  if command -v lean >/dev/null 2>&1; then
    printf 'toolchain already installed: %s\n' "$(lean --version 2>/dev/null | head -1)"
    return 0
  fi

  printf 'restoring toolchain %s -> %s\n' "$br" "$dest"
  git update-ref -d "$PRIVATE_REF" 2>/dev/null || true
  if ! git fetch --depth=1 origin "+$br:$PRIVATE_REF" 2>/dev/null; then
    warn "toolchain cache branch '$br' not found."
    info "Install it directly instead: $PROG install-toolchain"
    return 1
  fi
  local tmp; tmp=$(mktemp -d) || die "mktemp failed"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'; git update-ref -d '$PRIVATE_REF' 2>/dev/null || true" RETURN

  local parts
  parts=$(git ls-tree --full-tree --name-only "$PRIVATE_REF" \
          | grep -E '\.tgz\.part([0-9]+|[a-z]+)$' | sort)
  [ -z "$parts" ] && { warn "branch '$br' has no tarball parts"; return 3; }

  local tgz="$tmp/toolchain.tgz" p
  while IFS= read -r p; do
    git show "$PRIVATE_REF:$p" >> "$tgz" || { warn "failed reading $p"; return 3; }
  done <<< "$parts"

  # The tarball holds a TOOLCHAIN directory (`leanprover--lean4---vX.Y.Z/`),
  # and elan looks for those under `$ELAN_HOME/toolchains/`. Extracting to
  # `$ELAN_HOME` itself lands it one level too high, where nothing finds
  # it — which is exactly what an earlier version of this did while
  # reporting success.
  if ! validate_tar_archive "$tgz"; then
    warn "toolchain tarball failed member type/path check — branch '$br' refused."
    return 3
  fi
  mkdir -p "$dest/toolchains"
  if ! tar xzf "$tgz" -C "$dest/toolchains" 2>/dev/null; then
    warn "toolchain tarball did not extract — branch '$br' is corrupt."
    return 3
  fi

  # VERIFY. Extraction succeeding says nothing about a usable toolchain;
  # the same trap the olean restore has (`.lake/` present, zero oleans).
  local bin
  bin=$(find "$dest/toolchains" -maxdepth 3 -type f -name lean -perm -u+x 2>/dev/null | head -1)
  if [ -z "$bin" ]; then
    warn "extract produced no lean binary under $dest/toolchains — unusable."
    info "Install it directly instead: $PROG install-toolchain"
    return 3
  fi
  local ver; ver=$("$bin" --version 2>/dev/null | head -1)
  if [ -z "$ver" ]; then
    warn "lean binary at $bin does not run (architecture mismatch?)."
    return 3
  fi

  # Elaborating is not the same as being usable. The toolchain cache
  # branch carries `.trace` and `.hash` files for the static libraries
  # but NONE of the `.a` files themselves, so `lean` runs while any
  # LINK step fails:
  #     /usr/bin/ld: cannot find -lleancpp
  # That kills `lake exe <anything>` — including `lake exe cache get`,
  # the standard way to obtain a properly-traced Mathlib. Reporting a
  # bare version string here would hide it.
  local libdir; libdir="$(dirname "$(dirname "$bin")")/lib/lean"
  local nlibs; nlibs=$(find "$libdir" -name '*.a' -type f 2>/dev/null | wc -l | tr -d ' ')

  printf '\nrestored %s\n' "$ver"
  printf '  binary: %s\n' "$bin"
  printf '  PATH:   export PATH="%s:$PATH"\n' "$(dirname "$bin")"
  if [ "$nlibs" -eq 0 ]; then
    warn "no static libraries (*.a) under $libdir"
    info "\`lean\` will elaborate, but every LINK fails (-lleancpp not found),"
    info "so \`lake exe …\` — including \`lake exe cache get\` — cannot run."
    info "Install the real toolchain for build work:"
    info "  $PROG install-toolchain"
    return 3
  fi
  info "static libs: $nlibs"
}

# ── Toolchain install (direct from GitHub releases) ─────────────────

# The elan route is not always available. Behind an egress proxy, elan's
# own hosts are unreachable:
#
#   elan.lean-lang.org      -> no route
#   release.lean-lang.org   -> no route
#
# which produced `CONNECT tunnel failed, response 403` and the standing
# conclusion that a linkable toolchain simply could not be obtained
# locally and the whole cache reseed had to move to CI (bean ga7e).
#
# But elan is only a fetcher, and the SAME toolchain is published as a
# GitHub release asset, which IS reachable:
#
#   github.com/leanprover/lean4/releases/download/v4.24.0/lean-4.24.0-linux.tar.zst
#
# So this fetches it directly. Verified end to end: the resulting
# toolchain carries the 16 `*.a` files the cache branch lacks
# (libleancpp.a, libLean.a, libLake.a, libleanrt.a, …) and `lake exe`
# links and runs.
#
# Idempotent: an already-linkable toolchain is left alone unless --force.
cmd_install_toolchain() {
  local root; root=$(resolve_lake_root)
  local pin; pin=$(toolchain_pin "$root") \
    || die "no lean-toolchain found — pass --toolchain leanprover/lean4:vX.Y.Z"

  # Only the released channel is served this way. Nightlies live in a
  # different repo under a different asset convention; guessing at it
  # would fail obscurely, so decline where the user can still act.
  case "$pin" in
    *nightly*)
      warn "nightly toolchains are not published as lean4 release assets: $pin"
      info "Use elan for nightlies: elan toolchain install '$pin'"
      return 2 ;;
  esac

  local ver="${pin##*:}"          # v4.24.0  (or 4.24.0)
  local tag="$ver"
  [ "${tag#v}" = "$tag" ] && tag="v$tag"
  local bare="${tag#v}"           # 4.24.0

  # Release assets are named by platform, `.tar.zst` only — there is no
  # `.tar.gz` variant to fall back on (checked: 404).
  local os arch plat
  os=$(uname -s); arch=$(uname -m)
  case "$os:$arch" in
    Linux:x86_64)            plat="linux" ;;
    Linux:aarch64|Linux:arm64) plat="linux_aarch64" ;;
    Darwin:x86_64)           plat="darwin" ;;
    Darwin:arm64|Darwin:aarch64) plat="darwin_aarch64" ;;
    *) die "unsupported platform for a direct toolchain download: $os/$arch
Use elan: elan toolchain install '$pin'" ;;
  esac

  local dest="${ELAN_HOME:-$HOME/.elan}/toolchains"
  local name; name=$(elan_dir_name "$pin")
  local target="$dest/$name"

  # An existing tree is either fine or is THE trap: elan (and this
  # script) see a toolchain at the expected path and skip the install,
  # leaving a `lean` that elaborates but cannot link. Distinguish by the
  # static libs, not by the directory existing.
  if [ -d "$target" ]; then
    if find "$target" -name 'libleancpp.a' -type f 2>/dev/null | grep -q .; then
      if [ "$FORCE" -eq 0 ]; then
        printf 'toolchain already installed and linkable: %s\n' "$target"
        info "$("$target/bin/lean" --version 2>/dev/null | head -1)"
        info "pass --force to reinstall"
        return 0
      fi
      info "--force: reinstalling over a linkable toolchain"
    else
      warn "existing toolchain at $target has NO static libraries"
      info "it must be removed, or elan and lake will keep using it"
    fi
    rm -rf "$target" || die "could not remove $target"
  fi

  command -v curl >/dev/null 2>&1 || die "curl not found on PATH"
  # `tar --zstd` shells out to zstd; without it the extract fails with a
  # confusing message about a bad header rather than a missing tool.
  if ! command -v zstd >/dev/null 2>&1; then
    warn "zstd not found — release assets are .tar.zst only"
    info "install it first, e.g.  apt-get install -y zstd  |  brew install zstd"
    return 2
  fi

  # Overridable for an internal mirror, an air-gapped file:// tree, or a
  # test that must not reach the network.
  local base="${LEAN_RELEASE_BASE:-https://github.com/leanprover/lean4/releases/download}"
  local url="$base/$tag/lean-$bare-$plat.tar.zst"
  printf 'installing %s\n' "$pin"
  info "from: $url"
  info "to:   $target"

  local tmp; tmp=$(mktemp -d) || die "mktemp failed"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'" RETURN

  if ! curl -sSfL --retry 3 --retry-delay 2 -o "$tmp/tc.tar.zst" "$url"; then
    warn "download failed: $url"
    info "check that '$tag' is a real lean4 release tag, and that"
    info "github.com release assets are reachable from here."
    return 1
  fi
  info "downloaded $(du -h "$tmp/tc.tar.zst" | cut -f1)"

  # Extract to a staging dir and move into place only once it verifies.
  # Extracting straight to $target is how a half-written tree ends up at
  # exactly the path everything treats as "installed" — the trap above.
  mkdir -p "$tmp/x"
  if ! tar --zstd -xf "$tmp/tc.tar.zst" -C "$tmp/x" 2>/dev/null; then
    warn "extract failed — truncated download or unreadable archive"
    return 3
  fi

  local staged; staged=$(find "$tmp/x" -maxdepth 1 -mindepth 1 -type d | head -1)
  [ -z "$staged" ] && { warn "archive contained no toolchain directory"; return 3; }

  # Verify BEFORE publishing to the elan path.
  local lbin="$staged/bin/lean"
  [ -x "$lbin" ] || { warn "no lean binary in the archive"; return 3; }
  local ver_out; ver_out=$("$lbin" --version 2>/dev/null | head -1)
  [ -z "$ver_out" ] && { warn "lean binary does not run (architecture mismatch?)"; return 3; }

  local nlibs; nlibs=$(find "$staged/lib/lean" -name '*.a' -type f 2>/dev/null | wc -l | tr -d ' ')
  if [ "$nlibs" -eq 0 ]; then
    warn "downloaded toolchain has no static libraries — would not link"
    return 3
  fi

  mkdir -p "$dest"
  mv "$staged" "$target" || die "could not install to $target"

  printf '\ninstalled %s\n' "$ver_out"
  info "path:        $target"
  info "static libs: $nlibs"
  info "PATH:        export PATH=\"$target/bin:\$PATH\""
}

# ── Contribute ──────────────────────────────────────────────────────

# The agentic loop's last step: give this session's build back.
#
# An authoring session restores the cache, drafts and compiles Lean, and
# ends holding a `.lake` that is strictly better than the one it started
# from. `contribute` publishes that, so the next agent starts warmer.
# Every guard `seed` has applies — own-package oleans, trace coverage,
# and the no-shrink check — so a session that only compiled a subtree
# cannot degrade the shared cache.
cmd_contribute() {
  local root; root=$(resolve_lake_root)
  local slug pkg
  slug=$(toolchain_slug "$root") || die "no lean-toolchain"
  pkg=$(resolve_package "$root"); [ -z "$pkg" ] && die "pass --package NAME"

  BRANCH="${BRANCH:-$(cache_branch "$pkg-$slug")}"
  printf 'contributing this build to %s\n' "$BRANCH"
  info "oleans: $(count_oleans "$root")   own: $(count_own_oleans "$root")   traces: $(trace_coverage_pct "$root")%"
  PUSH=1
  cmd_seed
}

# ── List / doctor ───────────────────────────────────────────────────

# Cached for the process: `resolve_package` may consult this, and status
# / doctor call it again. Also TIMED OUT — `git ls-remote` blocks
# indefinitely against an unreachable or auth-prompting remote, which
# would hang a CI job (and did hang an interactive run) with no output.
# An empty list degrades gracefully: package inference declines and the
# caller is told to pass --package.
_LIST_CACHE=""
_LIST_DONE=0
cmd_list_names() {
  if [ "$_LIST_DONE" -eq 0 ]; then
    _LIST_DONE=1
    local p pats=()
    for p in "$CACHE_PREFIX" $LEGACY_CACHE_PREFIXES; do pats+=("refs/heads/${p}/*"); done
    _LIST_CACHE=$(timeout 30 git ls-remote --heads origin "${pats[@]}" 2>/dev/null \
      | sed 's#.*refs/heads/##' | sort)
  fi
  printf '%s\n' "$_LIST_CACHE"
}

# cache_branch KEY -> the branch for `<pkg>-<slug>` (or `toolchain-<slug>`):
# the new name if it exists on origin, else the first legacy name that
# exists (newest first), else the new name. Readers and writers both use
# it — see the family-names note at the top of this file. `grep -x` is a
# whole-line match, so a legacy name never matches inside a newer one.
cache_branch() {
  local key="$1" names p; names=$(cmd_list_names)
  for p in "$CACHE_PREFIX" $LEGACY_CACHE_PREFIXES; do
    if printf '%s\n' "$names" | grep -qxF "$p/$key"; then
      printf '%s/%s\n' "$p" "$key"
      return
    fi
  done
  printf '%s/%s\n' "$CACHE_PREFIX" "$key"
}

# `resolve-branch --key <pkg>-<slug>`: print cache_branch, so the restore
# action and the refresh job resolve exactly as this script does instead of
# carrying their own copy of the rule.
cmd_resolve_branch() {
  [ -n "$KEY" ] || die "resolve-branch needs --key <package>-<toolchain-slug>"
  cache_branch "$KEY"
}

cmd_list() {
  printf 'cache branches on origin:\n'
  local out; out=$(cmd_list_names)
  [ -z "$out" ] && { info "(none)"; return 1; }
  printf '%s\n' "$out" | sed 's/^/  /'
}

cmd_doctor() {
  local root; root=$(resolve_lake_root)
  printf 'lake cache doctor\n'
  info "lake root:   $root"
  info "lakefile:    $([ -f "$root/lakefile.toml" ] && echo present || echo MISSING)"
  local slug; slug=$(toolchain_slug "$root") \
    && info "toolchain:   $slug" \
    || warn "no lean-toolchain — the branch name cannot be derived"
  local pkg; pkg=$(resolve_package "$root")
  [ -n "$pkg" ] && info "package:     $pkg" \
    || warn "lake-root not in .github/lake-packages.json — pass --package"
  info "oleans:      $(count_oleans "$root")"
  info "elan:        $(command -v elan >/dev/null && elan --version 2>/dev/null || echo 'NOT INSTALLED')"
  info "lake:        $(command -v lake >/dev/null && lake --version 2>/dev/null | head -1 || echo 'NOT INSTALLED')"
  printf '\nremote branches:\n'
  cmd_list | tail -n +2
  printf '\nnext step: '
  local have; have=$(count_oleans "$root")
  if is_gutted "$root" "$have"; then
    printf 'cache GUTTED (%s on disk, %s restored) — run `%s restore` to repair.\n' \
      "$have" "$(read_stamp_count "$root")" "$PROG"
  elif [ "$have" -gt 0 ]; then
    # Deliberately NOT "build directly": `lake build` re-resolves the dep
    # graph and can evict most of a restored Mathlib (7268 -> 459 observed),
    # so recommending it as the next step after a restore is what destroys
    # the restore. To CHECK a file, `lean`-direct reuses the oleans and
    # touches nothing.
    printf 'cache is present.\n'
    printf '  verify a file:  LEAN_PATH=<deps> lean path/to/File.lean\n'
    printf '  build:          lake build  — WARNING: may evict restored oleans;\n'
    printf '                  re-check with `%s status` afterwards.\n' "$PROG"
  else
    printf 'run `%s restore`.\n' "$PROG"
  fi
}

usage() {
  sed -n '2,45p' "$0" | sed 's/^# \{0,1\}//'
}

case "$CMD" in
  status)  cmd_status ;;
  restore) cmd_restore ;;
  restore-toolchain) cmd_restore_toolchain ;;
  install-toolchain) cmd_install_toolchain ;;
  seed)    cmd_seed ;;
  contribute) cmd_contribute ;;
  list)    cmd_list ;;
  doctor)  cmd_doctor ;;
  resolve-branch) cmd_resolve_branch ;;
  ""|help|-h|--help) usage ;;
  *) die "unknown command: $CMD (try: status restore restore-toolchain install-toolchain contribute seed list doctor)" ;;
esac
