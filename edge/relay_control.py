#!/usr/bin/env python3

import os
import sys
import time
import subprocess

GPIO_PIN = int(os.getenv("GPIO_PIN", os.getenv("RELAY_GPIO_PIN", "17")))

ACTIVE_LOW_RAW = os.getenv("ACTIVE_LOW", os.getenv("RELAY_ACTIVE_LOW", "true")).lower()
ACTIVE_LOW = ACTIVE_LOW_RAW in ["1", "true", "yes", "y", "on"]

STATE_FILE = os.getenv("LOCK_STATE_FILE", "/tmp/gyd_smartlock_state.txt")

# Karena wiring relay/kunci kamu terbaca terbalik,
# default dibuat true agar UNLOCK dan LOCK sesuai perilaku fisik.
INVERT_LOCK_LOGIC_RAW = os.getenv("INVERT_LOCK_LOGIC", "true").lower()
INVERT_LOCK_LOGIC = INVERT_LOCK_LOGIC_RAW in ["1", "true", "yes", "y", "on"]


def log(message):
    print(message, flush=True)


def run_command(command):
    try:
        subprocess.run(command, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return True
    except Exception:
        return False


def write_state_file(state):
    try:
        with open(STATE_FILE, "w") as file:
            file.write(state)
    except Exception as error:
        log(f"[GPIO] Warning: failed to write state file: {error}")


def read_state_file():
    try:
        if not os.path.exists(STATE_FILE):
            return "UNKNOWN"

        with open(STATE_FILE, "r") as file:
            return file.read().strip() or "UNKNOWN"
    except Exception:
        return "UNKNOWN"


def logical_to_physical_value(is_relay_on):
    """
    is_relay_on=True  berarti relay aktif.
    is_relay_on=False berarti relay mati.

    ACTIVE_LOW=true:
      relay ON  -> GPIO LOW
      relay OFF -> GPIO HIGH

    ACTIVE_LOW=false:
      relay ON  -> GPIO HIGH
      relay OFF -> GPIO LOW
    """
    if ACTIVE_LOW:
        return 0 if is_relay_on else 1

    return 1 if is_relay_on else 0


def lock_state_to_relay_state(is_unlocked):
    """
    is_unlocked=True  berarti command UNLOCK.
    is_unlocked=False berarti command LOCK.

    Normal:
      UNLOCK -> relay ON
      LOCK   -> relay OFF

    Inverted:
      UNLOCK -> relay OFF
      LOCK   -> relay ON
    """
    if INVERT_LOCK_LOGIC:
        return not is_unlocked

    return is_unlocked


def set_gpio_with_pinctrl(is_relay_on):
    value = logical_to_physical_value(is_relay_on)
    level = "dh" if value == 1 else "dl"

    return run_command(["pinctrl", "set", str(GPIO_PIN), "op", level])


def set_gpio_with_raspi_gpio(is_relay_on):
    value = logical_to_physical_value(is_relay_on)
    level = "dh" if value == 1 else "dl"

    return run_command(["raspi-gpio", "set", str(GPIO_PIN), "op", level])


def set_gpio_with_gpiozero(is_relay_on):
    try:
        from gpiozero import OutputDevice

        relay = OutputDevice(GPIO_PIN, active_high=not ACTIVE_LOW, initial_value=False)

        if is_relay_on:
            relay.on()
        else:
            relay.off()

        time.sleep(0.2)
        return True
    except Exception as error:
        log(f"[GPIO] gpiozero fallback failed: {error}")
        return False


def set_lock_state(is_unlocked):
    state_name = "UNLOCKED" if is_unlocked else "LOCKED"
    relay_on = lock_state_to_relay_state(is_unlocked)
    physical_value = logical_to_physical_value(relay_on)

    log("--------------------------------------")
    log("[GPIO] LATCH MODE")
    log(f"[GPIO] BCM pin           : {GPIO_PIN}")
    log(f"[GPIO] ACTIVE_LOW        : {ACTIVE_LOW}")
    log(f"[GPIO] INVERT_LOCK_LOGIC : {INVERT_LOCK_LOGIC}")
    log(f"[GPIO] Target lock state : {state_name}")
    log(f"[GPIO] Relay command     : {'ON' if relay_on else 'OFF'}")
    log(f"[GPIO] Physical GPIO     : {'HIGH' if physical_value == 1 else 'LOW'}")
    log("--------------------------------------")

    ok = (
        set_gpio_with_pinctrl(relay_on)
        or set_gpio_with_raspi_gpio(relay_on)
        or set_gpio_with_gpiozero(relay_on)
    )

    if not ok:
        raise RuntimeError("Failed to control GPIO using pinctrl, raspi-gpio, or gpiozero.")

    write_state_file(state_name)

    if is_unlocked:
        log(f"[GPIO] UNLOCKED: lock remains open on BCM{GPIO_PIN}.")
    else:
        log(f"[GPIO] LOCKED: lock remains closed on BCM{GPIO_PIN}.")


def print_status():
    state = read_state_file()

    log("--------------------------------------")
    log("[GPIO] STATUS")
    log(f"[GPIO] BCM pin           : {GPIO_PIN}")
    log(f"[GPIO] ACTIVE_LOW        : {ACTIVE_LOW}")
    log(f"[GPIO] INVERT_LOCK_LOGIC : {INVERT_LOCK_LOGIC}")
    log(f"[GPIO] Last state        : {state}")
    log("--------------------------------------")


def main():
    if len(sys.argv) < 2:
        log("Usage:")
        log("  python3 relay_control.py UNLOCK")
        log("  python3 relay_control.py LOCK")
        log("  python3 relay_control.py OPEN")
        log("  python3 relay_control.py CLOSE")
        log("  python3 relay_control.py ON")
        log("  python3 relay_control.py OFF")
        log("  python3 relay_control.py STATUS")
        sys.exit(1)

    command = sys.argv[1].strip().upper()

    if command in ["UNLOCK", "OPEN", "ON"]:
        set_lock_state(True)
        return

    if command in ["LOCK", "CLOSE", "OFF"]:
        set_lock_state(False)
        return

    if command in ["STATUS", "STATE"]:
        print_status()
        return

    raise ValueError(f"Unknown command: {command}")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        log(f"[GPIO] ERROR: {error}")
        sys.exit(1)
