## ADDED Requirements

### Requirement: Open without the network
The Android app SHALL show its packaged start screen without fetching a website.

#### Scenario: No internet at first launch
- **WHEN** the user opens the app without internet
- **THEN** the local screen and its supported offline actions are available

### Requirement: Isolate online invitations
Only a canonical Transferio invitation or the exact Transferio homepage SHALL open in the online browser. Camera permission SHALL be requested only for a local page requesting video.

#### Scenario: Scan an unrelated QR
- **WHEN** the user scans an unrelated URL
- **THEN** the app stays on the scanner and does not navigate

### Requirement: Preserve explicit file selection
File input and saving in the packaged workspace SHALL require an explicit Android system picker; no broad storage permission is used.

#### Scenario: Cancel a file action
- **WHEN** the user cancels a picker
- **THEN** the app does not treat it as a successful save or select a different file
