## Decisions
The worker installs an exact version of the public shell and static files as one cache. No runtime response is added. Prefetches omit credentials; queries, range/auth requests, cross-origin content and signaling are bypassed. New versions wait for existing clients to close: never force a reload during a transfer. Use HTTPS in production and run the same build on localhost for tests.

The client explains a new pairing requires internet when launched offline. Already-connected tabs are not interrupted. A TWA delegates HTTPS navigation to a browser, without a native bridge; a trusted origin needs Android Digital Asset Links. Do not ship placeholder signing certificates or enable cleartext local transport. No production publishing or real device claims.
