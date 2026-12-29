set -eu
cd /tmp
d=/tmp/$PAIR
mkdir -p "$d"
name=$1; shift
test ! -e "$d/$name"
sha256sum *.mjs >"$d/$name.sha"
rc=0
node main.mjs "$@" >"$d/$name" 2>&1 || rc=$?
echo $rc >"$d/$name.exit"
grep -E '"result":|"error":' "$d/$name" |cut -c1-158 || true
exit $rc
