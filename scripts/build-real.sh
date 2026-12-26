#!/bin/bash
# The app connected to the local Supabase, for `npm run e2e:real`. The key is the public one that
# every local Supabase has.
set -e
export EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$(npx supabase status -o env 2>/dev/null | sed -n 's/^PUBLISHABLE_KEY="\(.*\)"/\1/p')
test -n "$EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY" || { echo 'Start the local Supabase first: npm run db:start'; exit 1; }
# The pretend makers of tests/real/fake-makers.mjs.
export EXPO_PUBLIC_WEARABLES=whoop,oura
npx expo export -p web --output-dir dist-real
