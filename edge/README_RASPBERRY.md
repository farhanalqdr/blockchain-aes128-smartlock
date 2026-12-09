# Raspberry Pi setup and behavior

The authoritative, up-to-date setup, security and hardware instructions are in [README.md](README.md).

This document replaces the older Raspberry Pi README because the actual `relay_control.py` uses **latch mode**, not a timed `UNLOCK` pulse. The `HARDWARE_MODE=MOCK` option is **not** implemented as a reliable GPIO safety switch in the supplied listener. Do not use it as a hardware test safeguard.

This GitHub folder contains code and example configuration only; configure the real `.env` privately on your Raspberry Pi.
