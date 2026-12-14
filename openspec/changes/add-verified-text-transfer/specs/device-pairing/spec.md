## ADDED Requirements

### Requirement: Single-use invitation
A host SHALL issue an invitation initially usable for two minutes by QR, copyable link or rate-limited short code. Only one guest may claim it across all three paths. The desktop SHALL never request camera access.

#### Scenario: Join from a phone
- **WHEN** a phone opens the QR link using its camera
- **THEN** both browsers show the same verification digits for that connection without registration or a second scan

#### Scenario: Join without a camera
- **WHEN** the guest pastes a valid link or types the short code
- **THEN** the same mutual verification is required and the service receives neither the link secret nor unencrypted connection descriptions

#### Scenario: Excessive claims
- **WHEN** the same source makes repeated guesses, including unsuccessful ones
- **THEN** throttle further claims before lookup without interrupting already approved channels

#### Scenario: Expired, revoked or claimed invitation
- **WHEN** someone tries to reuse an invitation or a third device tries to claim it
- **THEN** the request is rejected without disrupting the original connection

### Requirement: Both owners approve
The app SHALL bind the verification code to the negotiated peer identities and require both owners to confirm a match. A successful scan alone SHALL NOT authorize payloads.

#### Scenario: Only one participant confirms
- **WHEN** one participant confirms and the other has not
- **THEN** neither side can send or receive application content

#### Scenario: Codes differ
- **WHEN** a participant rejects the match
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
- **WHEN** the path returns after an interruption and both browsers prove the original session
- **THEN** resume without a timer or repeated matching-code prompt

#### Scenario: Trust ends
- **WHEN** either participant disconnects explicitly, reloads, closes the tab or starts a new pairing
- **THEN** that tab's former credentials cannot authenticate a new peer and a fresh verification is required
