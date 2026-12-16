## ADDED Requirements

### Requirement: Accessible operation
Transferio SHALL target WCAG 2.2 AA for the full pairing and text flow, with visible keyboard focus, labels, status announcements, reduced motion and non-camera alternatives.

#### Scenario: Keyboard-only pairing
- **WHEN** someone joins without a camera using the keyboard
- **THEN** they can paste a code, verify the connection, send, copy, remove and disconnect without a pointer

#### Scenario: Pairing takes longer
- **WHEN** an unused invitation approaches expiry
- **THEN** warn at 30 seconds remaining, giving at least 20 seconds to act without announcing every countdown tick
- **AND** allow ten one-action extensions of two minutes each with the same QR, link and code, only while unclaimed and unexpired

#### Scenario: Status changes
- **WHEN** pairing, copying or connection recovery changes state
- **THEN** announce contextual updates without moving focus or relying on color alone

### Requirement: Legible adaptive interface
The app SHALL support Light, Dark and System modes with System as the initial preference and explicit choices retained locally.

#### Scenario: OS appearance changes
- **WHEN** the operating system changes appearance
- **THEN** only System follows it and the QR remains dark on a light surface in every mode

#### Scenario: Narrow screen or zoom
- **WHEN** a user views the workspace at 320 CSS pixels or with enlarged text
- **THEN** controls and long messages remain usable without page-level horizontal scrolling
- **AND** the first screen at standard text size shows the text and file sharing headline alongside the usable invitation QR code
