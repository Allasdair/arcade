# SDP samples for tests/net.test.js

- `chrome-desktop-*.sdp`: recorded from Chrome (desktop, Linux) with `iceServers: []`, one data channel. `mdns` is the default (host candidates hidden behind `.local` names); `ipv4` was recorded with mDNS hiding turned off.
- `firefox-shaped-offer.sdp` and `safari-shaped-offer-4cands.sdp`: **written by hand in each browser's known format** (Firefox: session-level fingerprint, upper-case `UDP`, TCP and IPv6 candidates, 8/32-character ICE credentials; Safari: libwebrtc's layout with four mDNS candidates). They are not recordings.

Recordings from Chrome on Android, Samsung Internet, Safari on iOS and Firefox still need adding from real phones; see the real-phone table in `claude/online-features-handoff.md`.
