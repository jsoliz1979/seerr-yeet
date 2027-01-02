# Submission IP in the admin request list

An administrator can open Requests and select **Show IP** beside a manual request. **Hide IP** clears it from the card. The current requester may have changed or an administrator may have submitted on behalf of another user. The IP describes the original connection. People can share a connection, and one person can use many addresses. Never use the value for sign-in, access control, viewer identity or automatic media removal.

## Access and storage

- Every session with the ADMIN permission can reveal the exact IP, including shared administrator logins. Keep administrator credentials private. Ordinary users, request managers without ADMIN, and other request viewers cannot retrieve the source.
- The server stores at most one source row per successfully created HTTP request. Collections submit individual movie requests. Background watchlist imports, older requests, missing source data and failed source writes have no entry. Edits and retries do not replace the original address.
- The field is fetched separately through the admin-only endpoint documented in the API specification. The response is private and non-cacheable. The normal request payload and notifications do not include the source. New request forms disclose recording.
- Deleting the request deletes its source row. An archived or completed request that is retained still has its source. Database backups may retain historical data. Keep query logging off. When DB_LOG_QUERIES is true, capture is skipped to avoid storing bound address parameters in logs.
- SQLite and PostgreSQL each have an additive migration named AddRequestSource1798864874036. Back up before applying. A down migration drops only the new source table and its data.

## Reverse proxies

With no configuration the value is the TCP peer. Behind a reverse proxy this can be the proxy or a Docker gateway. The UI labels it accordingly. The site's general Proxy Support switch does not establish trust for this field.

For forwarded client addresses, set `SEERR_REQUEST_PROXY_IPS` on the Seerr service to the comma-separated **exact IP addresses** of the verified proxy hops. Do not include an end user's address. Use stable addresses and restrict backend access so direct clients cannot arrive under the same trusted source. Verify the proxy overwrites incoming X-Forwarded-For with the observed client address or appends the real peer at each controlled hop. Only enable this after checking the actual route.

The resolver checks addresses from the server outward, stopping at the first untrusted hop. IPv4, IPv6 and IPv4-mapped IPv6 are supported. An absent or invalid origin at a trusted boundary shows **Not recorded**. Never trust a complete Docker subnet or the first address of an unverified header.

## Release verification

Use the repository's deployment workflow for this service only. After release, use an authorized test request from a known browser. Check the recorded address against the expected network. An unexpected gateway or proxy address means the ingress configuration still needs review. Repeat from another network. Confirm an ordinary requester cannot see the field. Remove only disposable test data when authorized. Do not backfill from login events or use an address as proof of who watched a show.
