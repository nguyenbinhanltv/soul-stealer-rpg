#!/bin/bash
# Build the macOS test and, separately, iPhoneOS objects. No UE or signing credentials.
set -euo pipefail
cd "$(dirname "$0")"
out="$(cd ../../.. && pwd)/artifacts/ue5/u02"
mkdir -p "$out"
xcodebuild -version
xcrun clang++ --version
for sdk in macosx iphoneos; do
  version=$(xcrun --sdk "$sdk" --show-sdk-version)
  echo "$sdk $version"
  case "$sdk" in
    macosx) target=arm64-apple-macos"$(sw_vers -productVersion)" ;;
    iphoneos) target=arm64-apple-ios"$version" ;;
  esac
  runner=(xcrun --sdk "$sdk")
  "${runner[@]}" clang++ -target "$target" -std=c++20 -fobjc-arc -fno-fast-math -ffp-contract=off \
    -Wall -Wextra -Werror -c probe.mm -o "$out/$sdk.o"
  "${runner[@]}" metal -c probe.metal -o "$out/$sdk.air"
  "${runner[@]}" metallib "$out/$sdk.air" -o "$out/$sdk.metallib"
  "${runner[@]}" vtool -show-build "$out/$sdk.o"
  if [[ "$sdk" == macosx ]]; then
    "${runner[@]}" clang++ -target "$target" "$out/$sdk.o" -framework Foundation -framework Metal -o "$out/mac-probe"
    "$out/mac-probe" "$out/$sdk.metallib"
  fi
done
