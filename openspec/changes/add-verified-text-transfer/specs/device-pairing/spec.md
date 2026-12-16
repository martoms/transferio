## ADDED Requirements

### Requirement: Single-use invitation
A host SHALL issue an invitation initially usable for two minutes by QR, copyable link or rate-limited short code. Only one guest may claim it across all three paths. The desktop SHALL never request camera access.

#### Scenario: Join from a phone
- **WHEN** a phone opens the QR link using its camera
- **THEN** both browsers show the same verification digits for that connection without registration or a second scan

#### Scenario: Join without a camera
- **WHEN** the guest pastes a valid link or types the short code
- **THEN** pasted links use the QR check, while a short code requires comparing security labels and entering fresh host-only digits on the guest, with one attempt and no secret or readable connection descriptions in signaling

#### Scenario: Excessive claims
- **WHEN** the same source makes repeated guesses, including unsuccessful ones
- **THEN** throttle further claims before lookup without interrupting already approved channels

#### Scenario: Expired, revoked or claimed invitation
- **WHEN** someone tries to reuse an invitation or a third device tries to claim it
- **THEN** the request is rejected without disrupting the original connection

### Requirement: Confirm on the joining device
The app SHALL bind approval to the negotiated peers. The host SHALL approve automatically only after a valid guest confirmation. A scan or eight-digit locator alone SHALL NOT authorize payloads.

#### Scenario: Waiting for confirmation
- **WHEN** a guest has yet to confirm or the proof exchange is incomplete
- **THEN** neither side can exchange application content and the host can cancel without having to click to approve

#### Scenario: Codes differ
- **WHEN** a participant rejects the match or a typed answer is wrong or expired
- **THEN** close the connection and invalidate the invitation

### Requirement: Direct transport and recovery
The app SHALL send application content only over a direct encrypted WebRTC data channel. The original tabs MAY reconnect without reapproval only when they prove possession of the approved session secret. Active trust has no timer.

#### Scenario: Internet goes away
- **GIVEN** two approved browsers have established a working LAN path
- **WHEN** internet access disappears but that path remains usable
- **THEN** the browsers can continue exchanging messages directly

#### Scenario: Direct connection fails
- **WHEN** a direct path cannot be established
- **THEN** explain the failure and offer retry or another network without relaying content

#### Scenario: Original tabs reconnect
- **WHEN** the path returns after an interruption or a same-tab refresh and both browsers prove the original session
- **THEN** resume without a timer or repeated matching-code prompt

#### Scenario: Trust ends
- **WHEN** either participant disconnects explicitly, chooses Start over or starts another pairing
- **THEN** the former credentials cannot authenticate a new peer, fresh verification is required and Start over clears the local workspace after confirmation
