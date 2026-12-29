set -eu
for i in 3 4; do
  case $i in 3) out=meter.log;; 4) out=paths.log;; esac
  sed "s/resolveProviderAuth/authResolution/g" probe$i.jsonl | cmp - "$out"
done
