#!/bin/sh
# Runs the tests of the drawing tool, the server and the command line at the same time. Give part of a name to run only some:
#
#   ./test.sh -k arrow
#
# Each has a store of its own, because two runs in one store stop each other. A whole drawing lives in one record of
# several megabytes, so they need a larger stack.
set -eu
cd "$(dirname "$0")"
ulimit -s 65520
mkdir -p checks/out
blood test app --release "$@" > checks/out/test-app.txt 2>&1 & app=$!
blood --db .blood/server test server --release "$@" > checks/out/test-server.txt 2>&1 & server=$!
blood --db .blood/cli test cli --release "$@" > checks/out/test-cli.txt 2>&1 & cli=$!
blood --db .blood/rehearsal test rehearsal --release "$@" > checks/out/test-rehearsal.txt 2>&1 & rehearsal=$!
bad=0
wait $app || bad=1
wait $server || bad=1
wait $cli || bad=1
wait $rehearsal || bad=1
grep -hv ' release$' checks/out/test-app.txt checks/out/test-server.txt checks/out/test-cli.txt checks/out/test-rehearsal.txt || true
exit $bad
