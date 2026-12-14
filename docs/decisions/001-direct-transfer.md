# 001. Direct transfer with temporary signaling

**Status** · Proposed for the first browser release.

One phone scan must work on computers without cameras. WebRTC needs a way to return the phone's answer. Two reciprocal QR scans require a webcam, and storing a file for retrieval would put its contents on a third device.

Use an online introduction and a direct encrypted data channel. Delete the short-lived pairing state after use. Both participants compare the verification code. Keep file and text traffic off the signaling service.

A network that blocks direct communication can prevent pairing. Explain this limitation and allow retry. The future Windows companion will provide the return path on a local network without an internet connection.
