## ADDED Requirements
### Requirement: Installable and private application shell
The website SHALL provide a standalone home-screen entry and offline launch after one successful online install, without caching private content.
#### Scenario: Returning while offline
- **WHEN** the production-mode shell is installed and a fresh tab opens it offline
- **THEN** the workspace renders, explains the pairing limitation and offers a retry
#### Scenario: Private or unrelated requests
- **WHEN** the app sends signaling, reads a file or receives an invitation
- **THEN** only exact public shell assets may appear in its versioned cache
#### Scenario: Replacement build
- **WHEN** a new worker is installed during an open transfer
- **THEN** it does not forcibly reload the tab or replace its active worker
### Requirement: User-initiated camera pairing
The installable workspace SHALL open a local-only camera scanner on explicit request, accept only legitimate invitations for its own origin, and preserve manual code entry and peer confirmation.
#### Scenario: Scan or fall back
- **WHEN** a user chooses Scan QR and presents a valid invite or denies camera access
- **THEN** the existing verification flow opens or the user can enter a code, without sharing camera images or navigating to an arbitrary URL

### Requirement: Android packaging
The repository SHALL provide an independently buildable Android launcher for the public Transferio PWA without new access to files, messages or signaling.
#### Scenario: Unverified development signature
- **WHEN** a debug build opens the site before domain association
- **THEN** the supporting browser retains its address bar rather than treating the app as a verified full-screen publisher
