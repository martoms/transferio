## ADDED Requirements

### Requirement: Explicit plain-text delivery
Each approved participant SHALL be able to send plain text in either direction with Send or Ctrl+Enter. The receiver SHALL display it immediately without creating a file or opening embedded content.

#### Scenario: Multiline message
- **WHEN** a user pastes indented code, a URL, emoji and a second line
- **THEN** nothing is transmitted until Send or Ctrl+Enter, and the receiving dashboard preserves the text and line breaks

#### Scenario: Markup is data
- **WHEN** a message contains HTML
- **THEN** it is shown literally without executing, navigating or loading external resources

#### Scenario: Delivery acknowledgement
- **WHEN** sending is interrupted before acknowledgement
- **THEN** the sender does not see a false delivery confirmation and a retry of the same message does not duplicate it

#### Scenario: Retry after removal
- **GIVEN** a received message was removed locally or cleared before its acknowledgement reached the sender
- **WHEN** the sender retries that ID during the same approved session
- **THEN** acknowledge it again without restoring the text, retaining only the received ID for deduplication until trust ends

### Requirement: User-controlled clipboard
The app SHALL copy a received message only in response to an explicit Copy action and SHALL NOT read or synchronize the clipboard automatically.

#### Scenario: Copy succeeds
- **WHEN** the recipient chooses Copy and the system accepts the write
- **THEN** the exact plain text is copied and success is announced

#### Scenario: Copy unavailable
- **WHEN** the browser denies clipboard access
- **THEN** the message remains selectable with manual copying instructions and no false success state

### Requirement: Temporary history
Messages SHALL stay local to their tab. Removal SHALL affect only the local view.

#### Scenario: Disconnect with items remaining
- **WHEN** the connection ends
- **THEN** the user can still copy or remove completed messages locally

#### Scenario: Discard received items
- **WHEN** the user clears all or starts another pairing with unsaved items
- **THEN** warn before discarding them and preserve them if cancelled

#### Scenario: Reload
- **WHEN** a verified tab refreshes with temporary browser storage available
- **THEN** restore its draft, messages and deduplication IDs for the same session only, without sending until reauthenticated, and ignore stale snapshots and ordinary visits
