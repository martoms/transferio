## Purpose

Share files directly between two approved tabs with temporary storage and recovery from interruptions.

## ADDED Requirements

### Requirement: Deliberate direct delivery
The app SHALL send files only on explicit request over a verified direct connection. Keep file contents and names off the signaling service.

#### Scenario: Review before sending
- **WHEN** a verified user selects several files
- **THEN** show their names and sizes locally, allow removal and reveal nothing to the peer until Send files

#### Scenario: Consent and compatibility
- **WHEN** verification is incomplete or the peer lacks file support
- **THEN** do not transfer files and preserve text for a verified older peer

#### Scenario: Direct delivery
- **WHEN** either side sends files including an empty file
- **THEN** accept on the verified peer, report progress and confirm delivery only after exact receipt

### Requirement: Bounded reception
Each tab SHALL enforce file and storage limits and validate peer data.

#### Scenario: Skip oversized selections
- **WHEN** a selection includes files over 50 MiB
- **THEN** explain the skipped items and allow the remaining files through

#### Scenario: Pause for space
- **WHEN** another file would exceed 100 MiB or 100 received entries
- **THEN** pause that direction before receiving bytes, explain the shortfall and keep messages usable

#### Scenario: Untrusted records
- **WHEN** an invalid offer, unexpected chunk or unsafe name arrives
- **THEN** never expose a partial download, execute content or use a path supplied by a peer

### Requirement: Recovery and local history
The app SHALL continue interrupted transfers only within the original approved session and give the recipient control over saving and removal.

#### Scenario: Resume the original file
- **WHEN** the original tabs reconnect after an interruption
- **THEN** continue at the receiver-confirmed offset without duplicate bytes or a new approval prompt

#### Scenario: Lost final receipt
- **WHEN** the sender repeats a completed offer after local removal
- **THEN** acknowledge it without restoring the file

#### Scenario: File lifetime
- **WHEN** someone saves, removes, disconnects, reloads or pairs again
- **THEN** save only on request, retain completed files across disconnect, warn before discarding, and drop partial data when trust ends
- **AND** restore available selections, queued transfers and completed downloads after a verified tab refresh, restart missing partial bytes safely and report unavailable copies

### Requirement: Keyboard operation
File controls SHALL support keyboard and touch input, readable status and reflow.

#### Scenario: Accessible file controls
- **WHEN** someone operates file controls using the keyboard on a narrow screen
- **THEN** show visible focus, wrapping names and meaningful status updates in both themes
