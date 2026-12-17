# Sayo key mapping and one-touch text

Status: experimental single-key shortcut writing and restore are implemented for existing type-8 action slots on USB 8089:000b / firmware 0x089a. These writes preserve other slots and geometry, require a fresh matching snapshot, and verify readback. Hardware behavior remains unverified. No permanent-save command is sent.

The preview now shows 12 keys in two rows of six. In Asignación de teclas: read the selected key, choose an existing keyboard slot, capture a shortcut, apply, then test with harmless input. The original action is retained only during this connection; restore refuses to overwrite unrelated external changes. After a timeout the transport requires reconnection, so an in-memory restore may no longer be available. A backup surviving reconnection remains future work.

Password groundwork: masked, connection-scoped entry and a US ANSI HID-plan encoder for up to 64 printable ASCII characters. Input is cleared when changing key/tab or validating. It is excluded from diagnostics and never submitted to a server. This is validation only: firmware script generation, free-memory allocation, key-to-script binding and deployment remain unimplemented. The UI explicitly states that no password is written.


## Intended workflow

Select a physical key in the existing editor, switch between Lighting and Action, choose a key, shortcut, or text action, test with harmless text, then explicitly apply to the device. Keep per-key drafts and a clear distinction between applied and pending changes. Preserve lighting when changing an action. Offer readback, replace, and clear actions.

For one-touch password entry, the physical key types a configured string into whichever application currently has focus. The browser cannot restrict the destination after the device has been programmed. A static password in a keypad should be treated as retrievable by anyone with device access; this does not provide passkey/FIDO authentication. Do not automatically append Enter. If stronger protection is required, use a shortcut to invoke a password manager and keep the secret there; this requires software integration on the host and may require unlocking.

## Protocol work, in order

1. Read and decode existing key actions and layout layers on this firmware. Preserve unknown fields and unsupported actions rather than replacing them with defaults. The official CLI documents command 0x06 for simple bindings and 0x16 for layout/layer records; advertised support is not proof that its legacy format works unchanged here.
2. Implement one reversible single-key shortcut change. Snapshot that key's current raw configuration, write only the selected action, read back, compare, and offer restore. Distinguish successful writes from failed/unknown outcomes; after a timeout, reconnect and read before retrying.
3. Investigate script storage, script-slot allocation, trigger binding, byte limits, and key-release behavior. The official CLI exposes script memory through 0xF0 and script switches, and script.h defines key press/release, update, sleep and exit opcodes. Verify the sequence on this firmware with a dummy string before using real secrets. Never overwrite a script slot whose ownership is unknown.
4. Add a text compiler for an explicitly selected host keyboard layout (start with Spanish ISO and US ANSI). Produce press/release sequences with configurable delay and a length limit derived from verified device capacity. Block unsupported characters instead of silently changing them; test Shift, AltGr, punctuation and symbols on macOS and Windows. Unicode support remains unproven.
5. Add the password editor only after text and rollback work reliably. Use a masked field with explicit reveal, no server submission, no local/session storage, no analytics, and no password/macro bytes in diagnostics, exports, exceptions or test output. Clear secret drafts on apply, cancel, disconnect and navigation; avoid claiming guaranteed memory erasure in JavaScript. Do not reveal existing secret contents by default.
6. Add permanent-save controls separately, once persistence and restore have been tested across unplug/reconnect. Explain exactly what the physical key will type before saving. Add explicit clear/replace flows for password assignments.

## UI and verification

- Action choices: Key, Shortcut, Text/password. Do not show inactive feature controls as if they work.
- Test mode uses a dummy phrase in a focused local test area; never require typing a real password to verify wiring.
- No automatic writes during connection, key selection or text entry.
- Validate packet bounds, effect on unrelated keys, draft retention, failed-write recovery, secret redaction, and clearing state on disconnect.
- Hardware acceptance: discover keys, back up one non-secret action, change it, verify press/release and readback, restore it, unplug/reconnect, and confirm existing actions and lighting survive.

## Sources

- Official protocol: https://github.com/Sayobot/Sayo_CLI/blob/main/o2_protocol.cpp
- Script opcodes: https://github.com/Sayobot/Sayo_CLI/blob/main/script.h

These are implementation references, not a compatibility guarantee for USB 8089:000b / firmware 0x089a. Script format, character layout, storage limits and persistence must be verified on hardware.
