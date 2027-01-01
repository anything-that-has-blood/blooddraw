#!/bin/sh
# Prints who is on the waitlist of the real site, the first one first: the day, a comma, and the email address.
# It works only for those who may manage the app at Fly.io.
#
#   ./waitlist.sh > people.csv
set -eu
app=${1:-blooddraw}
# The machine sleeps when nobody is there.
curl -fsS --retry 3 --retry-all-errors --max-time 30 -o /dev/null "https://$app.fly.dev/health"
machine=$(fly machine list --app "$app" --quiet | tr -d ' ' | grep -m1 .)
fly machine exec --app "$app" "$machine" "setpriv --reuid=app --regid=app --clear-groups /app/server waitlist /data"
