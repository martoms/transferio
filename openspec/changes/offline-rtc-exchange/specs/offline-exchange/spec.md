## ADDED Requirements
### Requirement: Offline local exchange
Transferio SHALL connect already-loaded compatible clients using private host candidates and an explicit offline offer and answer without a cloud signaling service.

#### Scenario: Connected without WAN signaling
- **WHEN** both clients on a reachable private network exchange current matching codes and approve matching digits on both screens
- **THEN** the established browser data channel can exchange existing text and files without any signaling HTTP calls

#### Scenario: Invalid response or unconfirmed peer
- **WHEN** a code is invalid, too large, expired, from another session or a peer has not approved
- **THEN** no text or file sharing is enabled

#### Scenario: Limitations
- **WHEN** a client has no camera, no direct network path, or has never loaded the web application
- **THEN** manual code import works only where the application is already available and a direct route exists; the application never asks the user to disable network protection
