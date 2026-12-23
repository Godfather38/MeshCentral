# High Motion desktop (co-located host integration)

This optional Desktop-tab mode embeds Moonlight Web and uses Sunshine's existing low-latency GPU encoder. Sign in to MeshCentral once; the backend authenticates the existing owner session and maps the request to the paired local streamer. The normal Desktop mode remains unchanged. No raw streaming or management ports need to be exposed.

## Bundled components

MeshCentral integration is Apache-2.0. Sunshine and Moonlight Web remain independent GPLv3 applications, started and configured separately. Use the pinned official releases or matching source archives from:

- https://github.com/LizardByte/Sunshine
- https://github.com/MrCreativ3001/moonlight-web-stream (v3.1.0)

Do not copy GPL source into the Apache-licensed files. If redistributing the release binaries, include their licenses and satisfy the GPL corresponding-source requirements. The bundled installer is a downloader of those separate releases, not a relicense or a new codec.

## Operator setup

On the local Windows host, Sunshine must already be installed, running, authenticated, and paired to Moonlight Web. Keep Moonlight Web bound exclusively to loopback. Use one explicit MeshCentral administrator, one configured device ID, and an existing paired Moonlight account. The Moonlight configuration must use `url_path_prefix: "/highmotion"`, `forwarded_header.username_header` equal to an independently generated 256-bit random header name `x-mesh-high-motion-<64 hex digits>`, and `auto_create_missing_user: false`. Keep this header name secret and restrict access to both config files. This is a co-located, trusted local-machine deployment, not a general remote-node authorization protocol. Untrusted users with local administrative access are outside its trust boundary.

Domain configuration:

```json
"highMotionDesktop": {
  "port": 8870,
  "nodeIds": ["node//YOUR_EXACT_NODE_ID"],
  "owner": "user//YOUR_MESHCENTRAL_ADMIN_ID",
  "moonlightAccount": "EXISTING_PAIRED_ACCOUNT",
  "headerName": "x-mesh-high-motion-REPLACE_WITH_64_LOWERCASE_HEX_DIGITS"
}
```

The feature is disabled by default and for domains requiring consent or recording. The server checks the actual MeshCentral session, configured owner and device rights on each HTTP request; an active WebSocket is periodically reauthorized. Client-supplied forwarding headers and MeshCentral cookies are not passed to Moonlight. Requests route only to the configured loopback destination. The ordinary MeshCentral desktop, account and agent remain intact.

## Acceptance

Open the configured Desktop tab and select High Motion. The streamer should appear in that tab without a second login; close it to restore the normal desktop. Verify that unauthenticated HTTP and WebSocket connections are denied. For the real stream, measure displayed FPS, bitrate, input-to-picture latency and supported hardware-decoding behavior. No performance claims until measured.
